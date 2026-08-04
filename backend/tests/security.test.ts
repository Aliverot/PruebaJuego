import request from 'supertest';
import { describe, it, expect, afterEach, beforeAll, afterAll, vi } from 'vitest';
import express from 'express';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import net from 'net';
import os from 'os';
import fs from 'fs';

// Helper to get a free dynamic port
function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, () => {
      const addr = server.address();
      server.close(() => {
        if (addr && typeof addr !== 'string') {
          resolve(addr.port);
        } else {
          reject(new Error('Unable to get port'));
        }
      });
    });
  });
}

describe('Security Hardening', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('should return 404 with JSON for unknown routes', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { default: app } = await import('../src/index');
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, error: 'Not Found' });
    expect(res.type).toMatch(/json/);
  });

  it('should include Helmet security headers', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { default: app } = await import('../src/index');
    const res = await request(app).get('/api/unknown-route');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('should enforce rate limiting on auth routes', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { default: app } = await import('../src/index');
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/auth/login').set('x-test-id', 'rate-limit-test').send({ username: 'test', password: 'password' });
    }
    const res = await request(app).post('/api/auth/login').set('x-test-id', 'rate-limit-test').send({ username: 'test', password: 'password' });
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ success: false, error: 'Too many attempts, please try again later.' });
  });

  it('should reject request bodies larger than 1mb', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { default: app } = await import('../src/index');
    const largeBody = 'a'.repeat(1024 * 1024 + 10);
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(`{"username":"${largeBody}","password":"pwd"}`);
    expect(res.status).toBe(413);
  });

  describe('Production CORS Policy', () => {
    let childProcess: ChildProcess;
    let serverUrl: string;
    let dbPath: string;

    beforeAll(async () => {
      const port = await getFreePort();
      serverUrl = `http://localhost:${port}`;
      const tsxPath = path.resolve(__dirname, '../../node_modules/tsx/dist/cli.mjs');
      const indexPath = path.resolve(__dirname, '../src/index.ts');

      // Temporary isolated database
      dbPath = path.join(os.tmpdir(), `sector-omega-test-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 10000)}.db`);

      console.log(`[DIAGNOSTICS] Starting production CORS server on dynamic port: ${port}`);
      console.log(`[DIAGNOSTICS] Using isolated temp DB path: ${dbPath}`);

      childProcess = spawn(process.execPath, [tsxPath, indexPath], {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          JWT_SECRET: 'valid-test-secret-that-is-at-least-32-chars-long',
          CORS_ORIGIN: 'https://allowed.example',
          PORT: port.toString(),
          SECTOR_OMEGA_DB_PATH: dbPath
        }
      });

      let serverReady = false;
      let serverError = '';

      await new Promise<void>((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error(`Timeout waiting for server to start. Stderr output: ${serverError}`));
        }, 10000);

        childProcess.stdout?.on('data', (data: Buffer) => {
          if (data.toString().includes(`running on port ${port}`)) {
            serverReady = true;
            clearTimeout(timeoutId);
            resolve();
          }
        });

        childProcess.stderr?.on('data', (data: Buffer) => {
          serverError += data.toString();
        });

        childProcess.on('error', (err) => {
          clearTimeout(timeoutId);
          reject(err);
        });

        childProcess.on('exit', (code) => {
          if (!serverReady) {
            clearTimeout(timeoutId);
            reject(new Error(`Server exited prematurely with code ${code}. Stderr output: ${serverError}`));
          }
        });
      });
    }, 15000);

    afterAll(async () => {
      // Deterministic shutdown
      if (childProcess && childProcess.pid) {
        await new Promise<void>((resolve) => {
          const timeoutId = setTimeout(() => {
            console.warn('[DIAGNOSTICS] Child process did not exit cleanly in time. Forcing kill.');
            childProcess.kill('SIGKILL');
            resolve();
          }, 5000);

          childProcess.on('exit', () => {
            clearTimeout(timeoutId);
            console.log('[DIAGNOSTICS] Child process terminated cleanly.');
            resolve();
          });

          childProcess.kill('SIGTERM');
        });
      }

      // Defensive cleanup of isolated DB files
      if (dbPath) {
        const filesToClean = [dbPath, `${dbPath}-wal`, `${dbPath}-shm`];
        let cleanedAny = false;
        filesToClean.forEach(file => {
          if (fs.existsSync(file)) {
            try {
              fs.unlinkSync(file);
              cleanedAny = true;
            } catch (e) {
              console.error(`[DIAGNOSTICS] Failed to delete temp db file: ${file}`, e);
            }
          }
        });
        if (cleanedAny) {
          console.log('[DIAGNOSTICS] Temporary isolated database files deleted successfully.');
        }
      }
    });

    it('should reject requests without Origin', async () => {
      const res = await request(serverUrl).get('/api/unknown-route');
      expect(res.status).toBe(403);
      expect(res.type).toMatch(/json/);
      expect(res.body.error).toBe('CORS Origin not allowed');
    });

    it('should reject requests from unallowed Origins (blocked.example)', async () => {
      const res = await request(serverUrl).get('/api/unknown-route').set('Origin', 'https://blocked.example');
      expect(res.status).toBe(403);
      expect(res.type).toMatch(/json/);
      expect(res.body.error).toBe('CORS Origin not allowed');
    });

    it('should allow requests from the allowed Origin (allowed.example)', async () => {
      const res = await request(serverUrl).get('/api/unknown-route').set('Origin', 'https://allowed.example');
      expect(res.status).toBe(404);
      expect(res.type).toMatch(/json/);
    });
  });

  describe('JWT_SECRET Validation', () => {
    const invalidSecrets = [
      { name: 'missing', value: undefined },
      { name: 'empty string', value: '' },
      { name: 'dev secret', value: 'sector-omega-dev-secret' },
      { name: 'short secret', value: 'short-secret-under-32-chars' }
    ];

    for (const testCase of invalidSecrets) {
      it(`should fail to start in production if JWT_SECRET is ${testCase.name}`, async () => {
        const tsxPath = path.resolve(__dirname, '../../node_modules/tsx/dist/cli.mjs');
        const indexPath = path.resolve(__dirname, '../src/index.ts');

        const env = { ...process.env, NODE_ENV: 'production' };
        if (testCase.value !== undefined) {
          env.JWT_SECRET = testCase.value;
        } else {
          delete env.JWT_SECRET;
        }

        const child = spawn(process.execPath, [tsxPath, indexPath], { env });

        let stderrData = '';
        child.stderr?.on('data', (data) => {
          stderrData += data.toString();
        });

        const exitCode = await new Promise((resolve) => {
          child.on('exit', resolve);
        });

        expect(exitCode).not.toBe(0);
        expect(stderrData).toContain('FATAL ERROR: JWT_SECRET must be defined in production');
      });
    }
  });
});
