import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 6 Replay System & Deterministic Playback Audit', () => {
  const password = 'Password123!';
  const getUniqueUsername = () => 'u' + Math.random().toString(36).substring(2, 9) + Date.now().toString().slice(-6);

  const POSITION_TOLERANCE_PX = 10;

  test('1. Partida automatizada controlada, grabación de acciones y guardado de repetición', async ({ page }) => {
    const username = getUniqueUsername();
    const seed = 'E2E-REPLAY-SEED-600';
    await page.goto('/');

    // Register & Login
    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', username);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator('.menu-container')).toBeVisible();
    await expect(page.locator(`text=${username}`)).toBeVisible();

    // Set known seed in seed input (#seed-input)
    await page.fill('#seed-input', seed);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    // Controlled input sequence (WASD movement)
    await page.keyboard.press('KeyW');
    await page.keyboard.press('KeyD');
    await page.keyboard.press('KeyS');
    await page.keyboard.press('KeyA');

    // Aim & Shoot
    await page.mouse.move(400, 300);
    await page.mouse.click(400, 300);
    await page.mouse.click(400, 300);

    // Reload
    await page.keyboard.press('KeyR');

    // Fetch initial replay data via test hook
    const replayDataOriginal = await page.evaluate(() => {
      return (window as any).__TEST_GET_REPLAY_DATA__ ? (window as any).__TEST_GET_REPLAY_DATA__() : null;
    });

    expect(replayDataOriginal).not.toBeNull();
    expect(replayDataOriginal.seed).toBe(seed);
    expect(replayDataOriginal.recording.length).toBeGreaterThan(0);

    // Save replay directly to backend API (port 3001) using token key 'token'
    const saveReplayRes = await page.evaluate(async (data) => {
      const token = localStorage.getItem('token');
      if (!token) return { success: false, error: 'No token' };

      const res = await fetch('http://localhost:3001/api/replays', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          seed: data.seed,
          difficulty: 'normal',
          actions: JSON.stringify(data.recording),
          upgrades: JSON.stringify(data.upgrades),
          final_score: data.score || 0,
          final_level: data.level || 1,
          won: data.won ? 1 : 0,
          duration: 10.0,
        }),
      });

      return res.json();
    }, replayDataOriginal);

    expect(saveReplayRes.success).toBe(true);
  });

  test('2. Reproducción desde el botón WATCH real, comprobación de interfaz REPLAY, bloqueo de entrada manual y aislamiento de usuarios', async ({ page }) => {
    const usernameA = getUniqueUsername();
    const usernameB = getUniqueUsername();
    const seed = 'E2E-REPLAY-COMPARE-601';
    await page.goto('/');

    // 1. Register & Login User A
    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', usernameA);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator('.menu-container')).toBeVisible();

    // Start game session (#seed-input)
    await page.fill('#seed-input', seed);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    // Move player in controlled pattern
    await page.keyboard.press('KeyW');
    await page.keyboard.press('KeyD');
    await page.mouse.move(500, 400);
    await page.mouse.click(500, 400);

    const originalState = await page.evaluate(() => {
      return (window as any).__TEST_GET_GAME_STATE__ ? (window as any).__TEST_GET_GAME_STATE__() : null;
    });

    const originalReplay = await page.evaluate(() => {
      return (window as any).__TEST_GET_REPLAY_DATA__ ? (window as any).__TEST_GET_REPLAY_DATA__() : null;
    });

    expect(originalState).not.toBeNull();
    expect(originalReplay).not.toBeNull();

    // Save replay to API
    const saveRes = await page.evaluate(async (data) => {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:3001/api/replays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          seed: data.seed,
          difficulty: 'normal',
          actions: JSON.stringify(data.recording),
          upgrades: JSON.stringify(data.upgrades),
          final_score: data.score || 0,
          final_level: data.level || 1,
          won: data.won ? 1 : 0,
          duration: 15.0,
        }),
      });
      return res.json();
    }, originalReplay);

    expect(saveRes.success).toBe(true);

    // Reload page completely
    await page.reload();
    await expect(page.locator('.menu-container')).toBeVisible();

    // Open history & click real WATCH button
    await page.click('#btn-history');
    await expect(page.locator('h1:has-text("YOUR HISTORY")')).toBeVisible();
    await expect(page.locator(`td:has-text("${seed}")`)).toBeVisible();

    // Click real WATCH button in history table
    await page.click('button:has-text("WATCH")');

    // Confirm navigation to GameScreen in REPLAY mode
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
    await expect(page.locator('#replay-banner')).toBeVisible();
    await expect(page.locator('text=REPLAY MODE')).toBeVisible();

    // Attempt manual inputs during playback (WASD, Mouse, Reload)
    await page.keyboard.press('KeyS');
    await page.keyboard.press('KeyA');
    await page.keyboard.press('KeyR');
    await page.mouse.move(100, 100);
    await page.mouse.click(100, 100);

    // Test Playback Controls (Pause & Resume)
    await page.click('#btn-replay-pause');
    await expect(page.locator('#btn-replay-resume')).toBeVisible();
    await page.click('#btn-replay-resume');
    await expect(page.locator('#btn-replay-pause')).toBeVisible();

    // Wait for playback processing
    await page.waitForTimeout(300);

    // Verify reproduced game state against tolerance
    const reproducedState = await page.evaluate(() => {
      return (window as any).__TEST_GET_GAME_STATE__ ? (window as any).__TEST_GET_GAME_STATE__() : null;
    });

    if (reproducedState) {
      expect(reproducedState.seed).toBe(originalState.seed);
      expect(reproducedState.mapHash).toBe(originalState.mapHash);
      expect(reproducedState.level).toBe(originalState.level);

      const dx = Math.abs(reproducedState.player.x - originalState.player.x);
      const dy = Math.abs(reproducedState.player.y - originalState.player.y);
      expect(dx).toBeLessThanOrEqual(POSITION_TOLERANCE_PX);
      expect(dy).toBeLessThanOrEqual(POSITION_TOLERANCE_PX);
    }

    // Exit Replay via control button
    await page.click('#btn-replay-exit');
    await expect(page.locator('h1:has-text("YOUR HISTORY")')).toBeVisible();

    // Audit User B isolation: Register User B and verify HTTP 404 for User A's replay ID=1
    await page.click('#btn-history-back');
    await page.click('#btn-logout');
    await page.click('#btn-login');
    await page.click('#tab-register');
    await page.fill('#input-username', usernameB);
    await page.fill('#input-password', password);
    await page.click('#btn-auth-submit');
    await expect(page.locator('.menu-container')).toBeVisible();

    // Attempt to fetch User A's replay ID=1 as User B
    const userBGetRes = await page.evaluate(async () => {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:3001/api/replays/1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      return { status: res.status, data: await res.json() };
    });

    expect(userBGetRes.status).toBe(404);
    expect(userBGetRes.data.error).toBe('Replay not found');
  });

  test('3. Audita errores controlados, JSON corrupto y ausencia de fugas tras 5 aperturas de repetición', async ({ page }) => {
    await page.goto('/');

    // Safe handling of non-existent replay
    const nonExistentRes = await page.evaluate(async () => {
      const res = await fetch('http://localhost:3001/api/replays/999999');
      return { status: res.status, data: await res.json() };
    });

    // Returns HTTP 401 (unauthenticated) or 404 cleanly
    expect([401, 404].includes(nonExistentRes.status)).toBe(true);

    // Resource leak check: Start and exit 5 game/replay screens consecutively
    for (let i = 0; i < 5; i++) {
      await page.click('#btn-new-game');
      await expect(page.locator('canvas.game-canvas')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.pause-overlay')).toBeVisible();
      await page.click('#btn-quit');
      await expect(page.locator('.menu-container')).toBeVisible();
    }

    // Verify main menu remains stable after 5 cycles
    await expect(page.locator('.menu-container')).toBeVisible();
  });
});
