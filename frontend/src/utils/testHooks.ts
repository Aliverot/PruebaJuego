import { Game } from '../game/core/Game';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../game/entities/enemies/RangedEnemy';
import { CowardEnemy } from '../game/entities/enemies/CowardEnemy';
import { Projectile } from '../game/entities/Projectile';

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
}

export function unregisterTestHooks(): void {
  if (typeof window === 'undefined') return;

  delete (window as any).__GAME__;
  delete (window as any).__TEST_DAMAGE__;
  delete (window as any).__TEST_SPAWN_ENEMY__;
  delete (window as any).__TEST_DAMAGE_ENEMY__;
  delete (window as any).__TEST_SHOOT_AT__;
  delete (window as any).__TEST_RANGED__;
  delete (window as any).__TEST_COWARD__;
  delete (window as any).__TEST_CHASE_ENEMY__;
  delete (window as any).__TEST_TARGET_ENEMY__;
}
