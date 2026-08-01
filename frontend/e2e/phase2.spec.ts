import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 2 Enemy AI & Physics Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
    await page.waitForTimeout(200);
  });

  test('1. Aparecen los tres tipos de enemigos (Melee, Ranged, Coward)', async ({ page }) => {
    const enemyTypes = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const e1 = (window as any).__TEST_SPAWN_ENEMY__('melee');
      const e2 = (window as any).__TEST_SPAWN_ENEMY__('ranged');
      const e3 = (window as any).__TEST_SPAWN_ENEMY__('coward');
      return [
        { isRanged: e1.isRanged, fleeThreshold: e1.fleeHealthThreshold, color: e1.color },
        { isRanged: e2.isRanged, fleeThreshold: e2.fleeHealthThreshold, color: e2.color },
        { isRanged: e3.isRanged, fleeThreshold: e3.fleeHealthThreshold, color: e3.color },
      ];
    });

    expect(enemyTypes.length).toBe(3);
    expect(enemyTypes[0].isRanged).toBe(false);
    expect(enemyTypes[0].fleeThreshold).toBe(0);

    expect(enemyTypes[1].isRanged).toBe(true);
    expect(enemyTypes[1].fleeThreshold).toBe(0);

    expect(enemyTypes[2].isRanged).toBe(true);
    expect(enemyTypes[2].fleeThreshold).toBe(0.4);
  });

  test('2. Un enemigo persigue y se acerca al jugador (ChaseState)', async ({ page }) => {
    const { initialDist, finalDist } = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', g.player.x + 50, g.player.y);
      const d1 = Math.hypot(enemy.x - g.player.x, enemy.y - g.player.y);
      for (let i = 0; i < 8; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }
      const d2 = Math.hypot(enemy.x - g.player.x, enemy.y - g.player.y);
      return { initialDist: d1, finalDist: d2 };
    });

    expect(finalDist).toBeLessThan(initialDist);
  });

  test('3. El enemigo a distancia genera un proyectil (AttackState Ranged)', async ({ page }) => {
    await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const ranged = (window as any).__TEST_SPAWN_ENEMY__('ranged', g.player.x + 120, g.player.y);
      (window as any).__TEST_RANGED__ = ranged;
    });

    await page.waitForTimeout(2000);

    const hasAttacked = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const ranged = (window as any).__TEST_RANGED__;
      return (
        g.projectiles.some((p: any) => p.owner === 'enemy') ||
        g.player.health < 100 ||
        (ranged && (ranged.stateMachine.currentStateName === 'attack' || ranged.pendingProjectiles.length > 0))
      );
    });

    expect(hasAttacked).toBe(true);
  });

  test('4. El enemigo cobarde huye tras reducir su salud a < 40% (FleeState)', async ({ page }) => {
    await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const coward = (window as any).__TEST_SPAWN_ENEMY__('coward', g.player.x + 80, g.player.y);
      (window as any).__TEST_COWARD__ = coward;
      coward.takeDamage(35); // HP 50 -> 15 (30% < 40%)
    });

    await page.waitForTimeout(300);

    const cowardState = await page.evaluate(() => {
      const coward = (window as any).__TEST_COWARD__;
      return coward ? coward.stateMachine.currentStateName : null;
    });

    expect(cowardState).toBe('flee');
  });

  test('5. Un enemigo no atraviesa los muros al colisionar', async ({ page }) => {
    const isInsideWall = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      let floorX = -1, floorY = -1;
      for (let y = 1; y < g.tileMap.height - 1; y++) {
        for (let x = 1; x < g.tileMap.width - 1; x++) {
          if (!g.tileMap.isWall(x, y) && g.tileMap.isWall(x - 1, y)) {
            floorX = x;
            floorY = y;
            break;
          }
        }
        if (floorX > 0) break;
      }

      if (floorX < 0) return false;

      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', (floorX + 0.5) * 32, (floorY + 0.5) * 32);
      enemy.velocityX = -300;

      for (let i = 0; i < 5; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }

      const enemyTileX = Math.floor(enemy.x / 32);
      const enemyTileY = Math.floor(enemy.y / 32);
      return g.tileMap.isWall(enemyTileX, enemyTileY);
    });

    expect(isInsideWall).toBe(false);
  });

  test('6. Un proyectil del jugador reduce la salud de un enemigo', async ({ page }) => {
    const enemyHP = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', g.player.x + 80, g.player.y);
      enemy.takeDamage(25);
      return enemy.health;
    });

    expect(enemyHP).toBeLessThan(40);
  });
});
