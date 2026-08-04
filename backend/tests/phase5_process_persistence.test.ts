import { describe, it, expect, afterAll, afterEach } from 'vitest';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import os from 'os';

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet, retry after delay
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Server at ${url} failed to become ready within ${timeoutMs}ms`);
}

async function stopProcess(proc: ChildProcess): Promise<void> {
  if (!proc || proc.killed || proc.exitCode !== null) return;

  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout;

    const onExit = () => {
      clearTimeout(timeoutId);
      proc.removeListener('exit', onExit);
      proc.removeListener('close', onExit);
      resolve();
    };

    proc.once('exit', onExit);
    proc.once('close', onExit);

    timeoutId = setTimeout(() => {
      proc.removeListener('exit', onExit);
      proc.removeListener('close', onExit);
      reject(new Error(`Process ${proc.pid} did not exit within timeout`));
    }, 5000);

    proc.kill('SIGTERM');
  });
}

describe('Phase 5 - Real Process & Disk Persistence Audit', () => {
  let tempDir: string;
  let tempDbPath: string;
  let proc1: ChildProcess | null = null;
  let proc2: ChildProcess | null = null;

  afterEach(async () => {
    if (proc1) { await stopProcess(proc1); proc1 = null; }
    if (proc2) { await stopProcess(proc2); proc2 = null; }
  });

  afterAll(async () => {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('Demuestra persistencia real tras detener y reiniciar un proceso backend distinto', async () => {
    // 1. Ruta temporal para DB
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sector-omega-proc-test-'));
    tempDbPath = path.join(tempDir, 'persistence-real.db');

    // Dynamic port to prevent collision across test runs
    const port1 = 3100 + Math.floor(Math.random() * 800);
    const backendCwd = path.join(__dirname, '..');
    const entryScript = path.join(backendCwd, 'src/index.ts');
    const tsxPath = path.resolve(backendCwd, '../node_modules/tsx/dist/cli.mjs');

    // 2. Iniciar Proceso 1 del backend usando ejecución directa
    proc1 = spawn(process.execPath, [tsxPath, entryScript], {
      cwd: backendCwd,
      env: {
        ...process.env,
        PORT: String(port1),
        SECTOR_OMEGA_DB_PATH: tempDbPath,
        SECTOR_OMEGA_PROCESS_TEST: 'true',
        NODE_ENV: 'test',
      }
    });

    // 3. Esperar confirmación HTTP de que el servidor 1 está listo
    const baseUrl1 = `http://localhost:${port1}/api`;
    await waitForServer(`${baseUrl1}/scores/leaderboard`);

    // 4. Registrar usuario mediante POST /api/auth/register (alfanumérico, len <= 20)
    const username = 'proc' + Date.now().toString().slice(-10);
    const password = 'Password123!';

    const regRes = await fetch(`${baseUrl1}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.success).toBe(true);
    const token1 = regData.data.token;
    expect(token1).toBeDefined();

    // 5. Guardar partida mediante POST /api/games/save
    const saveData = {
      seed: 'REAL-PROC-SEED-777',
      level: 4,
      score: 4500,
      player_state: JSON.stringify({ health: 85, x: 150, y: 220 }),
      upgrades: JSON.stringify(['damage_up', 'health_up']),
    };

    const saveRes = await fetch(`${baseUrl1}/games/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify(saveData),
    });

    expect(saveRes.status).toBe(200);

    // 6. Comprobar mediante GET /api/games/load que los datos fueron guardados
    const loadRes1 = await fetch(`${baseUrl1}/games/load`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    expect(loadRes1.status).toBe(200);

    // 7. Detener completamente el proceso 1
    await stopProcess(proc1);
    proc1 = null;

    // 8 y 9. Comprobar que el archivo de base de datos existe y tiene contenido físico en disco
    expect(fs.existsSync(tempDbPath)).toBe(true);
    const fileStats = fs.statSync(tempDbPath);
    expect(fileStats.size).toBeGreaterThan(0);

    // 10. Iniciar Proceso 2 usando el mismo archivo de base de datos y un nuevo puerto aislado
    const port2 = port1 + 1;
    const baseUrl2 = `http://localhost:${port2}/api`;

    proc2 = spawn(process.execPath, [tsxPath, entryScript], {
      cwd: backendCwd,
      env: {
        ...process.env,
        PORT: String(port2),
        SECTOR_OMEGA_DB_PATH: tempDbPath,
        SECTOR_OMEGA_PROCESS_TEST: 'true',
        NODE_ENV: 'test',
      }
    });

    // Esperar servidor 2 HTTP listo
    await waitForServer(`${baseUrl2}/scores/leaderboard`);

    // 11. Iniciar sesión nuevamente mediante POST /api/auth/login
    const loginRes = await fetch(`${baseUrl2}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    expect(loginRes.status).toBe(200);
    const loginData = await loginRes.json();
    expect(loginData.success).toBe(true);
    const token2 = loginData.data.token;
    expect(token2).toBeDefined();

    // 12 & 13. Recuperar partida mediante GET /api/games/load y comparar exactamente los datos
    const loadRes2 = await fetch(`${baseUrl2}/games/load`, {
      headers: { Authorization: `Bearer ${token2}` },
    });

    expect(loadRes2.status).toBe(200);
    const loadData2 = await loadRes2.json();
    expect(loadData2.success).toBe(true);

    const loadedSave = loadData2.data;
    expect(loadedSave.seed).toBe(saveData.seed);
    expect(loadedSave.level).toBe(saveData.level);
    expect(loadedSave.score).toBe(saveData.score);
    expect(loadedSave.player_state).toBe(saveData.player_state);
    expect(loadedSave.upgrades).toBe(saveData.upgrades);

    // 14. Detener el segundo proceso backend
    await stopProcess(proc2);
    proc2 = null;
  }, 45000);
});
