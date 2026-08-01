import { test, expect } from '@playwright/test';

test.describe('Production Security Audit - Test Hooks Isolation', () => {
  test('Comprueba que ninguna propiedad __TEST_* ni __GAME__ exista en window en el build de producción', async ({ page }) => {
    // Navigate to production preview server
    await page.goto('http://localhost:4173/');
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
    await page.waitForTimeout(500);

    const exposedProperties = await page.evaluate(() => {
      return Object.keys(window).filter(
        (key) => key === '__GAME__' || key.startsWith('__TEST_')
      );
    });

    // Verify ZERO test hooks exist on window in production build
    expect(exposedProperties).toEqual([]);
  });
});
