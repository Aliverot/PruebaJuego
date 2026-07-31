import { Entity } from './Entity';
import { Input } from '../core/Input';
import { TileMap } from '../map/TileMap';
import { CollisionSystem } from '../systems/CollisionSystem';
import { Projectile } from './Projectile';

export type WeaponType = 'pistol' | 'shotgun' | 'rifle' | 'smg';

export interface WeaponData {
  type: WeaponType;
  damage: number;
  ammo: number;
  maxAmmo: number;
  reloadTime: number;
  fireRate: number;
  spread: number;
  projectileCount: number;
  projectileSpeed: number;
}

export const WEAPONS: Record<WeaponType, Omit<WeaponData, 'ammo'>> = {
  pistol: { type: 'pistol', maxAmmo: 12, reloadTime: 1.5, fireRate: 0.3, damage: 15, spread: 0, projectileCount: 1, projectileSpeed: 500 },
  shotgun: { type: 'shotgun', maxAmmo: 6, reloadTime: 2.0, fireRate: 0.8, damage: 8, spread: 0.5, projectileCount: 5, projectileSpeed: 450 },
  rifle: { type: 'rifle', maxAmmo: 20, reloadTime: 2.0, fireRate: 0.15, damage: 25, spread: 0.03, projectileCount: 1, projectileSpeed: 600 },
  smg: { type: 'smg', maxAmmo: 30, reloadTime: 1.8, fireRate: 0.08, damage: 10, spread: 0.12, projectileCount: 1, projectileSpeed: 480 },
};

export interface PlayerUpgrades {
  damageMultiplier: number;
  speedMultiplier: number;
  healthBonus: number;
  extraProjectiles: number;
  reloadMultiplier: number;
  regenPerSecond: number;
  critChance: number;
}

export class Player extends Entity {
  public baseSpeed = 150;
  public weapon: WeaponData;
  public upgrades: PlayerUpgrades;
  public invincibilityTimer = 0;
  public fireTimer = 0;
  public reloadTimer = 0;
  public isReloading = false;
  public score = 0;
  public enemiesKilled = 0;
  public aimAngle = 0;
  // Pending projectiles to be added to game
  public pendingProjectiles: Projectile[] = [];

  constructor(x: number, y: number) {
    super(x, y, 20, 20, 100, 100);
    const w = WEAPONS.pistol;
    this.weapon = { ...w, ammo: w.maxAmmo };
    this.upgrades = {
      damageMultiplier: 0,
      speedMultiplier: 0,
      healthBonus: 0,
      extraProjectiles: 0,
      reloadMultiplier: 0,
      regenPerSecond: 0,
      critChance: 0,
    };
  }

  public getEffectiveSpeed(): number {
    return this.baseSpeed * (1 + this.upgrades.speedMultiplier);
  }

  public getEffectiveDamage(): number {
    return this.weapon.damage * (1 + this.upgrades.damageMultiplier);
  }

  public getEffectiveReloadTime(): number {
    return this.weapon.reloadTime * Math.max(0.2, 1 + this.upgrades.reloadMultiplier);
  }

  public getMaxHealth(): number {
    return 100 + this.upgrades.healthBonus;
  }

  public updatePlayer(dt: number, input: Input, tileMap: TileMap, screenToWorld: (x: number, y: number) => {x: number, y: number}): void {
    // Invincibility
    if (this.invincibilityTimer > 0) {
      this.invincibilityTimer -= dt;
    }

    // Movement
    const move = input.getMovementVector();
    const speed = this.getEffectiveSpeed();
    this.velocityX = move.x * speed;
    this.velocityY = move.y * speed;

    // Apply movement with collision
    const newX = this.x + this.velocityX * dt;
    const newY = this.y + this.velocityY * dt;

    // Try X movement
    const testBoundsX = { x: newX - this.width/2, y: this.y - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsX, tileMap)) {
      this.x = newX;
    }

    // Try Y movement
    const testBoundsY = { x: this.x - this.width/2, y: newY - this.height/2, width: this.width, height: this.height };
    if (!CollisionSystem.boundsCollidesWithWalls(testBoundsY, tileMap)) {
      this.y = newY;
    }

    // Aim
    this.aimAngle = input.getAimAngle(this.x, this.y, screenToWorld);

    // Reload
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.weapon.ammo = this.weapon.maxAmmo;
        this.isReloading = false;
      }
    } else if (input.isReloading() && this.weapon.ammo < this.weapon.maxAmmo) {
      this.startReload();
    }

    // Fire timer
    if (this.fireTimer > 0) {
      this.fireTimer -= dt;
    }

    // Shooting
    if (input.isShooting() && !this.isReloading && this.fireTimer <= 0) {
      if (this.weapon.ammo > 0) {
        this.shoot();
      } else {
        this.startReload();
      }
    }

    // Regeneration
    if (this.upgrades.regenPerSecond > 0) {
      this.health = Math.min(this.getMaxHealth(), this.health + this.upgrades.regenPerSecond * dt);
    }

    // Update max health
    this.maxHealth = this.getMaxHealth();
  }

  private startReload(): void {
    if (this.isReloading) return;
    this.isReloading = true;
    this.reloadTimer = this.getEffectiveReloadTime();
  }

  private shoot(): void {
    const totalProjectiles = this.weapon.projectileCount + this.upgrades.extraProjectiles;
    const baseDamage = this.getEffectiveDamage();
    const isCrit = Math.random() < this.upgrades.critChance;
    const damage = isCrit ? baseDamage * 2 : baseDamage;

    for (let i = 0; i < totalProjectiles; i++) {
      let angle = this.aimAngle;
      if (totalProjectiles > 1) {
        const spreadRange = this.weapon.spread || 0.5;
        angle += (i - (totalProjectiles - 1) / 2) * (spreadRange / totalProjectiles);
      }
      // Add small random spread
      angle += (Math.random() - 0.5) * (this.weapon.spread * 0.3);

      const proj = new Projectile(
        this.x, this.y,
        Math.cos(angle) * this.weapon.projectileSpeed,
        Math.sin(angle) * this.weapon.projectileSpeed,
        damage, 'player', isCrit
      );
      this.pendingProjectiles.push(proj);
    }

    this.weapon.ammo--;
    this.fireTimer = this.weapon.fireRate;
  }

  public switchWeapon(type: WeaponType): void {
    const w = WEAPONS[type];
    this.weapon = { ...w, ammo: w.maxAmmo };
    this.isReloading = false;
  }

  public applyDamage(amount: number): boolean {
    if (this.invincibilityTimer > 0) return false;
    this.takeDamage(amount);
    this.invincibilityTimer = 0.5;
    return true;
  }

  public addAmmo(amount: number): void {
    this.weapon.ammo = Math.min(this.weapon.maxAmmo, this.weapon.ammo + amount);
  }
}
