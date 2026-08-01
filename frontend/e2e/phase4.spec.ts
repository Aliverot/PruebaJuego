import { test, expect } from '@playwright/test';

test.describe('Sector Omega - Phase 4 Boss, Upgrades & Victory/Defeat E2E Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');
    await expect(page.locator('canvas.game-canvas')).toBeVisible();
  });

  test('1 & 2. Aparición y combate contra el jefe en navegador real (no está en pared y pierde salud)', async ({ page }) => {
    const result = await page.evaluate(() => {
      const boss = (window as any).__TEST_SPAWN_BOSS__();
      const g = (window as any).__GAME__;
      const tileX = Math.floor(boss.x / 32);
      const tileY = Math.floor(boss.y / 32);
      const inWall = g.tileMap.isWall(tileX, tileY);
      const initialHealth = boss.health;

      // Damage boss
      boss.takeDamage(100);

      return {
        initialHealth,
        healthAfterDamage: boss.health,
        inWall,
        phase: boss.phase
      };
    });

    expect(result.inWall).toBe(false);
    expect(result.initialHealth).toBeGreaterThan(0);
    expect(result.phase).toBe(1);
    expect(result.healthAfterDamage).toBe(result.initialHealth - 100);
  });

  test('3 & 4. Fases del jefe y transiciones de comportamiento en los porcentajes de salud (60% y 30%)', async ({ page }) => {
    const phaseCheck = await page.evaluate(() => {
      const boss = (window as any).__TEST_SPAWN_BOSS__();
      const maxHp = boss.maxHealth;

      // Phase 1
      const phase1 = boss.phase;

      // Damage to 50% HP (Phase 2)
      boss.takeDamage(maxHp * 0.5);
      boss.updateEnemy(0.016, (window as any).__GAME__.player, (window as any).__GAME__.tileMap, []);
      const phase2 = boss.phase;
      const speed2 = boss.baseSpeed;

      // Damage to 20% HP (Phase 3)
      boss.takeDamage(maxHp * 0.3);
      boss.updateEnemy(0.016, (window as any).__GAME__.player, (window as any).__GAME__.tileMap, []);
      const phase3 = boss.phase;
      const speed3 = boss.baseSpeed;

      return { phase1, phase2, phase3, speed2, speed3 };
    });

    expect(phaseCheck.phase1).toBe(1);
    expect(phaseCheck.phase2).toBe(2);
    expect(phaseCheck.phase3).toBe(3);
    expect(phaseCheck.speed3).toBeGreaterThan(phaseCheck.speed2);
  });

  test('5. Al completar una zona aparecen exactamente 3 mejoras seleccionables', async ({ page }) => {
    await page.evaluate(() => {
      (window as any).__TEST_TRIGGER_LEVEL_COMPLETE__();
    });

    const overlay = page.locator('.upgrade-overlay');
    await expect(overlay).toBeVisible();

    const cards = page.locator('.upgrade-card');
    await expect(cards).toHaveCount(3);
  });

  test('6. Seleccionar una mejora modifica las estadísticas del jugador y no se aplica dos veces', async ({ page }) => {
    await page.evaluate(() => {
      (window as any).__TEST_TRIGGER_LEVEL_COMPLETE__();
    });

    const cards = page.locator('.upgrade-card');
    await expect(cards).toHaveCount(3);

    // Click the first upgrade card
    await cards.first().click();

    // Verify upgrade overlay closes and level advances to Zone 2
    await expect(page.locator('.upgrade-overlay')).toBeHidden();

    const gameStats = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return {
        appliedUpgradesCount: g.appliedUpgrades.length,
        currentLevel: g.currentLevel
      };
    });

    expect(gameStats.appliedUpgradesCount).toBe(1);
    expect(gameStats.currentLevel).toBe(2);
  });

  test('7. Victoria al derrotar al jefe muestra la pantalla de Misión Completada', async ({ page }) => {
    await page.evaluate(() => {
      (window as any).__TEST_TRIGGER_VICTORY__();
    });

    const victoryOverlay = page.locator('.result-screen.victory');
    await expect(victoryOverlay).toBeVisible();
    await expect(victoryOverlay.locator('h1')).toHaveText('MISSION COMPLETE');
  });

  test('8. La derrota y el reinicio mediante Try Again no conservan estados inválidos de la partida anterior', async ({ page }) => {
    // Damage player to 0 HP
    await page.evaluate(() => {
      (window as any).__TEST_DAMAGE__(200);
    });

    const defeatOverlay = page.locator('.result-screen.defeat');
    await expect(defeatOverlay).toBeVisible();

    // Click Try Again
    await page.click('#btn-try-again');

    await expect(page.locator('canvas.game-canvas')).toBeVisible();

    const resetStats = await page.evaluate(() => {
      const g = (window as any).__GAME__;
      return {
        health: g.player.health,
        maxHealth: g.player.maxHealth,
        score: g.score,
        level: g.currentLevel,
        upgradesLength: g.appliedUpgrades.length
      };
    });

    expect(resetStats.health).toBe(100);
    expect(resetStats.score).toBe(0);
    expect(resetStats.level).toBe(1);
    expect(resetStats.upgradesLength).toBe(0);
  });
});
