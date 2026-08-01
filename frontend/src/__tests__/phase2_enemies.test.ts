import { describe, test, expect, beforeEach } from 'vitest';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../game/entities/enemies/RangedEnemy';
import { CowardEnemy } from '../game/entities/enemies/CowardEnemy';
import { StateMachine } from '../game/ai/StateMachine';
import { PatrolState, ChaseState, AttackState, FleeState, SearchState } from '../game/ai/EnemyStates';
import { Pathfinding } from '../game/ai/Pathfinding';
import { CollisionSystem } from '../game/systems/CollisionSystem';
import { EnemySeparation } from '../game/systems/EnemySeparation';
import { TileMap } from '../game/map/TileMap';
import { Player } from '../game/entities/Player';
import { Projectile } from '../game/entities/Projectile';

describe('Sector Omega - Phase 2 Enemy & AI Audit Suite', () => {
  let mockMap: TileMap;
  let player: Player;

  beforeEach(() => {
    // 10x10 map grid: 0=wall, 1=floor
    const grid: number[][] = Array(10).fill(0).map(() => Array(10).fill(1));
    // Border walls
    for (let i = 0; i < 10; i++) {
      grid[0][i] = 0;
      grid[9][i] = 0;
      grid[i][0] = 0;
      grid[i][9] = 0;
    }
    // Central obstacle
    grid[5][5] = 0;

    mockMap = new TileMap(grid, 10, 10);
    player = new Player(100, 100);
  });

  // ──────────────────────────────────────────────────────────────────
  // Original tests 1-6 (unchanged)
  // ──────────────────────────────────────────────────────────────────

  test('1. Existencia real de tres tipos de enemigos con estadísticas diferenciadas', () => {
    const melee = new MeleeEnemy(50, 50);
    const ranged = new RangedEnemy(50, 50);
    const coward = new CowardEnemy(50, 50);

    expect(melee.health).toBe(40);
    expect(melee.baseSpeed).toBe(120);
    expect(melee.damageAmount).toBe(15);
    expect(melee.isRanged).toBe(false);

    expect(ranged.health).toBe(30);
    expect(ranged.baseSpeed).toBe(80);
    expect(ranged.damageAmount).toBe(10);
    expect(ranged.isRanged).toBe(true);

    expect(coward.health).toBe(50);
    expect(coward.fleeHealthThreshold).toBe(0.4);
    expect(coward.fleeSpeed).toBe(140);
    expect(coward.isRanged).toBe(true);
  });

  test('2. Funcionamiento de la Máquina de Estados (StateMachine)', () => {
    const sm = new StateMachine();
    sm.addState(new PatrolState());
    sm.addState(new ChaseState());

    const enemy = new MeleeEnemy(200, 200);
    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };

    sm.update(0.1, context);
    expect(sm.currentStateName).toBe('patrol');

    // Move player inside detection range
    player.x = 220;
    player.y = 200;
    sm.update(0.1, context);
    expect(sm.currentStateName).toBe('chase');
  });

  test('3. Comportamiento del Estado Patrullar (PatrolState)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const patrol = new PatrolState();
    const context0 = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    patrol.enter(context0);

    player.x = 800;
    player.y = 800;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    const nextState = patrol.update(0.1, context);

    expect(nextState).toBeNull();
    expect(enemy.detectionRange).toBe(200);
  });

  test('4. Comportamiento del Estado Perseguir (ChaseState)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const chase = new ChaseState();
    chase.enter({ enemy, player, tileMap: mockMap, enemies: [enemy] });

    player.x = 250;
    player.y = 200;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    chase.update(0.1, context);

    expect(enemy.velocityX).toBeGreaterThan(0);
  });

  test('5. Comportamiento del Estado Atacar (AttackState) - Melee y Ranged', () => {
    const melee = new MeleeEnemy(100, 100);
    const attackMelee = new AttackState();
    attackMelee.enter({ enemy: melee, player, tileMap: mockMap, enemies: [melee] });

    player.x = 110;
    player.y = 100;
    const initialHP = player.health;

    attackMelee.update(0.1, { enemy: melee, player, tileMap: mockMap, enemies: [melee] });
    expect(player.health).toBeLessThan(initialHP);

    const ranged = new RangedEnemy(200, 200);
    const attackRanged = new AttackState();
    attackRanged.enter({ enemy: ranged, player, tileMap: mockMap, enemies: [ranged] });

    player.x = 300;
    player.y = 200;

    attackRanged.update(0.1, { enemy: ranged, player, tileMap: mockMap, enemies: [ranged] });
    expect(ranged.pendingProjectiles.length).toBeGreaterThan(0);
    expect(ranged.pendingProjectiles[0].owner).toBe('enemy');
  });

  test('6. Comportamiento del Estado Huir con poca salud (FleeState)', () => {
    const coward = new CowardEnemy(200, 200);
    coward.health = 15; // 30% < 40% threshold

    const chase = new ChaseState();
    chase.enter({ enemy: coward, player, tileMap: mockMap, enemies: [coward] });
    player.x = 220;
    player.y = 200;

    const context = { enemy: coward, player, tileMap: mockMap, enemies: [coward] };
    const nextState = chase.update(0.1, context);

    expect(nextState).toBe('flee');

    const flee = new FleeState();
    flee.enter({ enemy: coward, player, tileMap: mockMap, enemies: [coward] });
    flee.update(0.1, context);

    expect(coward.velocityX).toBeLessThan(0);
  });

  // ──────────────────────────────────────────────────────────────────
  // Test 7 – SearchState
  // ──────────────────────────────────────────────────────────────────

  test('7a. SearchState existe como clase independiente e instancia correctamente', () => {
    const state = new SearchState();
    expect(state).toBeInstanceOf(SearchState);
    expect(state.name).toBe('search');
  });

  test('7b. ChaseState transiciona a "search" al perder al jugador (no directamente a patrol)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const chase = new ChaseState();
    chase.enter({ enemy, player, tileMap: mockMap, enemies: [enemy] });

    // Player moves far beyond detectionRange * 1.5 = 300
    player.x = 900;
    player.y = 900;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    const nextState = chase.update(0.1, context);

    // Must transition to 'search', NOT 'patrol'
    expect(nextState).toBe('search');
  });

  test('7c. SearchState captura la posición del jugador en enter() y navega hacia ella sin re-consultar player', () => {
    const enemy = new MeleeEnemy(144, 144); // tile (4,4)
    player.x = 240; // tile (7,7) ish
    player.y = 240;

    const search = new SearchState();
    search.enter({ enemy, player, tileMap: mockMap, enemies: [enemy] });

    // Capture position immediately after enter
    const capturedX = search.lastKnownX;
    const capturedY = search.lastKnownY;

    expect(capturedX).toBe(240);
    expect(capturedY).toBe(240);

    // Move player away – search must NOT update its internal target
    player.x = 10000;
    player.y = 10000;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    // Update several frames
    for (let i = 0; i < 10; i++) {
      search.update(0.1, context);
    }

    // lastKnownX/Y must remain unchanged
    expect(search.lastKnownX).toBe(capturedX);
    expect(search.lastKnownY).toBe(capturedY);
  });

  test('7d. SearchState transiciona a "chase" si el jugador vuelve a estar en rango', () => {
    const enemy = new MeleeEnemy(144, 144);
    // Player far away – enemy enters search
    player.x = 9999;
    player.y = 9999;

    const search = new SearchState();
    search.enter({ enemy, player, tileMap: mockMap, enemies: [enemy] });

    // Bring player back into detection range
    player.x = 150;
    player.y = 144;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    const result = search.update(0.1, context);

    expect(result).toBe('chase');
  });

  test('7e. SearchState transiciona a "patrol" si agota el tiempo sin encontrar al jugador', () => {
    const enemy = new MeleeEnemy(144, 144);
    // Player stays very far
    player.x = 9999;
    player.y = 9999;

    const search = new SearchState();
    search.enter({ enemy, player, tileMap: mockMap, enemies: [enemy] });

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };

    // Simulate > 5 seconds (searchDuration)
    let result: string | null = null;
    for (let i = 0; i < 60; i++) { // 60 × 0.1s = 6s
      result = search.update(0.1, context);
      if (result === 'patrol') break;
    }

    expect(result).toBe('patrol');
  });

  test('7f. BaseEnemy registra SearchState y la FSM completa la cadena patrol->chase->search->patrol', () => {
    const enemy = new MeleeEnemy(200, 200);
    // Ensure 'search' state is registered
    expect(enemy.stateMachine['states'].has('search')).toBe(true);

    // Place player in detection range
    player.x = 250;
    player.y = 200;
    const ctx = { enemy, player, tileMap: mockMap, enemies: [enemy] };

    // First update enters 'patrol' state (null→patrol), returns without running update
    enemy.stateMachine.update(0.1, ctx);
    expect(enemy.stateMachine.currentStateName).toBe('patrol');

    // Second update runs patrol.update() → detects player → transitions to chase
    enemy.stateMachine.update(0.1, ctx);
    expect(enemy.stateMachine.currentStateName).toBe('chase');

    // Move player far away → chase transitions to search
    player.x = 9999;
    player.y = 9999;
    enemy.stateMachine.update(0.1, ctx);
    expect(enemy.stateMachine.currentStateName).toBe('search');

    // Simulate until search gives up (>5 s)
    for (let i = 0; i < 60; i++) {
      enemy.stateMachine.update(0.1, ctx);
      if (enemy.stateMachine.currentStateName === 'patrol') break;
    }
    expect(enemy.stateMachine.currentStateName).toBe('patrol');
  });

  // ──────────────────────────────────────────────────────────────────
  // Test 8 – A* Pathfinding (unchanged)
  // ──────────────────────────────────────────────────────────────────

  test('8. Navegación A* (Pathfinding)', () => {
    const path = Pathfinding.findPath(48, 48, 112, 48, mockMap);
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual({ x: 112, y: 48 });
  });

  // ──────────────────────────────────────────────────────────────────
  // Test 9 – Wall sliding (unchanged)
  // ──────────────────────────────────────────────────────────────────

  test('9. Movimiento alrededor de obstáculos y deslizado en muros', () => {
    const enemy = new MeleeEnemy(48, 48);
    enemy.velocityX = -100;
    enemy.velocityY = 50;

    enemy.updateEnemy(0.1, player, mockMap, [enemy]);

    expect(enemy.x).toBeGreaterThanOrEqual(48);
    expect(enemy.velocityY).not.toBe(0);
  });

  // ──────────────────────────────────────────────────────────────────
  // Test 10 – Collision (unchanged)
  // ──────────────────────────────────────────────────────────────────

  test('10. Colisiones entre enemigos, paredes, jugador y proyectiles', () => {
    const playerProj = new Projectile(100, 100, 100, 0, 25, 'player');
    const enemy = new MeleeEnemy(100, 100);
    const initialHP = enemy.health;

    const hits = CollisionSystem.checkProjectileHits([playerProj], [enemy]);
    expect(hits.length).toBe(1);
    expect(playerProj.active).toBe(false);

    enemy.takeDamage(playerProj.damage);
    expect(enemy.health).toBe(initialHP - 25);

    const enemyProj = new Projectile(100, 100, -100, 0, 10, 'enemy');
    const pBounds = player.getBounds();
    const eProjBounds = { x: enemyProj.x - 2, y: enemyProj.y - 2, width: 4, height: 4 };
    expect(CollisionSystem.checkCollision(eProjBounds, pBounds)).toBe(true);

    const wallBounds = { x: 0, y: 0, width: 32, height: 32 };
    expect(CollisionSystem.boundsCollidesWithWalls(wallBounds, mockMap)).toBe(true);
  });

  // ──────────────────────────────────────────────────────────────────
  // Tests 11-14 – Enemy Separation (NEW)
  // ──────────────────────────────────────────────────────────────────

  test('11. Dos enemigos en la misma posición se separan de forma segura (sin NaN/Infinity)', () => {
    // Use tile (3,3) world center = (112, 112) – a valid floor tile
    const e1 = new MeleeEnemy(112, 112);
    const e2 = new MeleeEnemy(112, 112); // exact same position
    e1.active = true;
    e2.active = true;

    // Must not throw or produce NaN
    expect(() => {
      for (let f = 0; f < 10; f++) {
        EnemySeparation.applyAndResolve([e1, e2], mockMap, 0.016);
      }
    }).not.toThrow();

    expect(isNaN(e1.x)).toBe(false);
    expect(isNaN(e1.y)).toBe(false);
    expect(isNaN(e2.x)).toBe(false);
    expect(isNaN(e2.y)).toBe(false);
    expect(isFinite(e1.x)).toBe(true);
    expect(isFinite(e1.y)).toBe(true);

    // They should have moved apart
    const dist = Math.hypot(e1.x - e2.x, e1.y - e2.y);
    expect(dist).toBeGreaterThan(0);
  });

  test('12. Un grupo de 20 enemigos mantiene una distancia mínima razonable tras separación', () => {
    // Place 20 enemies at the center of tile (3,3) = world (112, 112) – valid floor
    const enemies: MeleeEnemy[] = [];
    for (let i = 0; i < 20; i++) {
      const e = new MeleeEnemy(112, 112);
      e.active = true;
      enemies.push(e);
    }

    // Run separation for 120 frames (~2 seconds at 60fps)
    for (let frame = 0; frame < 120; frame++) {
      EnemySeparation.applyAndResolve(enemies, mockMap, 0.016);
    }

    // After separation, at least some enemies should have moved apart
    let overlapCount = 0;
    for (let i = 0; i < enemies.length; i++) {
      for (let j = i + 1; j < enemies.length; j++) {
        const d = Math.hypot(enemies[i].x - enemies[j].x, enemies[i].y - enemies[j].y);
        if (d < 1) overlapCount++;

        // No NaN / Infinity anywhere
        expect(isNaN(enemies[i].x)).toBe(false);
        expect(isFinite(enemies[i].x)).toBe(true);
      }
    }

    // Most enemies should have separated (at most 10% remaining overlaps in 190 pairs)
    expect(overlapCount).toBeLessThan(20);
  });

  test('13. Ningún enemigo termina dentro de una pared después de separarse', () => {
    // Place enemies at tile (1,3) world ~(48,112) – left neighbour is wall tile (0,3)
    const enemies: MeleeEnemy[] = [];
    for (let i = 0; i < 5; i++) {
      const e = new MeleeEnemy(50, 112); // very close to left wall
      e.active = true;
      enemies.push(e);
    }

    for (let frame = 0; frame < 30; frame++) {
      EnemySeparation.applyAndResolve(enemies, mockMap, 0.016);
    }

    for (const e of enemies) {
      const tx = Math.floor(e.x / 32);
      const ty = Math.floor(e.y / 32);
      expect(mockMap.isWall(tx, ty)).toBe(false);
    }
  });

  test('14. La persecución y los ataques continúan funcionando con separación activa', () => {
    const enemy = new MeleeEnemy(200, 200);
    player.x = 250;
    player.y = 200;

    const initialDist = Math.hypot(enemy.x - player.x, enemy.y - player.y);

    // Run several update cycles with separation enabled (more than 1 enemy)
    const dummy = new MeleeEnemy(220, 220);
    const enemies = [enemy, dummy];

    for (let i = 0; i < 10; i++) {
      enemy.updateEnemy(0.05, player, mockMap, enemies);
    }

    const finalDist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    expect(finalDist).toBeLessThan(initialDist);
  });
});
