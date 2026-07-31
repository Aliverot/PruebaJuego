import { BaseEnemy } from './BaseEnemy';

export class RangedEnemy extends BaseEnemy {
  constructor(x: number, y: number) {
    super(x, y, 18, 18, 30, 30);
    this.detectionRange = 250;
    this.attackRange = 180;
    this.scoreValue = 150;
    this.baseSpeed = 80;
    this.damageAmount = 10;
    this.attackCooldown = 1.5;
    this.isRanged = true;
    this.preferredDistance = 140;
    this.color = '#ffcc00';
  }
}
