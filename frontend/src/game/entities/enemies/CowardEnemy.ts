import { BaseEnemy } from './BaseEnemy';

export class CowardEnemy extends BaseEnemy {
  constructor(x: number, y: number) {
    super(x, y, 18, 18, 50, 50);
    this.detectionRange = 220;
    this.attackRange = 150;
    this.scoreValue = 200;
    this.baseSpeed = 100;
    this.damageAmount = 12;
    this.attackCooldown = 1.2;
    this.isRanged = true;
    this.preferredDistance = 120;
    this.fleeHealthThreshold = 0.4;
    this.fleeSpeed = 140;
    this.color = '#aa44ff';
  }
}
