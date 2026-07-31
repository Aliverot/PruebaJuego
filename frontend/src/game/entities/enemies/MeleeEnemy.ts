import { BaseEnemy } from './BaseEnemy';

export class MeleeEnemy extends BaseEnemy {
  constructor(x: number, y: number) {
    super(x, y, 18, 18, 40, 40);
    this.detectionRange = 200;
    this.attackRange = 30;
    this.scoreValue = 100;
    this.baseSpeed = 120;
    this.damageAmount = 15;
    this.attackCooldown = 1;
    this.isRanged = false;
    this.color = '#ff3333';
  }
}
