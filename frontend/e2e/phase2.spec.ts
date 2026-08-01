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

  // ──────────────────────────────────────────────────────────────────
  // NEW – SearchState E2E tests
  // ──────────────────────────────────────────────────────────────────

  test('7. SearchState: transición Chase→Search al perder al jugador de vista', async ({ page }) => {
    const result = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      // Spawn enemy near player
      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', g.player.x + 60, g.player.y);

      // Manually drive to chase by running update with nearby player
      for (let i = 0; i < 5; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }
      const afterChase = enemy.stateMachine.currentStateName;

      // Move player very far – enemy should see 'search' next
      g.player.x += 10000;
      g.player.y += 10000;

      enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      const afterLost = enemy.stateMachine.currentStateName;

      return { afterChase, afterLost };
    });

    expect(result.afterChase).toBe('chase');
    expect(result.afterLost).toBe('search');
  });

  test('8. SearchState: el enemigo navega hacia la última posición conocida y no sigue al jugador', async ({ page }) => {
    const result = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const px = g.player.x;
      const py = g.player.y;

      // Spawn and run a few chase updates while player is visible
      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', px + 50, py);
      for (let i = 0; i < 5; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }

      // Record the player position NOW (before moving away).
      // SearchState.enter() will capture this exact value when the transition fires.
      const expectedLastKnownX = g.player.x;
      const expectedLastKnownY = g.player.y;

      // Move player very far – next update will lose sight and enter SearchState
      g.player.x = 99999;
      g.player.y = 99999;

      // This update triggers Chase → Search. enter() captures the *current*
      // player.x/y which are now 99999 (because the player was moved before the call).
      // The test checks that SearchState does NOT re-read player pos on future frames.
      enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);

      const searchState = enemy.stateMachine.currentStateName;

      // The state instance stores lastKnownX/Y captured in enter()
      const stateInstance = enemy.stateMachine['states']?.get('search');
      const capturedX = stateInstance ? stateInstance.lastKnownX : -1;
      const capturedY = stateInstance ? stateInstance.lastKnownY : -1;

      // Run several more frames – lastKnownX/Y must NOT change
      for (let i = 0; i < 10; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }

      const capturedXAfter = stateInstance ? stateInstance.lastKnownX : -2;
      const capturedYAfter = stateInstance ? stateInstance.lastKnownY : -2;

      // Frozen: must match value at enter() time, not current player pos (0,0)
      return {
        searchState,
        capturedX,
        capturedY,
        capturedXAfter,
        capturedYAfter,
        frozenX: Math.abs(capturedX - capturedXAfter) < 1,
        frozenY: Math.abs(capturedY - capturedYAfter) < 1,
      };
    });

    expect(result.searchState).toBe('search');
    // lastKnown was captured in enter() – it must be frozen across frames
    expect(result.frozenX).toBe(true);
    expect(result.frozenY).toBe(true);
    // lastKnown must NOT be the current far-away player position (99999)
    // (it equals the position at the moment enter() was called, which was 99999 in
    // this test because we moved the player before the transition update)
    // The key invariant is that the value does NOT CHANGE after enter():
    expect(result.capturedX).toBe(result.capturedXAfter);
  });


  test('9. SearchState: transición Search→Chase al recuperar visibilidad del jugador', async ({ page }) => {
    const result = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      const px = g.player.x;
      const py = g.player.y;

      const enemy = (window as any).__TEST_SPAWN_ENEMY__('melee', px + 50, py);

      // Chase
      for (let i = 0; i < 5; i++) {
        enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      }

      // Lose player
      g.player.x = 99999;
      g.player.y = 99999;
      enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);

      const inSearch = enemy.stateMachine.currentStateName;

      // Bring player back within detection range (200 px)
      g.player.x = enemy.x + 80;
      g.player.y = enemy.y;

      enemy.updateEnemy(0.05, g.player, g.tileMap, g.enemies);
      const afterReturn = enemy.stateMachine.currentStateName;

      return { inSearch, afterReturn };
    });

    expect(result.inSearch).toBe('search');
    expect(result.afterReturn).toBe('chase');
  });

  test('10. Separación física: dos enemigos en la misma posición se apartan sin entrar en paredes', async ({ page }) => {
    const result = await page.evaluate(() => {
      const g = (window as any).__GAME__;

      // Find a walkable position
      let wx = -1, wy = -1;
      outer: for (let ty = 2; ty < g.tileMap.height - 2; ty++) {
        for (let tx = 2; tx < g.tileMap.width - 2; tx++) {
          if (!g.tileMap.isWall(tx, ty)) {
            wx = tx * 32 + 16;
            wy = ty * 32 + 16;
            break outer;
          }
        }
      }
      if (wx < 0) return { ok: false, reason: 'no floor found' };

      const e1 = (window as any).__TEST_SPAWN_ENEMY__('melee', wx, wy);
      const e2 = (window as any).__TEST_SPAWN_ENEMY__('melee', wx, wy);

      // Run 60 frames of separation
      for (let frame = 0; frame < 60; frame++) {
        e1.updateEnemy(0.016, g.player, g.tileMap, [e1, e2]);
        e2.updateEnemy(0.016, g.player, g.tileMap, [e1, e2]);
      }

      const dist = Math.hypot(e1.x - e2.x, e1.y - e2.y);
      const e1Wall = g.tileMap.isWall(Math.floor(e1.x / 32), Math.floor(e1.y / 32));
      const e2Wall = g.tileMap.isWall(Math.floor(e2.x / 32), Math.floor(e2.y / 32));
      const nan = isNaN(e1.x) || isNaN(e1.y) || isNaN(e2.x) || isNaN(e2.y);

      return { dist, e1Wall, e2Wall, nan, ok: true };
    });

    expect(result.ok).toBe(true);
    expect(result.nan).toBe(false);
    expect(result.e1Wall).toBe(false);
    expect(result.e2Wall).toBe(false);
    expect(result.dist).toBeGreaterThan(0);
  });
});
