import { State, StateContext } from './StateMachine';
import { Pathfinding } from './Pathfinding';
import { TileMap } from '../map/TileMap';
import { Projectile } from '../entities/Projectile';

export class PatrolState implements State {
  name = 'patrol';
  private wanderTimer = 0;
  private wanderTarget: { x: number; y: number } | null = null;

  enter(): void {
    this.wanderTimer = 0;
    this.wanderTarget = null;
  }

  update(dt: number, ctx: StateContext): string | null {
    const { enemy, player} = ctx;
    
    // Check for player detection
    const dist = enemy.distanceTo(player);
    if (dist < enemy.detectionRange && player.active) {
      return 'chase';
    }

    // Wander
    this.wanderTimer -= dt;
    if (this.wanderTimer <= 0 || !this.wanderTarget) {
      this.wanderTimer = 2 + Math.random() * 3;
      const angle = Math.random() * Math.PI * 2;
      this.wanderTarget = {
        x: enemy.x + Math.cos(angle) * 60,
        y: enemy.y + Math.sin(angle) * 60
      };
    }

    if (this.wanderTarget) {
      const dx = this.wanderTarget.x - enemy.x;
      const dy = this.wanderTarget.y - enemy.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist > 5) {
        enemy.velocityX = (dx / dist) * enemy.baseSpeed * 0.3;
        enemy.velocityY = (dy / dist) * enemy.baseSpeed * 0.3;
      } else {
        enemy.velocityX = 0;
        enemy.velocityY = 0;
      }
    }

    return null;
  }

  exit(): void {}
}

export class ChaseState implements State {
  name = 'chase';
  private pathTimer = 0;
  private path: { x: number; y: number }[] = [];
  private pathIndex = 0;
  private lostTimer = 0;

  enter(): void {
    this.pathTimer = 0;
    this.path = [];
    this.pathIndex = 0;
    this.lostTimer = 0;
  }

  update(dt: number, ctx: StateContext): string | null {
    const { enemy, player, tileMap } = ctx;
    const dist = enemy.distanceTo(player);

    // Check flee condition
    if (enemy.fleeHealthThreshold > 0 && enemy.health / enemy.maxHealth < enemy.fleeHealthThreshold) {
      return 'flee';
    }

    // Check attack range
    if (dist < enemy.attackRange) {
      return 'attack';
    }

    // Lost player
    if (dist > enemy.detectionRange * 1.5) {
      this.lostTimer += dt;
      if (this.lostTimer > 3) return 'patrol';
    } else {
      this.lostTimer = 0;
    }

    // Update path periodically
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.5;
      this.path = Pathfinding.findPath(enemy.x, enemy.y, player.x, player.y, tileMap);
      this.pathIndex = 0;
    }

    // Follow path
    if (this.path.length > 0 && this.pathIndex < this.path.length) {
      const target = this.path[this.pathIndex];
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      
      if (d < TileMap.TILE_SIZE * 0.5) {
        this.pathIndex++;
      } else {
        enemy.velocityX = (dx / d) * enemy.baseSpeed;
        enemy.velocityY = (dy / d) * enemy.baseSpeed;
      }
    } else {
      // Direct chase if no path
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d > 0) {
        enemy.velocityX = (dx / d) * enemy.baseSpeed;
        enemy.velocityY = (dy / d) * enemy.baseSpeed;
      }
    }

    return null;
  }

  exit(): void {}
}

export class AttackState implements State {
  name = 'attack';
  private attackTimer = 0;

  enter(ctx: StateContext): void {
    this.attackTimer = 0;
    ctx.enemy.velocityX = 0;
    ctx.enemy.velocityY = 0;
  }

  update(dt: number, ctx: StateContext): string | null {
    const { enemy, player } = ctx;
    const dist = enemy.distanceTo(player);

    // Check flee
    if (enemy.fleeHealthThreshold > 0 && enemy.health / enemy.maxHealth < enemy.fleeHealthThreshold) {
      return 'flee';
    }

    // Out of attack range
    if (dist > enemy.attackRange * 1.2) {
      return 'chase';
    }

    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      this.attackTimer = enemy.attackCooldown || 1;
      
      // Perform attack based on enemy type
      if (enemy.isRanged) {
        // Ranged attack - create projectile
        const angle = enemy.angleTo(player);
        const proj = new Projectile(
          enemy.x, enemy.y,
          Math.cos(angle) * 250,
          Math.sin(angle) * 250,
          enemy.damageAmount || 10,
          'enemy'
        );
        enemy.pendingProjectiles.push(proj);
      } else {
        // Melee attack - damage player directly if close enough
        if (dist < enemy.attackRange) {
          player.applyDamage(enemy.damageAmount || 15);
        }
      }
    }

    // Face player but keep some distance for ranged
    if (enemy.isRanged && dist < enemy.preferredDistance) {
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d > 0) {
        enemy.velocityX = (dx / d) * enemy.baseSpeed * 0.5;
        enemy.velocityY = (dy / d) * enemy.baseSpeed * 0.5;
      }
    } else {
      enemy.velocityX = 0;
      enemy.velocityY = 0;
    }

    return null;
  }

  exit(): void {}
}

export class FleeState implements State {
  name = 'flee';
  private fleeTimer = 0;

  enter(): void {
    this.fleeTimer = 0;
  }

  update(dt: number, ctx: StateContext): string | null {
    const { enemy, player } = ctx;
    
    // Run away from player
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d = Math.sqrt(dx*dx + dy*dy);
    
    if (d > 0) {
      const fleeSpeed = enemy.fleeSpeed || enemy.baseSpeed * 1.4;
      enemy.velocityX = (dx / d) * fleeSpeed;
      enemy.velocityY = (dy / d) * fleeSpeed;
    }

    // If far enough away and health recovered, go back to patrol
    this.fleeTimer += dt;
    if (enemy.distanceTo(player) > enemy.detectionRange * 1.5 || this.fleeTimer > 5) {
      return 'patrol';
    }

    return null;
  }

  exit(): void {}
}
