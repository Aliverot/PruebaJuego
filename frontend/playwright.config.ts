import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node ./frontend/e2e/reset-e2e-db.mjs && npm run dev --workspace=backend',
      url: 'http://localhost:3001/api/scores/leaderboard',
      cwd: '..',
      reuseExistingServer: true,
      timeout: 120 * 1000,
      env: {
        NODE_ENV: 'e2e',
        SECTOR_OMEGA_PROCESS_TEST: 'true',
        SECTOR_OMEGA_DB_PATH: './data/e2e-test.db',
        JWT_SECRET: 'super-secure-e2e-test-secret-key-32-chars-long!',
        CORS_ORIGIN: 'http://localhost:5173',
        RATE_LIMIT_MAX: '1000',
      },
    },
    {
      command: 'npm run dev --workspace=frontend',
      url: 'http://localhost:5173',
      cwd: '..',
      reuseExistingServer: true,
      timeout: 120 * 1000,
      env: {
        VITE_ENABLE_TEST_HOOKS: 'true',
      },
    },
  ],
});
