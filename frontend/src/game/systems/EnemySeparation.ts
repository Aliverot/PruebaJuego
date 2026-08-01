import { TileMap } from '../map/TileMap';
import { CollisionSystem } from './CollisionSystem';

/**
 * EnemySeparation – steering-based separation to prevent enemies from
 * occupying the same space.
 *
 * Guarantees:
 *  - No division by zero (jitter when dist < MIN_DIST)
 *  - Force clamped to MAX_FORCE per frame
 *  - Wall-safe: separation velocity is rejected axis-by-axis the same way
 *    BaseEnemy.updateEnemy does, so enemies are never pushed into walls
 *  - Gentle (impulse-based, not position teleport)
 */
export class EnemySeparation {
  /** Radius within which separation force is applied (pixels) */
  public static readonly SEPARATION_RADIUS = 28;

  /** Maximum separation velocity magnitude (pixels / second) */
  public static readonly MAX_FORCE = 60;

  /** Minimum distance before jitter is used to avoid div/0 */
  private static readonly MIN_DIST = 0.01;

  /**
   * Apply separation steering forces and immediately resolve wall collisions.
   * Call this ONCE per frame before position integration in BaseEnemy.updateEnemy.
   *
   * @param enemies – full list of active enemies (may include `self`)
   * @param tileMap – used for wall rejection
   * @param dt      – delta time in seconds
   */
  public static applyAndResolve(
    enemies: { x: number; y: number; width: number; height: number; active: boolean; velocityX: number; velocityY: number }[],
    tileMap: TileMap,
    dt: number
  ): void {
    const radius = EnemySeparation.SEPARATION_RADIUS;
    const maxForce = EnemySeparation.MAX_FORCE;

    for (let i = 0; i < enemies.length; i++) {
      const self = enemies[i];
      if (!self.active) continue;

      let fx = 0;
      let fy = 0;

      for (let j = 0; j < enemies.length; j++) {
        if (i === j) continue;
        const other = enemies[j];
        if (!other.active) continue;

        const dx = self.x - other.x;
        const dy = self.y - other.y;
        let dist = Math.sqrt(dx * dx + dy * dy);

        if (dist >= radius) continue;

        // Avoid div/0: if two enemies are exactly on top of each other, use
        // a small deterministic jitter direction based on their indices.
        let nx: number;
        let ny: number;
        if (dist < EnemySeparation.MIN_DIST) {
          // Deterministic unit vector from index pair
          const angle = ((i * 137.508 + j * 97.31) % 360) * (Math.PI / 180);
          nx = Math.cos(angle);
          ny = Math.sin(angle);
          dist = EnemySeparation.MIN_DIST;
        } else {
          nx = dx / dist;
          ny = dy / dist;
        }

        // Linear falloff: full force at dist=0, zero at dist=radius
        const strength = (radius - dist) / radius;
        fx += nx * strength;
        fy += ny * strength;
      }

      if (fx === 0 && fy === 0) continue;

      // Clamp the separation force magnitude
      const mag = Math.sqrt(fx * fx + fy * fy);
      if (mag > 1) {
        fx = (fx / mag) * maxForce;
        fy = (fy / mag) * maxForce;
      } else {
        fx *= maxForce;
        fy *= maxForce;
      }

      // Apply separation as a velocity delta (not absolute position teleport)
      // and resolve wall collisions axis-by-axis
      const newX = self.x + fx * dt;
      const boundsX = {
        x: newX - self.width / 2,
        y: self.y - self.height / 2,
        width: self.width,
        height: self.height,
      };
      if (!CollisionSystem.boundsCollidesWithWalls(boundsX, tileMap)) {
        self.x = newX;
      }

      const newY = self.y + fy * dt;
      const boundsY = {
        x: self.x - self.width / 2,
        y: newY - self.height / 2,
        width: self.width,
        height: self.height,
      };
      if (!CollisionSystem.boundsCollidesWithWalls(boundsY, tileMap)) {
        self.y = newY;
      }
    }
  }
}
