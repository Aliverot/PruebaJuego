import { describe, it, expect } from 'vitest';
import { spawnSync } from 'child_process';
import path from 'path';

describe('Production Startup Security Check', () => {
  const indexFile = path.resolve(__dirname, '../dist/index.js');

  it('should exit with code 1 if JWT_SECRET is not set in production', () => {
    const result = spawnSync('node', [indexFile], {
      env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: '' },
    });
    
    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toContain('FATAL ERROR: JWT_SECRET must be defined in production');
  });

  it('should exit with code 1 if JWT_SECRET is dev secret in production', () => {
    const result = spawnSync('node', [indexFile], {
      env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 'sector-omega-dev-secret' },
    });
    
    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toContain('FATAL ERROR: JWT_SECRET must be defined in production');
  });

  it('should exit with code 1 if JWT_SECRET is too short in production', () => {
    const result = spawnSync('node', [indexFile], {
      env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 'short' },
    });
    
    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toContain('FATAL ERROR: JWT_SECRET must be defined in production');
  });
});
