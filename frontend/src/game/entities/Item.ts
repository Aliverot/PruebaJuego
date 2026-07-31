export type ItemType = 'health' | 'ammo' | 'weapon' | 'upgrade';

export class Item {
  public x: number;
  public y: number;
  public type: ItemType;
  public value: number;
  public weaponType?: string;
  public active = true;
  public bobTimer = 0;
  public width = 16;
  public height = 16;

  constructor(x: number, y: number, type: ItemType, value: number, weaponType?: string) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.value = value;
    this.weaponType = weaponType;
  }

  public update(dt: number): void {
    this.bobTimer += dt * 2;
  }

  public getBobOffset(): number {
    return Math.sin(this.bobTimer) * 3;
  }

  public getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      width: this.width,
      height: this.height
    };
  }

  public getColor(): string {
    switch (this.type) {
      case 'health': return '#00ff88';
      case 'ammo': return '#ffaa00';
      case 'weapon': return '#00aaff';
      case 'upgrade': return '#aa00ff';
    }
  }

  public getLabel(): string {
    switch (this.type) {
      case 'health': return '+';
      case 'ammo': return 'A';
      case 'weapon': return 'W';
      case 'upgrade': return 'U';
    }
  }
}
