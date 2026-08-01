import { Entity } from '../Entity';
import { StateMachine } from '../../ai/StateMachine';
import { PatrolState, ChaseState, AttackState, FleeState, SearchState } from '../../ai/EnemyStates';
import { TileMap } from '../../map/TileMap';
import { Player } from '../Player';
import { Projectile } from '../Projectile';
import { CollisionSystem } from '../../systems/CollisionSystem';
import { EnemySeparation } from '../../systems/EnemySeparation';

export class BaseEnemy extends Entity {
  public stateMachine: StateMachine;
  public currentPath: { x: number; y: number }[] = [];
  public pathUpdateTimer = 0;
  public detectionRange = 200;
  public attackRange = 30;
  public fleeHealthThreshold = 0;
  public scoreValue = 100;
  public baseSpeed = 100;
  public damageAmount = 10;
  public attackCooldown = 1;
  public isRanged = false;
  public preferredDistance = 0;
  public fleeSpeed = 140;
  public color = '#ff0000';
  public pendingProjectiles: Projectile[] = [];

  constructor(x: number, y: number, width: number, height: number, health: number, maxHealth: number) {
    super(x, y, width, height, health, maxHealth);
    this.stateMachine = new StateMachine();
    this.stateMachine.addState(new PatrolState());
    this.stateMachine.addState(new ChaseState());
    this.stateMachine.addState(new AttackState());
    this.stateMachine.addState(new FleeState());
    this.stateMachine.addState(new SearchState());
  }

  public updateEnemy(dt: number, player: Player, tileMap: TileMap, enemies: BaseEnemy[]): void {
    // Apply steering separation before state-machine movement so the two
    // forces don't fight each other in the same frame.
    EnemySeparation.applyAndResolve(enemies, tileMap, dt);

    this.stateMachine.update(dt, { enemy: this, player, tileMap, enemies });
    
    // Apply velocity with wall collision (axis-separated)
    const newX = this.x + this.velocityX * dt;
    const newY = this.y + this.velocityY * dt;
    
    const testBoundsX = { x: newX - this.width/2, y: this.y - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsX, tileMap)) {
      this.x = newX;
    } else {
      this.velocityX = 0;
    }
    
    const testBoundsY = { x: this.x - this.width/2, y: newY - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsY, tileMap)) {
      this.y = newY;
    } else {
      this.velocityY = 0;
    }
  }
}
