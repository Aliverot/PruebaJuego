import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 3 Procedural Map & Seed E2E Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('1. La semilla escrita en la interfaz coincide exactamente con la usada por el motor', async ({ page }) => {
    const customSeed = 'MY-CUSTOM-SEED-42';

    // Type seed into seed input
    const seedInput = page.locator('input[placeholder="Enter seed..."], input.seed-input, #seed-input');
    await seedInput.fill(customSeed);

    // Start New Game
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    // Verify engine seed property matches input
    const engineSeed = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return g ? g.seed : null;
    });

    expect(engineSeed).toBe(customSeed);
  });

  test('2. Reiniciar o iniciar partida con la misma semilla recrea exactamente el mismo mapa', async ({ page }) => {
    const seed = 'DETERMINISTIC-RUN-99';

    // First Run
    const seedInput = page.locator('input[placeholder="Enter seed..."], input.seed-input, #seed-input');
    await seedInput.fill(seed);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const hash1 = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return JSON.stringify(g.tileMap.grid);
    });

    // Quit to menu
    await page.keyboard.press('Escape');
    await page.click('button:has-text("Quit to Menu"), button:has-text("Quit"), #btn-quit');

    // Second Run with same seed
    await seedInput.fill(seed);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const hash2 = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return JSON.stringify(g.tileMap.grid);
    });

    expect(hash1).toBe(hash2);
  });

  test('3. Dos semillas diferentes en la interfaz generan mapas diferentes', async ({ page }) => {
    const seedA = 'SEED-ALPHA-100';
    const seedB = 'SEED-BETA-200';

    // Run A
    const seedInput = page.locator('input[placeholder="Enter seed..."], input.seed-input, #seed-input');
    await seedInput.fill(seedA);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const hashA = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return JSON.stringify(g.tileMap.grid);
    });

    // Quit to menu
    await page.keyboard.press('Escape');
    await page.click('button:has-text("Quit to Menu"), button:has-text("Quit"), #btn-quit');

    // Run B
    await seedInput.fill(seedB);
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const hashB = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return JSON.stringify(g.tileMap.grid);
    });

    expect(hashA).not.toBe(hashB);
  });

  test('4. La posición inicial del jugador no está en una pared y el jefe es alcanzable', async ({ page }) => {
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const result = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const playerTileX = Math.floor(g.player.x / 32);
      const playerTileY = Math.floor(g.player.y / 32);

      const playerInWall = g.tileMap.isWall(playerTileX, playerTileY);

      // Flood fill from player to boss tile
      const visited = new Set<string>();
      const queue = [{ x: playerTileX, y: playerTileY }];
      visited.add(`${playerTileX},${playerTileY}`);

      let bossReached = false;
      while (queue.length > 0) {
        const pos = queue.shift()!;
        if (g.tileMap.getTile(pos.x, pos.y) === 6) { // TileType.BOSS_DOOR = 6
          bossReached = true;
          break;
        }

        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const nx = pos.x + dx;
          const ny = pos.y + dy;
          const key = `${nx},${ny}`;
          if (
            nx >= 0 && nx < g.tileMap.width &&
            ny >= 0 && ny < g.tileMap.height &&
            !visited.has(key) &&
            !g.tileMap.isWall(nx, ny)
          ) {
            visited.add(key);
            queue.push({ x: nx, y: ny });
          }
        }
      }

      return { playerInWall, bossReached };
    });

    expect(result.playerInWall).toBe(false);
    expect(result.bossReached).toBe(true);
  });
});
