import { TileMap } from '../map/TileMap';

export interface Point {
  x: number;
  y: number;
}

interface AStarNode {
  x: number;
  y: number;
  g: number;
  h: number;
  f: number;
  parent: AStarNode | null;
}

export class Pathfinding {
  private static readonly MAX_NODES = 1000;
  private static readonly DIRECTIONS = [
    { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
    { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 }
  ];

  public static findPath(
    startX: number, startY: number,
    endX: number, endY: number,
    tileMap: TileMap
  ): Point[] {
    const startTile = tileMap.worldToTile(startX, startY);
    const endTile = tileMap.worldToTile(endX, endY);

    if (tileMap.isWall(endTile.x, endTile.y)) {
      // Find nearest walkable tile to end
      const nearest = this.findNearestWalkable(endTile.x, endTile.y, tileMap);
      if (!nearest) return [];
      endTile.x = nearest.x;
      endTile.y = nearest.y;
    }

    if (startTile.x === endTile.x && startTile.y === endTile.y) return [];

    const openSet: AStarNode[] = [];
    const closedSet = new Set<string>();
    const key = (x: number, y: number) => `${x},${y}`;

    const startNode: AStarNode = {
      x: startTile.x, y: startTile.y,
      g: 0,
      h: this.heuristic(startTile.x, startTile.y, endTile.x, endTile.y),
      f: 0,
      parent: null
    };
    startNode.f = startNode.g + startNode.h;
    openSet.push(startNode);

    let nodesExplored = 0;

    while (openSet.length > 0 && nodesExplored < this.MAX_NODES) {
      // Find lowest f
      let lowestIdx = 0;
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].f < openSet[lowestIdx].f) lowestIdx = i;
      }
      const current = openSet[lowestIdx];

      if (current.x === endTile.x && current.y === endTile.y) {
        return this.reconstructPath(current, tileMap);
      }

      openSet.splice(lowestIdx, 1);
      closedSet.add(key(current.x, current.y));
      nodesExplored++;

      for (const dir of this.DIRECTIONS) {
        const nx = current.x + dir.x;
        const ny = current.y + dir.y;

        if (tileMap.isWall(nx, ny) || closedSet.has(key(nx, ny))) continue;

        // For diagonal, check both adjacent cells are walkable
        if (dir.x !== 0 && dir.y !== 0) {
          if (tileMap.isWall(current.x + dir.x, current.y) ||
              tileMap.isWall(current.x, current.y + dir.y)) continue;
        }

        const isDiagonal = dir.x !== 0 && dir.y !== 0;
        const g = current.g + (isDiagonal ? 1.414 : 1);
        const h = this.heuristic(nx, ny, endTile.x, endTile.y);

        const existing = openSet.find(n => n.x === nx && n.y === ny);
        if (existing) {
          if (g < existing.g) {
            existing.g = g;
            existing.f = g + existing.h;
            existing.parent = current;
          }
        } else {
          openSet.push({ x: nx, y: ny, g, h, f: g + h, parent: current });
        }
      }
    }

    return []; // No path found
  }

  private static heuristic(x1: number, y1: number, x2: number, y2: number): number {
    // Octile distance
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  }

  private static reconstructPath(node: AStarNode, tileMap: TileMap): Point[] {
    const path: Point[] = [];
    let current: AStarNode | null = node;
    while (current) {
      const world = tileMap.tileToWorld(current.x, current.y);
      path.unshift(world);
      current = current.parent;
    }
    // Remove start position
    if (path.length > 0) path.shift();
    return path;
  }

  private static findNearestWalkable(x: number, y: number, tileMap: TileMap): Point | null {
    for (let r = 1; r <= 5; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r || Math.abs(dy) === r) {
            if (!tileMap.isWall(x + dx, y + dy)) {
              return { x: x + dx, y: y + dy };
            }
          }
        }
      }
    }
    return null;
  }
}
