import { describe, test, expect, beforeEach } from 'vitest';
import { MeleeEnemy } from '../game/entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../game/entities/enemies/RangedEnemy';
import { CowardEnemy } from '../game/entities/enemies/CowardEnemy';
import { StateMachine } from '../game/ai/StateMachine';
import { PatrolState, ChaseState, AttackState, FleeState } from '../game/ai/EnemyStates';
import { Pathfinding } from '../game/ai/Pathfinding';
import { CollisionSystem } from '../game/systems/CollisionSystem';
import { TileMap } from '../game/map/TileMap';
import { Player } from '../game/entities/Player';
import { Projectile } from '../game/entities/Projectile';

describe('Sector Omega - Phase 2 Enemy & AI Audit Suite', () => {
  let mockMap: TileMap;
  let player: Player;

  beforeEach(() => {
    // Create simple 10x10 map grid of floor tiles (1 = floor, 0 = wall)
    const grid: number[][] = Array(10).fill(0).map(() => Array(10).fill(1));
    // Add border walls
    for (let i = 0; i < 10; i++) {
      grid[0][i] = 0;
      grid[9][i] = 0;
      grid[i][0] = 0;
      grid[i][9] = 0;
    }
    // Add central obstacle wall at (5,5)
    grid[5][5] = 0;

    mockMap = new TileMap(grid, 10, 10);
    player = new Player(100, 100);
  });

  test('1. Existencia real de tres tipos de enemigos con estadísticas diferenciadas', () => {
    const melee = new MeleeEnemy(50, 50);
    const ranged = new RangedEnemy(50, 50);
    const coward = new CowardEnemy(50, 50);

    // Verify Melee Enemy
    expect(melee.health).toBe(40);
    expect(melee.baseSpeed).toBe(120);
    expect(melee.damageAmount).toBe(15);
    expect(melee.isRanged).toBe(false);

    // Verify Ranged Enemy
    expect(ranged.health).toBe(30);
    expect(ranged.baseSpeed).toBe(80);
    expect(ranged.damageAmount).toBe(10);
    expect(ranged.isRanged).toBe(true);

    // Verify Coward Enemy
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

    // Initially patrol
    sm.update(0.1, context);
    expect(sm.currentStateName).toBe('patrol');

    // Move player inside detection range (dist < 200)
    player.x = 220;
    player.y = 200;
    sm.update(0.1, context);
    expect(sm.currentStateName).toBe('chase');
  });

  test('3. Comportamiento del Estado Patrullar (PatrolState)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const patrol = new PatrolState();
    patrol.enter();

    // Player far away
    player.x = 800;
    player.y = 800;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    const nextState = patrol.update(0.1, context);

    expect(nextState).toBeNull(); // Stays in patrol
    expect(enemy.detectionRange).toBe(200);
  });

  test('4. Comportamiento del Estado Perseguir (ChaseState)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const chase = new ChaseState();
    chase.enter();

    player.x = 250;
    player.y = 200;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };
    chase.update(0.1, context);

    // Enemy velocity directed towards player (positive X)
    expect(enemy.velocityX).toBeGreaterThan(0);
  });

  test('5. Comportamiento del Estado Atacar (AttackState) - Melee y Ranged', () => {
    // Melee attack test
    const melee = new MeleeEnemy(100, 100);
    const attackMelee = new AttackState();
    attackMelee.enter({ enemy: melee, player, tileMap: mockMap, enemies: [melee] });

    player.x = 110; // Close range < 30
    player.y = 100;
    const initialHP = player.health;

    attackMelee.update(0.1, { enemy: melee, player, tileMap: mockMap, enemies: [melee] });
    expect(player.health).toBeLessThan(initialHP);

    // Ranged attack test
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
    coward.health = 15; // 15 / 50 = 30% (< 40% threshold)

    const chase = new ChaseState();
    chase.enter();
    player.x = 220;
    player.y = 200;

    const context = { enemy: coward, player, tileMap: mockMap, enemies: [coward] };
    const nextState = chase.update(0.1, context);

    expect(nextState).toBe('flee');

    // Test FleeState direction
    const flee = new FleeState();
    flee.enter();
    flee.update(0.1, context);

    // Player is at (220, 200), coward is at (200, 200) -> flee velocity should be negative X
    expect(coward.velocityX).toBeLessThan(0);
  });

  test('7. Búsqueda y pérdida del jugador (Search / Lost Player handling)', () => {
    const enemy = new MeleeEnemy(200, 200);
    const chase = new ChaseState();
    chase.enter();

    // Player moves far away > 1.5 * 200 = 300
    player.x = 900;
    player.y = 900;

    const context = { enemy, player, tileMap: mockMap, enemies: [enemy] };

    // Update for 3.1s out of range
    let stateResult: string | null = null;
    for (let i = 0; i < 35; i++) {
      stateResult = chase.update(0.1, context);
      if (stateResult === 'patrol') break;
    }

    expect(stateResult).toBe('patrol');
  });

  test('8. Navegación A* (Pathfinding)', () => {
    // Path from tile (1,1) -> world (48, 48) to tile (3,1) -> world (112, 48)
    const path = Pathfinding.findPath(48, 48, 112, 48, mockMap);

    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual({ x: 112, y: 48 });
  });

  test('9. Movimiento alrededor de obstáculos y deslizado en muros', () => {
    const enemy = new MeleeEnemy(48, 48); // Near left border wall at x=32
    enemy.velocityX = -100; // Moving into wall
    enemy.velocityY = 50;  // Moving down parallel to wall

    enemy.updateEnemy(0.1, player, mockMap, [enemy]);

    // X position stopped by wall, Y position moved down successfully
    expect(enemy.x).toBeGreaterThanOrEqual(48);
    expect(enemy.velocityY).not.toBe(0);
  });

  test('10. Colisiones entre enemigos, paredes, jugador y proyectiles', () => {
    // 1. Proyectil jugador impacta enemigo
    const playerProj = new Projectile(100, 100, 100, 0, 25, 'player');
    const enemy = new MeleeEnemy(100, 100);
    const initialHP = enemy.health;

    const hits = CollisionSystem.checkProjectileHits([playerProj], [enemy]);
    expect(hits.length).toBe(1);
    expect(playerProj.active).toBe(false);

    enemy.takeDamage(playerProj.damage);
    expect(enemy.health).toBe(initialHP - 25);

    // 2. Proyectil enemigo impacta jugador
    const enemyProj = new Projectile(100, 100, -100, 0, 10, 'enemy');
    const pBounds = player.getBounds();
    const eProjBounds = { x: enemyProj.x - 2, y: enemyProj.y - 2, width: 4, height: 4 };

    expect(CollisionSystem.checkCollision(eProjBounds, pBounds)).toBe(true);

    // 3. Colisión de límites con paredes
    const wallBounds = { x: 0, y: 0, width: 32, height: 32 }; // Outer border wall
    expect(CollisionSystem.boundsCollidesWithWalls(wallBounds, mockMap)).toBe(true);
  });
});
