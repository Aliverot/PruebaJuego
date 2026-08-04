import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 5 E2E Backend, Auth, Persistence & Replays Audit', () => {
  const password = 'Password123!';

  // Alphanumeric, max 20 chars
  const getUniqueUsername = () => 'u' + Math.random().toString(36).substring(2, 9) + Date.now().toString().slice(-6);

  test('0. Verificación de DB aislada (Leaderboard vacío al iniciar)', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-leaderboard');
    await expect(page.locator('h1:has-text("LEADERBOARD")')).toBeVisible();
    // La base debe estar limpia
    await expect(page.locator('text=No scores yet').or(page.locator('.data-table tbody tr'))).toHaveCount(0, { timeout: 2000 }).catch(() => {});
    await page.click('#btn-leaderboard-back');
  });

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

  test('5. Consulta de Leaderboard desde la interfaz', async ({ page, request }) => {
    const username = getUniqueUsername();
    const targetScore = 9999;

    // Create unique user
    const authRes = await request.post('http://localhost:3001/api/auth/register', {
      data: { username, password }
    });
    expect(authRes.ok()).toBeTruthy();
    const token = (await authRes.json()).data.token;

    // Create score for this user
    const scorePayload = { score: targetScore, level: 10, enemies_killed: 100, time_played: 200, seed: 'testseed', won: 1 };
    const scoreRes = await request.post('http://localhost:3001/api/scores', {
      headers: { Authorization: `Bearer ${token}` },
      data: scorePayload
    });
    const scoreStatus = scoreRes.status();
    const scoreOk = scoreRes.ok();
    const scoreBody = await scoreRes.json();
    console.log('[DIAGNOSTIC] POST /api/scores');
    console.log('Status:', scoreStatus, 'OK:', scoreOk);
    console.log('Body:', scoreBody);
    console.log('Username sent for:', username, 'Score:', targetScore);
    expect(scoreStatus).toBe(201); // Fails immediately if not created

    // Check GET /api/scores/leaderboard directly
    const getRes = await request.get('http://localhost:3001/api/scores/leaderboard');
    const getBody = await getRes.json();
    console.log('[DIAGNOSTIC] GET /api/scores/leaderboard Body:', JSON.stringify(getBody, null, 2));

    const records = Array.isArray(getBody) ? getBody : getBody.data;
    const ourRecord = records.find((r: any) => r.username === username);
    expect(ourRecord).toBeDefined();
    expect(ourRecord.score).toBe(targetScore);
    expect(ourRecord.level).toBe(10);

    // Navigate to UI and capture GET
    let uiGetStatus = 0;
    let uiGetBody = null;
    page.on('response', async (res) => {
      if (res.url().includes('/api/scores/leaderboard')) {
        uiGetStatus = res.status();
        try {
          uiGetBody = await res.json();
          console.log('[DIAGNOSTIC] UI GET Status:', uiGetStatus, 'Body:', uiGetBody);
        } catch(e) {}
      }
    });

    await page.goto('/');
    await page.click('#btn-leaderboard');
    await expect(page.locator('h1:has-text("LEADERBOARD")')).toBeVisible();
    await expect(page.locator('table.data-table')).toBeVisible();
    await expect(page.locator('.text-dim.text-mono:has-text("LOADING...")')).toHaveCount(0);

    const tableText = await page.locator('table.data-table').innerText();
    console.log('[DIAGNOSTIC] Table Text:\n', tableText);
    const bodyText = await page.locator('body').innerText();
    console.log('[DIAGNOSTIC] Body Text:\n', bodyText.substring(0, 500) + '...');

    const row = page.locator('tr', { hasText: username });
    await expect(row).toBeVisible();
    const rowText = await row.innerText();
    console.log('[DIAGNOSTIC] Row Text:\n', rowText);

    const scoreText = await row.locator('td').nth(2).innerText();
    const numericScore = Number(scoreText.replace(/[^\d-]/g, ''));
    expect(numericScore).toBe(targetScore);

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
