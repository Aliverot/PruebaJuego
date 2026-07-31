import { Entity } from '../entities/Entity';
import { TileMap } from '../map/TileMap';
import { Projectile } from '../entities/Projectile';
import { Item } from '../entities/Item';
import { Player } from '../entities/Player';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class CollisionSystem {
  public static checkCollision(a: Bounds, b: Bounds): boolean {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  public static boundsCollidesWithWalls(bounds: Bounds, tileMap: TileMap): boolean {
    const startX = Math.floor(bounds.x / TileMap.TILE_SIZE);
    const startY = Math.floor(bounds.y / TileMap.TILE_SIZE);
    const endX = Math.floor((bounds.x + bounds.width) / TileMap.TILE_SIZE);
    const endY = Math.floor((bounds.y + bounds.height) / TileMap.TILE_SIZE);

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        if (tileMap.isWall(x, y)) {
          return true;
        }
      }
    }
    return false;
  }

  public static resolveEntityWallCollision(entity: Entity, tileMap: TileMap): void {
    const bounds = entity.getBounds();
    const startX = Math.floor(bounds.x / TileMap.TILE_SIZE);
    const startY = Math.floor(bounds.y / TileMap.TILE_SIZE);
    const endX = Math.floor((bounds.x + bounds.width) / TileMap.TILE_SIZE);
    const endY = Math.floor((bounds.y + bounds.height) / TileMap.TILE_SIZE);

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        if (tileMap.isWall(x, y)) {
          const wallBounds: Bounds = {
            x: x * TileMap.TILE_SIZE,
            y: y * TileMap.TILE_SIZE,
            width: TileMap.TILE_SIZE,
            height: TileMap.TILE_SIZE
          };
          const eb = entity.getBounds();
          if (this.checkCollision(eb, wallBounds)) {
            // Calculate overlap on each axis
            const overlapX = Math.min(eb.x + eb.width - wallBounds.x, wallBounds.x + wallBounds.width - eb.x);
            const overlapY = Math.min(eb.y + eb.height - wallBounds.y, wallBounds.y + wallBounds.height - eb.y);

            if (overlapX < overlapY) {
              // Push on X axis
              if (entity.x < x * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2) {
                entity.x -= overlapX;
              } else {
                entity.x += overlapX;
              }
              entity.velocityX = 0;
            } else {
              // Push on Y axis
              if (entity.y < y * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2) {
                entity.y -= overlapY;
              } else {
                entity.y += overlapY;
              }
              entity.velocityY = 0;
            }
          }
        }
      }
    }
  }

  public static checkProjectileHits(
    projectiles: Projectile[],
    entities: Entity[]
  ): { projectile: Projectile; entity: Entity }[] {
    const hits: { projectile: Projectile; entity: Entity }[] = [];
    for (const proj of projectiles) {
      if (!proj.active) continue;
      const pBounds = { x: proj.x - 2, y: proj.y - 2, width: 4, height: 4 };
      for (const ent of entities) {
        if (!ent.active) continue;
        if (this.checkCollision(pBounds, ent.getBounds())) {
          hits.push({ projectile: proj, entity: ent });
          proj.active = false;
          break;
        }
      }
    }
    return hits;
  }

  public static checkPlayerItemPickup(player: Player, items: Item[]): Item[] {
    const picked: Item[] = [];
    const pBounds = player.getBounds();
    for (const item of items) {
      if (!item.active) continue;
      if (this.checkCollision(pBounds, item.getBounds())) {
        picked.push(item);
        item.active = false;
      }
    }
    return picked;
  }
}
