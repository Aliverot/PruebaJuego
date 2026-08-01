import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 5 E2E Backend, Auth, Persistence & Replays Audit', () => {
  const password = 'Password123!';

  // Alphanumeric, max 20 chars
  const getUniqueUsername = () => 'u' + Math.random().toString(36).substring(2, 9) + Date.now().toString().slice(-6);

  test('1. Registro de usuario e inicio de sesión desde la interfaz', async ({ page }) => {
    const username = getUniqueUsername();
    await page.goto('/');

    // Go to Auth Screen
    await page.click('#btn-login');
    await expect(page.locator('.auth-panel')).toBeVisible();

    // Switch to REGISTER tab
    await page.click('#tab-register');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');

    // Verify logged in state on main menu
    await expect(page.locator('.menu-container')).toBeVisible();
    await expect(page.locator('text=Operative:')).toBeVisible();
    await expect(page.locator(`text=${username}`)).toBeVisible();
  });

  test('2. Cierre e inicio de sesión (Login) con credenciales registradas', async ({ page }) => {
    const username = getUniqueUsername();
    await page.goto('/');

    // Register user first
    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator(`text=${username}`)).toBeVisible();

    // Logout
    await page.click('#btn-logout');
    await expect(page.locator('#btn-login')).toBeVisible();

    // Login again
    await page.click('#btn-login');
    await page.click('#tab-login');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');

    await expect(page.locator(`text=${username}`)).toBeVisible();
  });

  test('3 & 4. Guardado de partida, recarga de página y recuperación mediante CONTINUE', async ({ page }) => {
    const username = getUniqueUsername();
    await page.goto('/');

    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator(`text=${username}`)).toBeVisible();

    // Start New Mission
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    // Pause game
    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-overlay')).toBeVisible();

    // Click Save Game button (#btn-save)
    await page.click('#btn-save');
    await expect(page.locator('text=Game saved!')).toBeVisible({ timeout: 5000 });

    // Quit to menu (#btn-quit)
    await page.click('#btn-quit');
    await expect(page.locator('.menu-container')).toBeVisible();

    // Reload browser page to clear memory state
    await page.reload();
    await expect(page.locator('.menu-container')).toBeVisible();

    // Verify CONTINUE button is present and functional
    await expect(page.locator('#btn-continue')).toBeVisible();
    await page.click('#btn-continue');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
  });

  test('5. Consulta de Leaderboard desde la interfaz', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-leaderboard');
    await expect(page.locator('h1:has-text("LEADERBOARD")')).toBeVisible();
    await expect(page.locator('table.data-table')).toBeVisible();
    await page.click('#btn-leaderboard-back');
    await expect(page.locator('.menu-container')).toBeVisible();
  });

  test('6. Consulta de Historial individual del jugador', async ({ page }) => {
    const username = getUniqueUsername();
    await page.goto('/');

    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator(`text=${username}`)).toBeVisible();

    await page.click('#btn-history');
    await expect(page.locator('h1:has-text("YOUR HISTORY")')).toBeVisible();
    await expect(page.locator('h2:has-text("SCORES")')).toBeVisible();
    await expect(page.locator('h2:has-text("REPLAYS")')).toBeVisible();

    await page.click('#btn-history-back');
    await expect(page.locator('.menu-container')).toBeVisible();
  });
});
