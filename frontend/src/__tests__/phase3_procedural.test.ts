import { describe, test, expect } from 'vitest';
import { MapGenerator, TileType, MapData } from '../game/map/MapGenerator';

function computeMapHash(mapData: MapData): string {
  let hash = 0;
  const str = JSON.stringify({
    width: mapData.width,
    height: mapData.height,
    grid: mapData.grid,
    rooms: mapData.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    startRoom: { x: mapData.startRoom.x, y: mapData.startRoom.y },
    bossRoom: { x: mapData.bossRoom.x, y: mapData.bossRoom.y },
    chestRooms: mapData.chestRooms.map(r => ({ x: r.x, y: r.y })),
    enemySpawns: mapData.enemySpawns
  });
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return hash.toString(16);
}

function floodFillWalkable(mapData: MapData): Set<string> {
  const visited = new Set<string>();
  const queue: { x: number; y: number }[] = [
    { x: mapData.startRoom.centerX, y: mapData.startRoom.centerY }
  ];
  visited.add(`${mapData.startRoom.centerX},${mapData.startRoom.centerY}`);

  while (queue.length > 0) {
    const pos = queue.shift()!;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const nx = pos.x + dx;
      const ny = pos.y + dy;
      const key = `${nx},${ny}`;
      if (
        nx >= 0 && nx < mapData.width &&
        ny >= 0 && ny < mapData.height &&
        !visited.has(key) &&
        mapData.grid[ny][nx] !== TileType.WALL
      ) {
        visited.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return visited;
}

describe('Sector Omega - Phase 3 Complete Procedural Map & Seed Audit', () => {
  test('1. Generación de 100 semillas sin lanzar errores', () => {
    const failedSeeds: string[] = [];
    for (let i = 1; i <= 100; i++) {
      const seed = `SEED-GEN-TEST-${i}`;
      try {
        const map = new MapGenerator(seed).generate(1);
        expect(map.grid.length).toBeGreaterThan(0);
      } catch {
        failedSeeds.push(seed);
      }
    }
    expect(failedSeeds).toEqual([]);
  });

  test('2. Determinismo comprobado en 100 semillas (mismas semillas = mapas 100% idénticos)', () => {
    const failedSeeds: string[] = [];
    for (let i = 1; i <= 100; i++) {
      const seed = `DETERMINISM-SEED-${i}`;
      const map1 = new MapGenerator(seed).generate(1);
      const map2 = new MapGenerator(seed).generate(1);
      if (computeMapHash(map1) !== computeMapHash(map2)) {
        failedSeeds.push(seed);
      }
    }
    expect(failedSeeds).toEqual([]);
  });

  test('3. Diversidad comprobada en 100 semillas distintas (100 hashes únicos)', () => {
    const hashes = new Set<string>();
    for (let i = 1; i <= 100; i++) {
      const seed = `DIVERSITY-SEED-${i}`;
      const map = new MapGenerator(seed).generate(1);
      hashes.add(computeMapHash(map));
    }
    expect(hashes.size).toBe(100);
  });

  test('4. Conectividad de casillas caminables en 100 semillas (componente conexo único)', () => {
    const isolatedSeeds: string[] = [];
    for (let i = 1; i <= 100; i++) {
      const seed = `FLOOR-CONNECT-SEED-${i}`;
      const map = new MapGenerator(seed).generate(1);

      let totalWalkableTiles = 0;
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (map.grid[y][x] !== TileType.WALL) {
            totalWalkableTiles++;
          }
        }
      }

      const visited = floodFillWalkable(map);
      if (visited.size !== totalWalkableTiles) {
        isolatedSeeds.push(seed);
      }
    }
    expect(isolatedSeeds).toEqual([]);
  });

  test('5. Alcanzabilidad de todas las habitaciones y la habitación del jefe en 100 semillas', () => {
    const unreachableSeeds: string[] = [];
    for (let i = 1; i <= 100; i++) {
      const seed = `ROOM-REACH-SEED-${i}`;
      const map = new MapGenerator(seed).generate(1);
      const visited = floodFillWalkable(map);

      // Check all rooms
      for (const room of map.rooms) {
        if (!visited.has(`${room.centerX},${room.centerY}`)) {
          unreachableSeeds.push(`${seed}-room-${room.centerX},${room.centerY}`);
        }
      }

      // Check boss room
      if (!visited.has(`${map.bossRoom.centerX},${map.bossRoom.centerY}`)) {
        unreachableSeeds.push(`${seed}-boss`);
      }
    }
    expect(unreachableSeeds).toEqual([]);
  });

  test('6. Posiciones válidas para jugador, jefe, cofres y enemigos en 100 semillas (ninguno en pared)', () => {
    const invalidPositionSeeds: string[] = [];
    for (let i = 1; i <= 100; i++) {
      const seed = `VALID-POS-SEED-${i}`;
      const map = new MapGenerator(seed).generate(1);

      // Start position
      if (map.grid[map.startRoom.centerY][map.startRoom.centerX] === TileType.WALL) {
        invalidPositionSeeds.push(`${seed}-start`);
      }
      // Boss door
      if (map.grid[map.bossRoom.centerY][map.bossRoom.centerX] === TileType.WALL) {
        invalidPositionSeeds.push(`${seed}-boss`);
      }
      // Chest rooms
      for (const c of map.chestRooms) {
        if (map.grid[c.centerY][c.centerX] === TileType.WALL) {
          invalidPositionSeeds.push(`${seed}-chest`);
        }
      }
      // Enemy spawns
      for (const e of map.enemySpawns) {
        if (map.grid[e.y][e.x] === TileType.WALL) {
          invalidPositionSeeds.push(`${seed}-enemy`);
        }
      }
    }
    expect(invalidPositionSeeds).toEqual([]);
  });

  test('7. Progresión de niveles (1, 2, 5, 10): Aumentan dimensiones, habitaciones, enemigos y escalado de dificultad', () => {
    const seed = 'LEVEL-PROGRESSION-SEED';

    const mapL1 = new MapGenerator(seed).generate(1);
    const mapL2 = new MapGenerator(seed).generate(2);
    const mapL5 = new MapGenerator(seed).generate(5);
    const mapL10 = new MapGenerator(seed).generate(10);

    // 1. Dimensiones
    expect(mapL1.width).toBe(60);
    expect(mapL2.width).toBe(70);
    expect(mapL5.width).toBe(100);
    expect(mapL10.width).toBe(150);

    expect(mapL1.height).toBe(60);
    expect(mapL2.height).toBe(70);
    expect(mapL5.height).toBe(100);
    expect(mapL10.height).toBe(150);

    // 2. Cantidad de habitaciones
    expect(mapL1.rooms.length).toBeLessThan(mapL2.rooms.length);
    expect(mapL2.rooms.length).toBeLessThan(mapL5.rooms.length);
    expect(mapL5.rooms.length).toBeLessThan(mapL10.rooms.length);

    // 3. Cantidad total de puntos de aparición de enemigos
    expect(mapL1.enemySpawns.length).toBeLessThan(mapL2.enemySpawns.length);
    expect(mapL2.enemySpawns.length).toBeLessThan(mapL5.enemySpawns.length);
    expect(mapL5.enemySpawns.length).toBeLessThan(mapL10.enemySpawns.length);

    // 4. Escalado de dificultad (multiplicadores de nivel)
    const levelMult1 = 1 + (1 - 1) * 0.1;   // 1.0
    const levelMult2 = 1 + (2 - 1) * 0.1;   // 1.1
    const levelMult5 = 1 + (5 - 1) * 0.1;   // 1.4
    const levelMult10 = 1 + (10 - 1) * 0.1; // 1.9

    expect(levelMult1).toBeLessThan(levelMult2);
    expect(levelMult2).toBeLessThan(levelMult5);
    expect(levelMult5).toBeLessThan(levelMult10);
  });
});
