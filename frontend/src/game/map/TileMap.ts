import { TileType } from './MapGenerator';

export class TileMap {
  public static readonly TILE_SIZE = 32;

  constructor(
    public grid: number[][],
    public width: number,
    public height: number
  ) {}

  public getTile(tx: number, ty: number): number {
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return TileType.WALL;
    return this.grid[ty][tx];
  }

  public isWalkable(tx: number, ty: number): boolean {
    const tile = this.getTile(tx, ty);
    return tile !== TileType.WALL && tile !== TileType.OBSTACLE;
  }

  public isWall(tx: number, ty: number): boolean {
    const tile = this.getTile(tx, ty);
    return tile === TileType.WALL || tile === TileType.OBSTACLE;
  }

  public worldToTile(wx: number, wy: number): { x: number; y: number } {
    return {
      x: Math.floor(wx / TileMap.TILE_SIZE),
      y: Math.floor(wy / TileMap.TILE_SIZE),
    };
  }

  public tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return {
      x: tx * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2,
      y: ty * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2,
    };
  }
}
