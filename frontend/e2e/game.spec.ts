import { test, expect } from '@playwright/test';

test.describe('Sector Omega E2E Flow', () => {
  test('should load main menu correctly with title and buttons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('SECTOR OMEGA');
    await expect(page.locator('#btn-new-game')).toBeVisible();
    await expect(page.locator('#btn-leaderboard')).toBeVisible();
    await expect(page.locator('#btn-settings')).toBeVisible();
  });

  test('should start new mission and display game canvas and HUD', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');

    // Canvas should render
    const canvas = page.locator('canvas.game-canvas');
    await expect(canvas).toBeVisible();

    // HUD elements should be visible
    await expect(page.locator('.hud')).toBeVisible();
    await expect(page.locator('.health-bar-container')).toBeVisible();
    await expect(page.locator('.ammo-display')).toBeVisible();
    await expect(page.locator('.level-display')).toContainText('ZONE 1/10');
  });

  test('should pause and resume game with ESC key', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');

    // Press Escape to pause
    await page.keyboard.press('Escape');

    // Pause overlay should appear
    await expect(page.locator('.pause-overlay')).toBeVisible();
    await expect(page.locator('#btn-resume')).toBeVisible();

    // Resume game
    await page.click('#btn-resume');
    await expect(page.locator('.pause-overlay')).not.toBeVisible();
  });

  test('should navigate settings screen', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-settings');

    await expect(page.locator('h1')).toContainText('SETTINGS');
    await expect(page.locator('#setting-volume')).toBeVisible();
    await expect(page.locator('#btn-settings-back')).toBeVisible();

    await page.click('#btn-settings-back');
    await expect(page.locator('#btn-new-game')).toBeVisible();
  });

  test('should register and login user via Auth screen', async ({ page }) => {
    const testUsername = `user${Date.now()}`;
    await page.goto('/');
    await page.click('#btn-login');

    // Switch to register tab
    await page.click('#tab-register');
    await page.fill('#input-username', testUsername);
    await page.fill('#input-password', 'password123');
    await page.click('#btn-auth-submit');

    // Should return to main menu with user operative name displayed
    await expect(page.locator('.menu-container')).toContainText(testUsername);
    await expect(page.locator('#btn-continue')).toBeVisible();
  });
});
