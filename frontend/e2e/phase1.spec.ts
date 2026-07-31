import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 1 Automated Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
    await page.waitForTimeout(200);
  });

  test('1. Real movement with W, A, S, D keys', async ({ page }) => {
    const initialPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return { x: g.player.x, y: g.player.y };
    });

    // Move Right (D)
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyD');

    const rightPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return { x: g.player.x, y: g.player.y };
    });
    expect(rightPos.x).toBeGreaterThan(initialPos.x);

    // Move Down (S)
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyS');

    const downPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return { x: g.player.x, y: g.player.y };
    });
    expect(downPos.y).toBeGreaterThan(rightPos.y);

    // Move Left (A)
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyA');

    const leftPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return { x: g.player.x, y: g.player.y };
    });
    expect(leftPos.x).toBeLessThan(downPos.x);

    // Move Up (W)
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyW');

    const upPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return { x: g.player.x, y: g.player.y };
    });
    expect(upPos.y).toBeLessThan(leftPos.y);
  });

  test('2. Aim direction changes with mouse movement', async ({ page }) => {
    // Move mouse to top-left
    await page.mouse.move(100, 100);
    await page.waitForTimeout(100);
    const angle1 = await page.evaluate(() => (window as any).__GAME__.player.aimAngle);

    // Move mouse to bottom-right
    await page.mouse.move(700, 500);
    await page.waitForTimeout(100);
    const angle2 = await page.evaluate(() => (window as any).__GAME__.player.aimAngle);

    expect(angle1).not.toEqual(angle2);
  });

  test('3 & 4. Bullet projectile creation & ammo reduction upon mouse click', async ({ page }) => {
    const initialAmmo = await page.evaluate(() => (window as any).__GAME__.player.weapon.ammo);
    expect(initialAmmo).toBe(12);

    // Shoot one bullet
    await page.mouse.move(400, 300);
    await page.mouse.down({ button: 'left' });
    await page.waitForTimeout(120);
    await page.mouse.up({ button: 'left' });
    await page.waitForTimeout(100);

    const ammoAfterShot = await page.evaluate(() => (window as any).__GAME__.player.weapon.ammo);
    expect(ammoAfterShot).toBe(initialAmmo - 1);
  });

  test('5. Manual reload with R key', async ({ page }) => {
    // Shoot once
    await page.mouse.move(400, 300);
    await page.mouse.down({ button: 'left' });
    await page.waitForTimeout(120);
    await page.mouse.up({ button: 'left' });
    await page.waitForTimeout(100);

    const ammoBeforeReload = await page.evaluate(() => (window as any).__GAME__.player.weapon.ammo);
    expect(ammoBeforeReload).toBe(11);

    // Press R to reload
    await page.keyboard.press('KeyR');
    await expect(page.locator('.ammo-display')).toContainText('RELOADING');

    // Wait for reload completion (1.5s reload time for pistol)
    await page.waitForTimeout(1600);

    const ammoAfterReload = await page.evaluate(() => (window as any).__GAME__.player.weapon.ammo);
    expect(ammoAfterReload).toBe(12);
  });

  test('6. Pause opening and closing with Escape key', async ({ page }) => {
    // Press ESC to pause
    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-overlay')).toBeVisible();
    await expect(page.locator('.pause-overlay h2')).toContainText('PAUSED');

    // Press ESC again to unpause
    await page.keyboard.press('Escape');
    await expect(page.locator('.pause-overlay')).not.toBeVisible();
  });

  test('7. Wall collision prevents passing through walls', async ({ page }) => {
    // Walk continuously left into room wall
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyA');

    const endPos = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const tileX = Math.floor(g.player.x / 32);
      const tileY = Math.floor(g.player.y / 32);
      return {
        x: g.player.x,
        y: g.player.y,
        isWallTile: g.tileMap.isWall(tileX, tileY),
      };
    });

    expect(endPos.isWallTile).toBe(false);
  });

  test('8. Health reduction upon taking damage', async ({ page }) => {
    const initialHP = await page.evaluate(() => (window as any).__GAME__.player.health);
    expect(initialHP).toBe(100);

    // Apply 30 damage via controlled test hook
    await page.evaluate(() => (window as any).__TEST_DAMAGE__(30));
    await page.waitForTimeout(100);

    const hpAfterDamage = await page.evaluate(() => (window as any).__GAME__.player.health);
    expect(hpAfterDamage).toBe(70);
    await expect(page.locator('.health-bar-label')).toContainText('70/100');
  });

  test('9. Defeat screen appears when health reaches 0', async ({ page }) => {
    // Apply 100 damage to kill player
    await page.evaluate(() => (window as any).__TEST_DAMAGE__(100));
    await page.waitForTimeout(100);

    await expect(page.locator('.result-screen.defeat')).toBeVisible();
    await expect(page.locator('.result-screen.defeat h1')).toContainText('MISSION FAILED');
  });

  test('10. Try Again button restarts game session', async ({ page }) => {
    // Kill player
    await page.evaluate(() => (window as any).__TEST_DAMAGE__(100));
    await page.waitForTimeout(100);
    await expect(page.locator('.result-screen.defeat')).toBeVisible();

    // Click TRY AGAIN
    await page.click('#btn-try-again');
    await page.waitForTimeout(200);

    // Verify game reset
    await expect(page.locator('.result-screen.defeat')).not.toBeVisible();
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
    await expect(page.locator('.health-bar-label')).toContainText('100/100');
  });
});
