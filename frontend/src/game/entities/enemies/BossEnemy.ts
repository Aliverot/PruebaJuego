import { BaseEnemy } from './BaseEnemy';
import { Projectile } from '../Projectile';
import { Player } from '../Player';
import { TileMap } from '../../map/TileMap';
import { CollisionSystem } from '../../systems/CollisionSystem';

export class BossEnemy extends BaseEnemy {
  public phase = 1;
  public phaseTimer = 0;
  public chargeTarget: { x: number; y: number } | null = null;
  public isCharging = false;
  public minionSpawnTimer = 0;
  private level: number;

  constructor(x: number, y: number, level: number) {
    super(x, y, 40, 40, 500 + 200 * level, 500 + 200 * level);
    this.level = level;
    this.detectionRange = 1000;
    this.attackRange = 300;
    this.scoreValue = 1000 * level;
    this.baseSpeed = 60;
    this.damageAmount = 20;
    this.attackCooldown = 1.2;
    this.isRanged = true;
    this.preferredDistance = 200;
    this.color = '#cc0000';
  }

  public updateEnemy(dt: number, player: Player, tileMap: TileMap, enemies: BaseEnemy[]): void {
    // Update phase based on health
    const healthPercent = this.health / this.maxHealth;
    const newPhase = healthPercent > 0.6 ? 1 : healthPercent > 0.3 ? 2 : 3;
    
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.onPhaseChange();
    }

    // Phase-specific behavior
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      this.performPhaseAttack(player);
    }

    // Chase player
    const dist = this.distanceTo(player);
    if (this.isCharging && this.chargeTarget) {
      const dx = this.chargeTarget.x - this.x;
      const dy = this.chargeTarget.y - this.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d < 20) {
        this.isCharging = false;
        this.chargeTarget = null;
      } else {
        this.velocityX = (dx / d) * this.baseSpeed * 3;
        this.velocityY = (dy / d) * this.baseSpeed * 3;
      }
    } else if (dist > this.preferredDistance) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d > 0) {
        this.velocityX = (dx / d) * this.baseSpeed;
        this.velocityY = (dy / d) * this.baseSpeed;
      }
    } else {
      this.velocityX *= 0.9;
      this.velocityY *= 0.9;
    }

    // Apply movement with wall collision - call the base class logic
    const newX = this.x + this.velocityX * dt;
    const newY = this.y + this.velocityY * dt;
    
    const testBoundsX = { x: newX - this.width/2, y: this.y - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsX, tileMap)) {
      this.x = newX;
    }
    const testBoundsY = { x: this.x - this.width/2, y: newY - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsY, tileMap)) {
      this.y = newY;
    }
  }

  private onPhaseChange(): void {
    // Phase transition effects
    switch (this.phase) {
      case 2:
        this.baseSpeed = 100;
        this.attackCooldown = 0.8;
        this.color = '#ff3300';
        break;
      case 3:
        this.baseSpeed = 140;
        this.attackCooldown = 0.5;
        this.color = '#ff0066';
        break;
    }
  }

  private performPhaseAttack(player: Player): void {
    const angle = this.angleTo(player);
    
    switch (this.phase) {
      case 1: {
        // Single projectile
        this.pendingProjectiles.push(new Projectile(
          this.x, this.y,
          Math.cos(angle) * 300, Math.sin(angle) * 300,
          this.damageAmount, 'enemy'
        ));
        this.phaseTimer = this.attackCooldown;
        break;
      }
      case 2: {
        // Spread shot (3 projectiles)
        for (let i = -1; i <= 1; i++) {
          const a = angle + i * 0.3;
          this.pendingProjectiles.push(new Projectile(
            this.x, this.y,
            Math.cos(a) * 300, Math.sin(a) * 300,
            this.damageAmount * 0.8, 'enemy'
          ));
        }
        this.phaseTimer = this.attackCooldown;
        break;
      }
      case 3: {
        // Rapid fire arc + occasional charge
        for (let i = -2; i <= 2; i++) {
          const a = angle + i * 0.25;
          this.pendingProjectiles.push(new Projectile(
            this.x, this.y,
            Math.cos(a) * 350, Math.sin(a) * 350,
            this.damageAmount * 0.6, 'enemy'
          ));
        }
        // Chance to charge
        if (Math.random() < 0.3) {
          this.isCharging = true;
          this.chargeTarget = { x: player.x, y: player.y };
        }
        this.phaseTimer = this.attackCooldown;
        break;
      }
    }
  }
}
