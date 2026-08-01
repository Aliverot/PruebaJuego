import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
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
      command: 'npm run dev --workspace=backend',
      url: 'http://localhost:3001/api/scores/leaderboard',
      cwd: '..',
      reuseExistingServer: true,
      timeout: 120 * 1000,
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
