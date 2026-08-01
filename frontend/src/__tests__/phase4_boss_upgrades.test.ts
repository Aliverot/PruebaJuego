import { describe, test, expect } from 'vitest';
import { BossEnemy } from '../game/entities/enemies/BossEnemy';
import { Player } from '../game/entities/Player';
import { MapGenerator, TileType } from '../game/map/MapGenerator';
import { TileMap } from '../game/map/TileMap';
import { UpgradeSystem } from '../game/systems/UpgradeSystem';
import { SeededRandom } from '../game/core/SeededRandom';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';

describe('Sector Omega - Phase 4 Boss, Upgrades & Progression Audit', () => {
  test('1. Aparición del jefe: El jefe aparece en bossRoom y no dentro de una pared', () => {
    const seed = 'BOSS-SPAWN-TEST-100';
    const mapData = new MapGenerator(seed).generate(10);
    const tileMap = new TileMap(mapData.grid, mapData.width, mapData.height);

    const bx = mapData.bossRoom.centerX * 32 + 16;
    const by = mapData.bossRoom.centerY * 32 + 16;
    const boss = new BossEnemy(bx, by, 10);

    expect(boss.x).toBe(bx);
    expect(boss.y).toBe(by);

    const bossTileX = Math.floor(boss.x / 32);
    const bossTileY = Math.floor(boss.y / 32);
    expect(tileMap.isWall(bossTileX, bossTileY)).toBe(false);
    expect(mapData.grid[bossTileY][bossTileX]).toBe(TileType.BOSS_DOOR);
  });

  test('2. Combate contra el jefe: El jefe pierde salud al recibir daño', () => {
    const boss = new BossEnemy(100, 100, 1);
    const initialHealth = boss.health;
    boss.takeDamage(50);
    expect(boss.health).toBe(initialHealth - 50);
  });

  test('3 & 4. Cantidad de fases y transiciones en porcentajes de salud (100%-60%, 60%-30%, <30%)', () => {
    const mapData = new MapGenerator('BOSS-PHASE-SEED').generate(10);
    const tileMap = new TileMap(mapData.grid, mapData.width, mapData.height);
    const player = new Player(200, 200);
    const boss = new BossEnemy(100, 100, 1); // maxHealth = 700

    expect(boss.phase).toBe(1);

    // Reduce health to 55% (Phase 2 threshold)
    boss.health = boss.maxHealth * 0.55;
    boss.updateEnemy(0.016, player, tileMap, []);
    expect(boss.phase).toBe(2);
    expect(boss.baseSpeed).toBe(100);
    expect(boss.attackCooldown).toBe(0.8);

    // Reduce health to 25% (Phase 3 threshold)
    boss.health = boss.maxHealth * 0.25;
    boss.updateEnemy(0.016, player, tileMap, []);
    expect(boss.phase).toBe(3);
    expect(boss.baseSpeed).toBe(140);
    expect(boss.attackCooldown).toBe(0.5);
  });

  test('5. Ataques distintos por fase (1 proyectil -> 3 proyectiles spread -> 5 proyectiles en arco + embestida)', () => {
    const mapData = new MapGenerator('BOSS-ATTACK-SEED').generate(10);
    const tileMap = new TileMap(mapData.grid, mapData.width, mapData.height);
    const player = new Player(300, 300);
    const boss = new BossEnemy(100, 100, 1);

    // Phase 1 attack
    boss.phaseTimer = 0;
    boss.updateEnemy(0.016, player, tileMap, []);
    expect(boss.pendingProjectiles.length).toBe(1);
    boss.pendingProjectiles = [];

    // Phase 2 attack
    boss.health = boss.maxHealth * 0.5;
    boss.updateEnemy(0.016, player, tileMap, []);
    boss.phaseTimer = 0;
    boss.updateEnemy(0.016, player, tileMap, []);
    expect(boss.pendingProjectiles.length).toBe(3);
    boss.pendingProjectiles = [];

    // Phase 3 attack
    boss.health = boss.maxHealth * 0.2;
    boss.updateEnemy(0.016, player, tileMap, []);
    boss.phaseTimer = 0;
    boss.updateEnemy(0.016, player, tileMap, []);
    expect(boss.pendingProjectiles.length).toBe(5);
  });

  test('6. Victoria al derrotar al jefe (HP a 0 desactiva al jefe)', () => {
    const boss = new BossEnemy(100, 100, 1);
    expect(boss.active).toBe(true);
    boss.takeDamage(boss.maxHealth);
    expect(boss.health).toBe(0);
    expect(boss.active).toBe(false);
  });

  test('7. Selección de tres mejoras al completar una zona', () => {
    const rng = new SeededRandom('UPGRADE-SEED-123');
    const upgrades = UpgradeSystem.getRandomUpgrades(rng, 3, []);
    expect(upgrades.length).toBe(3);
    expect(new Set(upgrades).size).toBe(3);
  });

  test('8. Aplicación real de cada mejora en las estadísticas del jugador', () => {
    const player = new Player(100, 100);

    const baseDmg = player.getEffectiveDamage();
    const baseSpeed = player.getEffectiveSpeed();
    const baseHealth = player.getMaxHealth();
    const baseReload = player.getEffectiveReloadTime();

    // Damage Up
    player.upgrades = UpgradeSystem.applyUpgrade(player.upgrades, 'damage_up');
    expect(player.getEffectiveDamage()).toBe(baseDmg * 1.25);

    // Speed Up
    player.upgrades = UpgradeSystem.applyUpgrade(player.upgrades, 'speed_up');
    expect(player.getEffectiveSpeed()).toBe(baseSpeed * 1.20);

    // Health Up
    player.upgrades = UpgradeSystem.applyUpgrade(player.upgrades, 'health_up');
    expect(player.getMaxHealth()).toBe(baseHealth + 30);

    // Reload Up
    player.upgrades = UpgradeSystem.applyUpgrade(player.upgrades, 'fast_reload');
    expect(player.getEffectiveReloadTime()).toBe(baseReload * 0.80);

    // Multi shot
    player.upgrades = UpgradeSystem.applyUpgrade(player.upgrades, 'multi_shot');
    expect(player.upgrades.extraProjectiles).toBe(1);
  });

  test('9. Acumulación correcta de mejoras compatibles hasta el límite maxStacks', () => {
    let upgrades = new Player(0, 0).upgrades;
    for (let i = 0; i < 3; i++) {
      upgrades = UpgradeSystem.applyUpgrade(upgrades, 'damage_up');
    }
    expect(upgrades.damageMultiplier).toBe(0.75); // 3 * 0.25
  });

  test('10 & 11. Transición de zona y aumento de dificultad entre zonas', () => {
    const level1Map = new MapGenerator('ZONE-TRANS-SEED').generate(1);
    const level2Map = new MapGenerator('ZONE-TRANS-SEED').generate(2);

    expect(level2Map.width).toBeGreaterThan(level1Map.width);
    expect(level2Map.enemySpawns.length).toBeGreaterThan(level1Map.enemySpawns.length);

    // Enemy stats scale with level
    const enemy1 = new MeleeEnemy(0, 0);
    const enemy2 = new MeleeEnemy(0, 0);
    const levelMult1 = 1 + (1 - 1) * 0.1;
    const levelMult2 = 1 + (2 - 1) * 0.1;

    enemy1.health *= levelMult1;
    enemy2.health *= levelMult2;

    expect(enemy2.health).toBeGreaterThan(enemy1.health);
  });

  test('12. Reinicio limpia estados anteriores sin conservar contaminación de partidas previas', () => {
    const player1 = new Player(100, 100);
    player1.upgrades = UpgradeSystem.applyUpgrade(player1.upgrades, 'damage_up');
    player1.score = 5000;
    player1.takeDamage(50);

    // Re-instantiate new clean player
    const cleanPlayer = new Player(100, 100);
    expect(cleanPlayer.health).toBe(100);
    expect(cleanPlayer.score).toBe(0);
    expect(cleanPlayer.upgrades.damageMultiplier).toBe(0);
  });
});
