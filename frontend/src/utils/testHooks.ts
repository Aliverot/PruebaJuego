import { Game } from '../game/core/Game';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../game/entities/enemies/RangedEnemy';
import { CowardEnemy } from '../game/entities/enemies/CowardEnemy';
import { BossEnemy } from '../game/entities/enemies/BossEnemy';
import { Projectile } from '../game/entities/Projectile';
import { UpgradeType, UpgradeSystem } from '../game/systems/UpgradeSystem';
import { SeededRandom } from '../game/core/SeededRandom';

export function isTestHooksEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_TEST_HOOKS === 'true';
}

export function registerTestHooks(game: Game, setScreenState?: (state: any) => void): void {
  if (!isTestHooksEnabled()) return;
  if (typeof window === 'undefined') return;

  (window as any).__GAME__ = game;

  (window as any).__TEST_DAMAGE__ = (amount: number) => {
    if (game.player) {
      game.player.invincibilityTimer = 0;
      game.player.applyDamage(amount);
      if (!game.player.active || game.player.health <= 0) {
        if (setScreenState) setScreenState('defeat');
        game.loop.stop();
      }
    }
  };

  (window as any).__TEST_SPAWN_ENEMY__ = (type: 'melee' | 'ranged' | 'coward', x?: number, y?: number) => {
    const spawnX = x ?? (game.player.x + 100);
    const spawnY = y ?? (game.player.y + 100);
    let enemy: any;
    if (type === 'melee') enemy = new MeleeEnemy(spawnX, spawnY);
    else if (type === 'ranged') enemy = new RangedEnemy(spawnX, spawnY);
    else enemy = new CowardEnemy(spawnX, spawnY);
    game.enemies.push(enemy);
    return enemy;
  };

  (window as any).__TEST_SPAWN_BOSS__ = (x?: number, y?: number) => {
    const bx = x ?? (game.mapData.bossRoom.centerX * 32 + 16);
    const by = y ?? (game.mapData.bossRoom.centerY * 32 + 16);
    const boss = new BossEnemy(bx, by, game.currentLevel);
    game.enemies.push(boss);
    return boss;
  };

  (window as any).__TEST_DAMAGE_ENEMY__ = (enemyIndex: number, amount: number) => {
    const enemy = game.enemies[enemyIndex];
    if (enemy) {
      enemy.takeDamage(amount);
    }
  };

  (window as any).__TEST_SHOOT_AT__ = (targetX: number, targetY: number) => {
    const angle = Math.atan2(targetY - game.player.y, targetX - game.player.x);
    const proj = new Projectile(game.player.x, game.player.y, Math.cos(angle) * 400, Math.sin(angle) * 400, 25, 'player');
    game.projectiles.push(proj);
  };

  (window as any).__TEST_TRIGGER_LEVEL_COMPLETE__ = () => {
    game.enemies.forEach(e => e.active = false);
    game.enemies = [];
    game.gameState = 'levelComplete';
    game.loop.stop();
    const rng = new SeededRandom('test-upgrade-seed');
    const upgrades = UpgradeSystem.getRandomUpgrades(rng, 3, game.appliedUpgrades);
    if (game.onLevelComplete) {
      game.onLevelComplete(upgrades);
    }
  };

  (window as any).__TEST_TRIGGER_VICTORY__ = () => {
    game.gameState = 'victory';
    game.loop.stop();
    if (game.onBossDefeated) {
      game.onBossDefeated();
    }
  };

  (window as any).__TEST_APPLY_UPGRADE__ = (type: UpgradeType) => {
    game.applyUpgrade(type);
  };

  (window as any).__TEST_GET_REPLAY_DATA__ = () => {
    return {
      seed: game.seed,
      recording: game.replaySystem.getRecording(),
      player: {
        x: game.player.x,
        y: game.player.y,
        health: game.player.health,
        ammo: game.player.weapon.ammo,
      },
      score: game.score,
      level: game.currentLevel,
      upgrades: [...game.appliedUpgrades],
      won: game.gameState === 'victory',
    };
  };

  (window as any).__TEST_LOAD_REPLAY__ = (frames: any[]) => {
    game.replaySystem.loadRecording(frames);
    game.replaySystem.startPlayback();
  };

  (window as any).__TEST_GET_GAME_STATE__ = () => {
    return {
      seed: game.seed,
      level: game.currentLevel,
      score: game.score,
      player: {
        x: game.player.x,
        y: game.player.y,
        health: game.player.health,
        ammo: game.player.weapon.ammo,
      },
      upgrades: [...game.appliedUpgrades],
      gameState: game.gameState,
      mapHash: game.mapData ? `${game.mapData.width}x${game.mapData.height}_${game.mapData.rooms.length}` : '',
    };
  };
}

export function unregisterTestHooks(): void {
  if (typeof window === 'undefined') return;

  delete (window as any).__GAME__;
  delete (window as any).__TEST_DAMAGE__;
  delete (window as any).__TEST_SPAWN_ENEMY__;
  delete (window as any).__TEST_SPAWN_BOSS__;
  delete (window as any).__TEST_DAMAGE_ENEMY__;
  delete (window as any).__TEST_SHOOT_AT__;
  delete (window as any).__TEST_TRIGGER_LEVEL_COMPLETE__;
  delete (window as any).__TEST_TRIGGER_VICTORY__;
  delete (window as any).__TEST_APPLY_UPGRADE__;
  delete (window as any).__TEST_GET_REPLAY_DATA__;
  delete (window as any).__TEST_LOAD_REPLAY__;
  delete (window as any).__TEST_GET_GAME_STATE__;
  delete (window as any).__TEST_RANGED__;
  delete (window as any).__TEST_COWARD__;
  delete (window as any).__TEST_CHASE_ENEMY__;
  delete (window as any).__TEST_TARGET_ENEMY__;
}
