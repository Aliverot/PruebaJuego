import { SeededRandom } from '../core/SeededRandom';

export enum TileType {
  WALL = 0,
  FLOOR = 1,
  DOOR = 2,
  CHEST = 3,
  OBSTACLE = 4,
  START = 5,
  BOSS_DOOR = 6
}

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  centerX: number;
  centerY: number;
  connections: number[];
}

export interface MapData {
  grid: number[][];
  rooms: Room[];
  startRoom: Room;
  bossRoom: Room;
  chestRooms: Room[];
  enemySpawns: { x: number; y: number; type: 'melee' | 'ranged' | 'coward' }[];
  width: number;
  height: number;
}

interface BSPNode {
  x: number; y: number; w: number; h: number;
  left?: BSPNode;
  right?: BSPNode;
  room?: Room;
}

export class MapGenerator {
  private rng: SeededRandom;

  constructor(seed: string) {
    this.rng = new SeededRandom(seed);
  }

  public generate(level: number): MapData {
    const width = 50 + level * 10;
    const height = 50 + level * 10;
    const grid: number[][] = Array(height).fill(0).map(() => Array(width).fill(TileType.WALL));
    
    // BSP split
    const root: BSPNode = { x: 1, y: 1, w: width - 2, h: height - 2 };
    const minRoomSize = 6;
    const maxDepth = 5 + Math.min(level, 5);
    this.splitBSP(root, 0, maxDepth, minRoomSize);
    
    // Collect leaf nodes and create rooms
    const rooms: Room[] = [];
    this.createRooms(root, grid, rooms);

    // If BSP didn't generate enough rooms, add more randomly
    const targetRooms = 10 + level * 3;
    let attempts = 0;
    while (rooms.length < targetRooms && attempts < 200) {
      attempts++;
      const w = this.rng.nextInt(5, 10);
      const h = this.rng.nextInt(5, 10);
      const x = this.rng.nextInt(2, width - w - 2);
      const y = this.rng.nextInt(2, height - h - 2);
      
      let overlap = false;
      for (const r of rooms) {
        if (x - 1 <= r.x + r.w && x + w + 1 >= r.x && y - 1 <= r.y + r.h && y + h + 1 >= r.y) {
          overlap = true;
          break;
        }
      }
      
      if (!overlap) {
        const room: Room = { x, y, w, h, centerX: Math.floor(x + w/2), centerY: Math.floor(y + h/2), connections: [] };
        rooms.push(room);
        this.carveRoom(grid, room);
      }
    }

    // Connect rooms with corridors (MST-like)
    this.connectRooms(grid, rooms);
    
    // Verify connectivity with flood fill
    this.ensureConnectivity(grid, rooms);

    // Designate start room (first room)
    const startRoom = rooms[0];
    grid[startRoom.centerY][startRoom.centerX] = TileType.START;

    // Boss room = farthest from start
    let maxDist = 0;
    let bossRoom = rooms[rooms.length - 1];
    for (const r of rooms) {
      const dist = Math.abs(r.centerX - startRoom.centerX) + Math.abs(r.centerY - startRoom.centerY);
      if (dist > maxDist) {
        maxDist = dist;
        bossRoom = r;
      }
    }
    grid[bossRoom.centerY][bossRoom.centerX] = TileType.BOSS_DOOR;

    // Chest rooms (1-3, prefer smaller rooms)
    const chestRooms: Room[] = [];
    const nonSpecialRooms = rooms.filter(r => r !== startRoom && r !== bossRoom);
    const sortedBySize = [...nonSpecialRooms].sort((a, b) => (a.w * a.h) - (b.w * b.h));
    const numChests = Math.min(this.rng.nextInt(1, 3), sortedBySize.length);
    for (let i = 0; i < numChests; i++) {
      chestRooms.push(sortedBySize[i]);
      const r = sortedBySize[i];
      grid[r.centerY][r.centerX] = TileType.CHEST;
    }

    // Place obstacles in rooms
    for (const room of rooms) {
      if (room === startRoom) continue;
      const numObstacles = this.rng.nextInt(0, Math.floor(room.w * room.h / 15));
      for (let i = 0; i < numObstacles; i++) {
        const ox = this.rng.nextInt(room.x + 1, room.x + room.w - 2);
        const oy = this.rng.nextInt(room.y + 1, room.y + room.h - 2);
        if (grid[oy][ox] === TileType.FLOOR && 
            !(ox === room.centerX && oy === room.centerY)) {
          grid[oy][ox] = TileType.OBSTACLE;
        }
      }
    }

    // Enemy spawns
    const enemySpawns: MapData['enemySpawns'] = [];
    const enemyTypes: ('melee' | 'ranged' | 'coward')[] = ['melee', 'ranged', 'coward'];
    for (const room of nonSpecialRooms) {
      if (chestRooms.includes(room)) continue;
      const numEnemies = this.rng.nextInt(1, 2 + level);
      for (let i = 0; i < numEnemies; i++) {
        const ex = this.rng.nextInt(room.x + 1, room.x + room.w - 2);
        const ey = this.rng.nextInt(room.y + 1, room.y + room.h - 2);
        if (grid[ey][ex] === TileType.FLOOR) {
          enemySpawns.push({
            x: ex, y: ey,
            type: this.rng.pick(enemyTypes)
          });
        }
      }
    }

    return { grid, rooms, startRoom, bossRoom, chestRooms, enemySpawns, width, height };
  }

  private splitBSP(node: BSPNode, depth: number, maxDepth: number, minSize: number): void {
    if (depth >= maxDepth || node.w < minSize * 2 || node.h < minSize * 2) return;

    const splitH = node.w > node.h ? false : node.h > node.w ? true : this.rng.next() > 0.5;

    if (splitH) {
      const split = this.rng.nextInt(minSize, node.h - minSize);
      node.left = { x: node.x, y: node.y, w: node.w, h: split };
      node.right = { x: node.x, y: node.y + split, w: node.w, h: node.h - split };
    } else {
      const split = this.rng.nextInt(minSize, node.w - minSize);
      node.left = { x: node.x, y: node.y, w: split, h: node.h };
      node.right = { x: node.x + split, y: node.y, w: node.w - split, h: node.h };
    }

    this.splitBSP(node.left, depth + 1, maxDepth, minSize);
    this.splitBSP(node.right, depth + 1, maxDepth, minSize);
  }

  private createRooms(node: BSPNode, grid: number[][], rooms: Room[]): void {
    if (node.left && node.right) {
      this.createRooms(node.left, grid, rooms);
      this.createRooms(node.right, grid, rooms);
    } else {
      // Leaf node - create room
      const w = this.rng.nextInt(Math.max(4, Math.floor(node.w * 0.5)), Math.min(12, node.w - 1));
      const h = this.rng.nextInt(Math.max(4, Math.floor(node.h * 0.5)), Math.min(12, node.h - 1));
      const x = this.rng.nextInt(node.x, node.x + node.w - w - 1);
      const y = this.rng.nextInt(node.y, node.y + node.h - h - 1);

      const room: Room = { x, y, w, h, centerX: Math.floor(x + w/2), centerY: Math.floor(y + h/2), connections: [] };
      rooms.push(room);
      node.room = room;
      this.carveRoom(grid, room);
    }
  }

  private carveRoom(grid: number[][], room: Room): void {
    for (let ry = room.y; ry < room.y + room.h; ry++) {
      for (let rx = room.x; rx < room.x + room.w; rx++) {
        if (ry >= 0 && ry < grid.length && rx >= 0 && rx < grid[0].length) {
          grid[ry][rx] = TileType.FLOOR;
        }
      }
    }
  }

  private connectRooms(grid: number[][], rooms: Room[]): void {
    // Sort rooms by position for somewhat linear connections
    const sorted = [...rooms].sort((a, b) => (a.centerX + a.centerY) - (b.centerX + b.centerY));
    
    for (let i = 0; i < sorted.length - 1; i++) {
      this.carveCorridor(grid, sorted[i].centerX, sorted[i].centerY, sorted[i+1].centerX, sorted[i+1].centerY);
      sorted[i].connections.push(rooms.indexOf(sorted[i+1]));
      sorted[i+1].connections.push(rooms.indexOf(sorted[i]));
    }

    // Add a few extra connections for loops
    const extraConnections = this.rng.nextInt(1, Math.floor(rooms.length / 4));
    for (let i = 0; i < extraConnections; i++) {
      const a = this.rng.nextInt(0, rooms.length - 1);
      let b = this.rng.nextInt(0, rooms.length - 1);
      if (a !== b) {
        this.carveCorridor(grid, rooms[a].centerX, rooms[a].centerY, rooms[b].centerX, rooms[b].centerY);
      }
    }
  }

  private carveCorridor(grid: number[][], x1: number, y1: number, x2: number, y2: number): void {
    let x = x1;
    let y = y1;
    
    // L-shaped corridor
    const goHorizontalFirst = this.rng.next() > 0.5;
    
    if (goHorizontalFirst) {
      while (x !== x2) {
        x += x < x2 ? 1 : -1;
        if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
          grid[y][x] = grid[y][x] === TileType.WALL ? TileType.FLOOR : grid[y][x];
          // Make corridor 2 tiles wide sometimes
          if (y + 1 < grid.length && grid[y+1][x] === TileType.WALL) {
            grid[y+1][x] = TileType.FLOOR;
          }
        }
      }
      while (y !== y2) {
        y += y < y2 ? 1 : -1;
        if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
          grid[y][x] = grid[y][x] === TileType.WALL ? TileType.FLOOR : grid[y][x];
          if (x + 1 < grid[0].length && grid[y][x+1] === TileType.WALL) {
            grid[y][x+1] = TileType.FLOOR;
          }
        }
      }
    } else {
      while (y !== y2) {
        y += y < y2 ? 1 : -1;
        if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
          grid[y][x] = grid[y][x] === TileType.WALL ? TileType.FLOOR : grid[y][x];
          if (x + 1 < grid[0].length && grid[y][x+1] === TileType.WALL) {
            grid[y][x+1] = TileType.FLOOR;
          }
        }
      }
      while (x !== x2) {
        x += x < x2 ? 1 : -1;
        if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
          grid[y][x] = grid[y][x] === TileType.WALL ? TileType.FLOOR : grid[y][x];
          if (y + 1 < grid.length && grid[y+1][x] === TileType.WALL) {
            grid[y+1][x] = TileType.FLOOR;
          }
        }
      }
    }
  }

  private ensureConnectivity(grid: number[][], rooms: Room[]): void {
    if (rooms.length < 2) return;
    const visited = new Set<string>();
    const queue = [{ x: rooms[0].centerX, y: rooms[0].centerY }];
    visited.add(`${rooms[0].centerX},${rooms[0].centerY}`);
    
    while (queue.length > 0) {
      const pos = queue.shift()!;
      for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const nx = pos.x + dx;
        const ny = pos.y + dy;
        const key = `${nx},${ny}`;
        if (!visited.has(key) && ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length && grid[ny][nx] !== TileType.WALL) {
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    
    // Connect any unreachable rooms
    for (const room of rooms) {
      if (!visited.has(`${room.centerX},${room.centerY}`)) {
        // Find nearest reachable room
        let nearestDist = Infinity;
        let nearestRoom = rooms[0];
        for (const r of rooms) {
          if (visited.has(`${r.centerX},${r.centerY}`)) {
            const dist = Math.abs(r.centerX - room.centerX) + Math.abs(r.centerY - room.centerY);
            if (dist < nearestDist) {
              nearestDist = dist;
              nearestRoom = r;
            }
          }
        }
        this.carveCorridor(grid, room.centerX, room.centerY, nearestRoom.centerX, nearestRoom.centerY);
      }
    }
  }
}
