export class Camera {
  public x = 0; // Center X
  public y = 0; // Center Y
  public width: number;
  public height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  public follow(target: { x: number; y: number }, dt: number, mapWidth: number, mapHeight: number): void {
    // Lerp to target position (center camera on target)
    this.x += (target.x - this.x) * 5 * dt;
    this.y += (target.y - this.y) * 5 * dt;

    // Clamp so camera doesn't show outside map
    this.x = Math.max(this.width / 2, Math.min(this.x, mapWidth - this.width / 2));
    this.y = Math.max(this.height / 2, Math.min(this.y, mapHeight - this.height / 2));
  }

  public worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    return {
      x: worldX - this.x + this.width / 2,
      y: worldY - this.y + this.height / 2,
    };
  }

  public screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    return {
      x: screenX + this.x - this.width / 2,
      y: screenY + this.y - this.height / 2,
    };
  }

  public isVisible(x: number, y: number, w: number, h: number): boolean {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    return x + w >= this.x - halfW && x <= this.x + halfW &&
           y + h >= this.y - halfH && y <= this.y + halfH;
  }
}
