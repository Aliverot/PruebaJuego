import { describe, it, expect } from 'vitest';
import { MapGenerator, TileType } from '../game/map/MapGenerator';

describe('MapGenerator', () => {
  it('should generate a valid map with rooms, start, and boss room', () => {
    const generator = new MapGenerator('test-level-seed');
    const mapData = generator.generate(1);

    expect(mapData.width).toBeGreaterThanOrEqual(50);
    expect(mapData.height).toBeGreaterThanOrEqual(50);
    expect(mapData.rooms.length).toBeGreaterThan(1);
    expect(mapData.startRoom).toBeDefined();
    expect(mapData.bossRoom).toBeDefined();
  });

  it('should place start tile and boss tile in map grid', () => {
    const generator = new MapGenerator('test-tile-check');
    const mapData = generator.generate(1);

    const startTile = mapData.grid[mapData.startRoom.centerY][mapData.startRoom.centerX];
    const bossTile = mapData.grid[mapData.bossRoom.centerY][mapData.bossRoom.centerX];

    expect(startTile).toBe(TileType.START);
    expect(bossTile).toBe(TileType.BOSS_DOOR);
  });
});
