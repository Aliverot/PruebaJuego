export class Entity {
  public x: number;
  public y: number;
  public width: number;
  public height: number;
  public velocityX = 0;
  public velocityY = 0;
  public active = true;
  public health: number;
  public maxHealth: number;

  constructor(x: number, y: number, width: number, height: number, health: number, maxHealth: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.health = health;
    this.maxHealth = maxHealth;
  }

  public update(dt: number): void {
    this.x += this.velocityX * dt;
    this.y += this.velocityY * dt;
  }

  public getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      width: this.width,
      height: this.height
    };
  }

  public distanceTo(other: Entity | { x: number; y: number }): number {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  public angleTo(other: Entity | { x: number; y: number }): number {
    return Math.atan2(other.y - this.y, other.x - this.x);
  }

  public takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.active = false;
    }
  }

  public heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  public destroy(): void {
    this.active = false;
  }
}
