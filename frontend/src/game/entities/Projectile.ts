import { Entity } from './Entity';
import { TileMap } from '../map/TileMap';
import { CollisionSystem } from '../systems/CollisionSystem';

export class Projectile extends Entity {
  public damage: number;
  public owner: 'player' | 'enemy';
  public lifetime: number;
  public isCrit: boolean;
  public trail: { x: number; y: number }[] = [];

  constructor(
    x: number, y: number,
    vx: number, vy: number,
    damage: number,
    owner: 'player' | 'enemy',
    isCrit: boolean = false
  ) {
    super(x, y, 4, 4, 1, 1);
    this.velocityX = vx;
    this.velocityY = vy;
    this.damage = damage;
    this.owner = owner;
    this.lifetime = 3;
    this.isCrit = isCrit;
  }

  public updateProjectile(dt: number, tileMap: TileMap): void {
    // Store trail
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 5) this.trail.shift();

    this.x += this.velocityX * dt;
    this.y += this.velocityY * dt;
    this.lifetime -= dt;

    if (this.lifetime <= 0) {
      this.active = false;
      return;
    }

    // Wall collision
    const bounds = { x: this.x - 2, y: this.y - 2, width: 4, height: 4 };
    if (CollisionSystem.boundsCollidesWithWalls(bounds, tileMap)) {
      this.active = false;
    }
  }
}
