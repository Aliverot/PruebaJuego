import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { Camera } from './Camera';
import { Renderer } from './Renderer';
import { SeededRandom } from './SeededRandom';
import { MapGenerator, TileType } from '../map/MapGenerator';
import type { MapData, Room } from '../map/MapGenerator';
import { TileMap } from '../map/TileMap';
import { Player } from '../entities/Player';
import type { WeaponType } from '../entities/Player';
import { BaseEnemy } from '../entities/enemies/BaseEnemy';
import { MeleeEnemy } from '../entities/enemies/MeleeEnemy';
import { RangedEnemy } from '../entities/enemies/RangedEnemy';
import { CowardEnemy } from '../entities/enemies/CowardEnemy';
import { BossEnemy } from '../entities/enemies/BossEnemy';
import { Projectile } from '../entities/Projectile';
import { Item } from '../entities/Item';
import type { ItemType } from '../entities/Item';
import { ParticleSystem } from '../effects/ParticleSystem';
import { SoundManager } from '../effects/SoundManager';
import { CollisionSystem } from '../systems/CollisionSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import type { UpgradeType } from '../systems/UpgradeSystem';
import { ReplaySystem, ReplayFrame } from '../systems/ReplaySystem';

const TILE_COLORS: Record<number, string> = {
  [TileType.WALL]: '#1a1a2e',
  [TileType.FLOOR]: '#2a2a3e',
  [TileType.DOOR]: '#3a3a5e',
  [TileType.CHEST]: '#4a3a1e',
  [TileType.OBSTACLE]: '#333348',
  [TileType.START]: '#1e3a1e',
  [TileType.BOSS_DOOR]: '#3a1a1a',
};

const WALL_BORDER_COLOR = '#0e0e1e';

export class Game {
  // Core systems
  public loop: GameLoop;
  public input: Input;
  public camera: Camera;
  public renderer: Renderer;
  public tileMap!: TileMap;
  public mapData!: MapData;

  // Entities
  public player!: Player;
  public enemies: BaseEnemy[] = [];
  public projectiles: Projectile[] = [];
  public items: Item[] = [];

  // Effects
  public particleSystem: ParticleSystem;
  public soundManager: SoundManager;
  public replaySystem: ReplaySystem;

  // Game state
  public currentLevel: number;
  public score = 0;
  public enemiesKilled = 0;
  public startTime = Date.now();
  public appliedUpgrades: UpgradeType[] = [];
  public gameState: 'playing' | 'levelComplete' | 'victory' | 'defeat' = 'playing';

  // Replay mode flags
  public isReplayMode = false;

  // Level-specific
  private currentRoom: Room | null = null;
  private roomCleared = new Set<number>();
  private bossSpawned = false;
  private bossDefeated = false;
  private rng: SeededRandom;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Callbacks
  public onLevelComplete?: (upgrades: UpgradeType[]) => void;
  public onPlayerDeath?: () => void;
  public onBossDefeated?: () => void;
  public onReplayFinished?: () => void;

  // Difficulty multipliers
  private difficultyMult: { enemyHealth: number; enemyDamage: number; enemySpeed: number };

  constructor(
    canvas: HTMLCanvasElement,
    public seed: string,
    public difficulty: number,
    level: number = 1
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.currentLevel = level;

    this.input = new Input(canvas);
    this.camera = new Camera(canvas.width, canvas.height);
    this.renderer = new Renderer(canvas);

    // Difficulty settings
    const diffMults = [
      { enemyHealth: 0.7, enemyDamage: 0.7, enemySpeed: 0.8 },   // Easy
      { enemyHealth: 1.0, enemyDamage: 1.0, enemySpeed: 1.0 },   // Normal
      { enemyHealth: 1.5, enemyDamage: 1.5, enemySpeed: 1.2 },   // Hard
    ];
    this.difficultyMult = diffMults[Math.min(difficulty, 2)];

    this.rng = new SeededRandom(seed + ':' + level);
    this.particleSystem = new ParticleSystem();
    this.soundManager = new SoundManager();
    this.soundManager.init();
    this.replaySystem = new ReplaySystem();

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      () => this.render()
    );

    this.generateLevel();
  }

  private generateLevel(): void {
    const mapGen = new MapGenerator(this.seed + ':' + this.currentLevel);
    this.mapData = mapGen.generate(this.currentLevel);
    this.tileMap = new TileMap(this.mapData.grid, this.mapData.width, this.mapData.height);

    // Place player at start
    const startWorld = this.tileMap.tileToWorld(this.mapData.startRoom.centerX, this.mapData.startRoom.centerY);

    if (!this.player) {
      this.player = new Player(startWorld.x, startWorld.y);
    } else {
      this.player.x = startWorld.x;
      this.player.y = startWorld.y;
    }

    // Clear old entities
    this.enemies = [];
    this.projectiles = [];
    this.items = [];
    this.particleSystem.clear();
    this.roomCleared = new Set();
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.currentRoom = null;

    // Place items in chest rooms
    for (const chestRoom of this.mapData.chestRooms) {
      const cx = chestRoom.centerX * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;
      const cy = chestRoom.centerY * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;

      // Drop health or ammo or weapon
      const itemTypes: ItemType[] = ['health', 'ammo', 'weapon'];
      const itemType = this.rng.pick(itemTypes);
      const weaponTypes: WeaponType[] = ['shotgun', 'rifle', 'smg'];

      this.items.push(new Item(
        cx, cy,
        itemType,
        itemType === 'health' ? 25 : itemType === 'ammo' ? 50 : 0,
        itemType === 'weapon' ? this.rng.pick(weaponTypes) : undefined
      ));
    }

    // Spawn enemies based on map data
    for (const spawn of this.mapData.enemySpawns) {
      const wx = spawn.x * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;
      const wy = spawn.y * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;

      let enemy: BaseEnemy;
      switch (spawn.type) {
        case 'melee':
          enemy = new MeleeEnemy(wx, wy);
          break;
        case 'ranged':
          enemy = new RangedEnemy(wx, wy);
          break;
        case 'coward':
          enemy = new CowardEnemy(wx, wy);
          break;
        default:
          enemy = new MeleeEnemy(wx, wy);
      }

      // Apply difficulty scaling
      enemy.health *= this.difficultyMult.enemyHealth;
      enemy.maxHealth *= this.difficultyMult.enemyHealth;
      enemy.damageAmount = Math.round(enemy.damageAmount * this.difficultyMult.enemyDamage);
      enemy.baseSpeed *= this.difficultyMult.enemySpeed;

      // Level scaling
      const levelMult = 1 + (this.currentLevel - 1) * 0.1;
      enemy.health = Math.round(enemy.health * levelMult);
      enemy.maxHealth = Math.round(enemy.maxHealth * levelMult);

      this.enemies.push(enemy);
    }
  }

  public init(): void {
    this.startTime = Date.now();
    if (!this.isReplayMode) {
      this.replaySystem.startRecording();
    }
    this.loop.start();
  }

  public startReplay(frames: ReplayFrame[], upgrades: UpgradeType[] = []): void {
    this.isReplayMode = true;
    this.input.setLockout(true);
    this.replaySystem.loadRecording(frames);
    this.replaySystem.startPlayback();

    // Apply upgrades recorded
    upgrades.forEach(u => this.applyUpgrade(u));
  }

  public update(dt: number): void {
    if (this.gameState !== 'playing') return;

    // Cap dt to prevent physics issues
    dt = Math.min(dt, 0.05);

    if (this.isReplayMode) {
      // Replay mode input handling
      if (this.replaySystem.isPlaybackPausedState()) return;

      const playbackSnapshot = this.replaySystem.getPlaybackInput(this.loop.frameCount);
      if (playbackSnapshot) {
        this.input.applySnapshot(playbackSnapshot);
      }

      if (this.replaySystem.isPlaybackComplete(this.loop.frameCount)) {
        this.onReplayFinished?.();
      }
    } else {
      // Normal game mode input recording
      this.replaySystem.recordFrame(this.loop.frameCount, this.input.getSnapshot());
    }

    // Update player
    this.player.updatePlayer(dt, this.input, this.tileMap, (x, y) => this.camera.screenToWorld(x, y));

    // Collect pending player projectiles
    while (this.player.pendingProjectiles.length > 0) {
      const proj = this.player.pendingProjectiles.pop()!;
      this.projectiles.push(proj);
      this.soundManager.play('shoot');
    }

    // Update camera
    this.camera.follow(
      this.player, dt,
      this.tileMap.width * TileMap.TILE_SIZE,
      this.tileMap.height * TileMap.TILE_SIZE
    );

    // Determine which room player is in
    this.updateCurrentRoom();

    // Update enemies (only those in current room or adjacent)
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      enemy.updateEnemy(dt, this.player, this.tileMap, this.enemies);

      // Collect enemy projectiles
      while (enemy.pendingProjectiles.length > 0) {
        this.projectiles.push(enemy.pendingProjectiles.pop()!);
      }
    }

    // Update projectiles
    for (const proj of this.projectiles) {
      proj.updateProjectile(dt, this.tileMap);
    }

    // Check player projectile hits on enemies
    const playerProjectiles = this.projectiles.filter(p => p.active && p.owner === 'player');
    const activeEnemies = this.enemies.filter(e => e.active);
    const playerHits = CollisionSystem.checkProjectileHits(playerProjectiles, activeEnemies);
    for (const hit of playerHits) {
      const enemy = hit.entity as BaseEnemy;
      const proj = hit.projectile;
      enemy.takeDamage(proj.damage);
      this.particleSystem.hit(proj.x, proj.y, proj.isCrit ? '#ffff00' : '#ff8800');
      this.soundManager.play('hit');

      if (!enemy.active) {
        // Enemy died
        this.score += enemy.scoreValue;
        this.enemiesKilled++;
        this.particleSystem.explosion(enemy.x, enemy.y, enemy.color, 15);
        this.soundManager.play('enemyDeath');

        // Drop items
        this.dropLoot(enemy.x, enemy.y);
      }
    }

    // Check enemy projectile hits on player
    const enemyProjectiles = this.projectiles.filter(p => p.active && p.owner === 'enemy');
    for (const proj of enemyProjectiles) {
      if (!proj.active) continue;
      const pBounds = { x: proj.x - 2, y: proj.y - 2, width: 4, height: 4 };
      if (CollisionSystem.checkCollision(pBounds, this.player.getBounds())) {
        if (this.player.applyDamage(proj.damage)) {
          this.particleSystem.hit(proj.x, proj.y, '#ff0000');
          this.soundManager.play('playerHurt');
        }
        proj.active = false;
      }
    }

    // Check player-enemy collision (melee damage)
    for (const enemy of activeEnemies) {
      if (!enemy.active) continue;
      if (!enemy.isRanged && CollisionSystem.checkCollision(this.player.getBounds(), enemy.getBounds())) {
        // Push player away
        const angle = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
        this.player.x += Math.cos(angle) * 2;
        this.player.y += Math.sin(angle) * 2;
      }
    }

    // Check item pickup
    const pickedItems = CollisionSystem.checkPlayerItemPickup(this.player, this.items);
    for (const item of pickedItems) {
      this.handleItemPickup(item);
    }

    // Update items
    for (const item of this.items) {
      item.update(dt);
    }

    // Cleanup
    this.projectiles = this.projectiles.filter(p => p.active);
    this.items = this.items.filter(i => i.active);
    this.enemies = this.enemies.filter(e => e.active);

    // Update particles
    this.particleSystem.update(dt);

    // Check player death
    if (this.player.health <= 0) {
      this.gameState = 'defeat';
      this.soundManager.play('gameOver');
      this.onPlayerDeath?.();
      return;
    }

    // Check boss spawn - when player enters boss room on level 10
    if (this.currentLevel >= 10 && !this.bossSpawned && this.currentRoom) {
      const bossRoom = this.mapData.bossRoom;
      if (this.currentRoom === bossRoom) {
        this.spawnBoss();
        this.bossSpawned = true;
      }
    }

    // Check level completion
    this.checkLevelCompletion();
  }

  private updateCurrentRoom(): void {
    const playerTile = this.tileMap.worldToTile(this.player.x, this.player.y);
    for (const room of this.mapData.rooms) {
      if (playerTile.x >= room.x && playerTile.x < room.x + room.w &&
          playerTile.y >= room.y && playerTile.y < room.y + room.h) {
        this.currentRoom = room;
        return;
      }
    }
  }

  private spawnBoss(): void {
    const bossRoom = this.mapData.bossRoom;
    const bx = bossRoom.centerX * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;
    const by = bossRoom.centerY * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;
    const boss = new BossEnemy(bx, by, this.currentLevel);
    boss.health *= this.difficultyMult.enemyHealth;
    boss.maxHealth *= this.difficultyMult.enemyHealth;
    this.enemies.push(boss);
    this.soundManager.play('bossPhase');
  }

  private checkLevelCompletion(): void {
    const allEnemiesDead = this.enemies.every(e => !e.active);

    if (this.currentLevel >= 10) {
      if (this.bossSpawned && allEnemiesDead && !this.bossDefeated) {
        this.bossDefeated = true;
        this.gameState = 'victory';
        this.soundManager.play('levelComplete');
        this.onBossDefeated?.();
      }
    } else {
      if (allEnemiesDead && this.enemies.length > 0) {
        this.gameState = 'levelComplete';
        this.soundManager.play('levelComplete');

        if (!this.isReplayMode) {
          const upgradeRng = new SeededRandom(this.seed + ':upgrade:' + this.currentLevel);
          const upgrades = UpgradeSystem.getRandomUpgrades(upgradeRng, 3, this.appliedUpgrades);
          this.onLevelComplete?.(upgrades);
        }
      }
    }
  }

  private handleItemPickup(item: Item): void {
    this.soundManager.play('pickup');
    this.particleSystem.pickup(item.x, item.y);

    switch (item.type) {
      case 'health':
        this.player.heal(item.value);
        break;
      case 'ammo':
        this.player.addAmmo(Math.floor(this.player.weapon.maxAmmo * item.value / 100));
        break;
      case 'weapon':
        if (item.weaponType) {
          this.player.switchWeapon(item.weaponType as WeaponType);
        }
        break;
    }

    this.score += 50;
  }

  private dropLoot(x: number, y: number): void {
    const roll = this.rng.next();
    if (roll < 0.15) {
      this.items.push(new Item(x, y, 'health', 25));
    } else if (roll < 0.25) {
      this.items.push(new Item(x, y, 'ammo', 50));
    }
  }

  public applyUpgrade(type: UpgradeType): void {
    this.player.upgrades = UpgradeSystem.applyUpgrade(this.player.upgrades, type);
    this.appliedUpgrades.push(type);

    if (type === 'health_up') {
      this.player.maxHealth = this.player.getMaxHealth();
      this.player.heal(30);
    }
  }

  public advanceLevel(): void {
    this.currentLevel++;
    this.gameState = 'playing';
    this.rng = new SeededRandom(this.seed + ':' + this.currentLevel);
    this.generateLevel();
  }

  public render(): void {
    const ctx = this.ctx;
    const cam = this.camera;
    const ts = TileMap.TILE_SIZE;

    // Clear
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Calculate visible tile range
    const startTileX = Math.max(0, Math.floor((cam.x - cam.width / 2) / ts) - 1);
    const startTileY = Math.max(0, Math.floor((cam.y - cam.height / 2) / ts) - 1);
    const endTileX = Math.min(this.tileMap.width, Math.ceil((cam.x + cam.width / 2) / ts) + 1);
    const endTileY = Math.min(this.tileMap.height, Math.ceil((cam.y + cam.height / 2) / ts) + 1);

    // Render tiles
    for (let ty = startTileY; ty < endTileY; ty++) {
      for (let tx = startTileX; tx < endTileX; tx++) {
        const tile = this.tileMap.getTile(tx, ty);
        if (tile === TileType.WALL) continue;

        const screen = cam.worldToScreen(tx * ts, ty * ts);

        ctx.fillStyle = TILE_COLORS[tile] || TILE_COLORS[TileType.FLOOR];
        ctx.fillRect(screen.x, screen.y, ts, ts);

        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.strokeRect(screen.x, screen.y, ts, ts);
      }
    }

    // Render walls with depth effect
    for (let ty = startTileY; ty < endTileY; ty++) {
      for (let tx = startTileX; tx < endTileX; tx++) {
        const tile = this.tileMap.getTile(tx, ty);
        if (tile !== TileType.WALL) continue;

        const hasFloorNeighbor = !this.tileMap.isWall(tx-1, ty) || !this.tileMap.isWall(tx+1, ty) ||
                                  !this.tileMap.isWall(tx, ty-1) || !this.tileMap.isWall(tx, ty+1);
        if (!hasFloorNeighbor) continue;

        const screen = cam.worldToScreen(tx * ts, ty * ts);
        ctx.fillStyle = TILE_COLORS[TileType.WALL];
        ctx.fillRect(screen.x, screen.y, ts, ts);

        ctx.strokeStyle = WALL_BORDER_COLOR;
        ctx.lineWidth = 1;
        ctx.strokeRect(screen.x, screen.y, ts, ts);

        if (!this.tileMap.isWall(tx, ty - 1)) {
          ctx.fillStyle = 'rgba(100,100,160,0.2)';
          ctx.fillRect(screen.x, screen.y, ts, 3);
        }
      }
    }

    // Render obstacles
    for (let ty = startTileY; ty < endTileY; ty++) {
      for (let tx = startTileX; tx < endTileX; tx++) {
        if (this.tileMap.getTile(tx, ty) === TileType.OBSTACLE) {
          const screen = cam.worldToScreen(tx * ts + ts * 0.15, ty * ts + ts * 0.15);
          ctx.fillStyle = '#333355';
          ctx.fillRect(screen.x, screen.y, ts * 0.7, ts * 0.7);
          ctx.strokeStyle = '#444466';
          ctx.strokeRect(screen.x, screen.y, ts * 0.7, ts * 0.7);
        }
      }
    }

    // Render items
    for (const item of this.items) {
      if (!item.active) continue;
      const screen = cam.worldToScreen(item.x - item.width/2, item.y - item.height/2 + item.getBobOffset());
      ctx.fillStyle = item.getColor();
      ctx.globalAlpha = 0.9;
      ctx.fillRect(screen.x, screen.y, item.width, item.height);

      ctx.globalAlpha = 0.15;
      ctx.fillStyle = item.getColor();
      ctx.beginPath();
      ctx.arc(screen.x + item.width/2, screen.y + item.height/2, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff';
      ctx.font = '10px "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(item.getLabel(), screen.x + item.width/2, screen.y + item.height/2 + 4);
    }

    // Render enemies
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      const screen = cam.worldToScreen(enemy.x - enemy.width/2, enemy.y - enemy.height/2);

      ctx.fillStyle = enemy.color;
      ctx.fillRect(screen.x, screen.y, enemy.width, enemy.height);

      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(screen.x, screen.y, enemy.width, enemy.height);

      if (enemy.health < enemy.maxHealth) {
        const barWidth = enemy.width;
        const barHeight = 3;
        const barY = screen.y - 6;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(screen.x, barY, barWidth, barHeight);
        const healthPercent = enemy.health / enemy.maxHealth;
        ctx.fillStyle = healthPercent > 0.5 ? '#00ff88' : healthPercent > 0.25 ? '#ffaa00' : '#ff3333';
        ctx.fillRect(screen.x, barY, barWidth * healthPercent, barHeight);
      }

      if (enemy instanceof BossEnemy) {
        ctx.strokeStyle = enemy.phase === 1 ? '#ff0000' : enemy.phase === 2 ? '#ff6600' : '#ff00ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(screen.x - 2, screen.y - 2, enemy.width + 4, enemy.height + 4);
      }
    }

    // Render projectiles
    for (const proj of this.projectiles) {
      if (!proj.active) continue;

      ctx.globalAlpha = 0.3;
      for (let i = 0; i < proj.trail.length; i++) {
        const t = proj.trail[i];
        const screen = cam.worldToScreen(t.x - 1, t.y - 1);
        ctx.fillStyle = proj.owner === 'player' ? '#00ffff' : '#ff4444';
        const size = (i / proj.trail.length) * 3;
        ctx.fillRect(screen.x, screen.y, size, size);
      }
      ctx.globalAlpha = 1;

      const pScreen = cam.worldToScreen(proj.x - 2, proj.y - 2);
      ctx.fillStyle = proj.owner === 'player' ? (proj.isCrit ? '#ffff00' : '#00ffff') : '#ff4444';
      ctx.fillRect(pScreen.x, pScreen.y, 4, 4);

      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(pScreen.x + 2, pScreen.y + 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = proj.owner === 'player' ? '#00ffff' : '#ff4444';
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Render player
    const playerScreen = cam.worldToScreen(this.player.x - this.player.width/2, this.player.y - this.player.height/2);

    if (this.player.invincibilityTimer > 0 && Math.floor(this.player.invincibilityTimer * 10) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    ctx.fillStyle = '#00ff88';
    ctx.fillRect(playerScreen.x, playerScreen.y, this.player.width, this.player.height);

    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const aimLen = 25;
    const pcx = playerScreen.x + this.player.width / 2;
    const pcy = playerScreen.y + this.player.height / 2;
    ctx.moveTo(pcx, pcy);
    ctx.lineTo(
      pcx + Math.cos(this.player.aimAngle) * aimLen,
      pcy + Math.sin(this.player.aimAngle) * aimLen
    );
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Render particles
    for (const p of this.particleSystem.getParticles()) {
      const screen = cam.worldToScreen(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(screen.x, screen.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Render minimap
    this.renderMinimap();
  }

  private renderMinimap(): void {
    const ctx = this.ctx;
    const mapScale = 2;
    const mapWidth = Math.min(this.tileMap.width * mapScale, 160);
    const mapHeight = Math.min(this.tileMap.height * mapScale, 160);
    const mapX = this.canvas.width - mapWidth - 16;
    const mapY = 16;

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(mapX - 2, mapY - 2, mapWidth + 4, mapHeight + 4);
    ctx.strokeStyle = 'rgba(0,240,255,0.3)';
    ctx.strokeRect(mapX - 2, mapY - 2, mapWidth + 4, mapHeight + 4);

    const tileScaleX = mapWidth / this.tileMap.width;
    const tileScaleY = mapHeight / this.tileMap.height;

    for (let ty = 0; ty < this.tileMap.height; ty++) {
      for (let tx = 0; tx < this.tileMap.width; tx++) {
        const tile = this.tileMap.getTile(tx, ty);
        if (tile === TileType.WALL) continue;

        ctx.fillStyle = tile === TileType.START ? '#00ff44'
          : tile === TileType.BOSS_DOOR ? '#ff0044'
          : tile === TileType.CHEST ? '#ffcc00'
          : 'rgba(100,100,140,0.5)';
        ctx.fillRect(
          mapX + tx * tileScaleX,
          mapY + ty * tileScaleY,
          Math.max(1, tileScaleX),
          Math.max(1, tileScaleY)
        );
      }
    }

    const px = mapX + (this.player.x / TileMap.TILE_SIZE) * tileScaleX;
    const py = mapY + (this.player.y / TileMap.TILE_SIZE) * tileScaleY;
    ctx.fillStyle = '#00ff88';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();

    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      const ex = mapX + (enemy.x / TileMap.TILE_SIZE) * tileScaleX;
      const ey = mapY + (enemy.y / TileMap.TILE_SIZE) * tileScaleY;
      ctx.fillStyle = enemy instanceof BossEnemy ? '#ff0066' : '#ff4444';
      ctx.beginPath();
      ctx.arc(ex, ey, enemy instanceof BossEnemy ? 3 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public __testSpawnEnemies(count: number): void {
    if (import.meta.env.VITE_ENABLE_TEST_HOOKS !== 'true') return;
    this.enemies = []; // Limpiar escenario anterior
    let spawned = 0;

    // Buscar posiciones válidas y deterministas en el suelo
    for (let y = 1; y < this.tileMap.height - 1 && spawned < count; y++) {
      for (let x = 1; x < this.tileMap.width - 1 && spawned < count; x++) {
        if (this.tileMap.getTile(x, y) === TileType.FLOOR) {
          const wx = x * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;
          const wy = y * TileMap.TILE_SIZE + TileMap.TILE_SIZE / 2;

          // No colocar exactamente encima del jugador
          if (Math.abs(wx - this.player.x) > 100 || Math.abs(wy - this.player.y) > 100) {
            this.enemies.push(new MeleeEnemy(wx, wy));
            spawned++;
          }
        }
      }
    }
  }

  public destroy(): void {
    this.replaySystem.stopPlayback();
    this.replaySystem.stopRecording();
    this.loop.stop();
    this.soundManager.destroy();
    this.input.destroy();
  }
}
