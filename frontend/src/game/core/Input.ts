export interface InputSnapshot {
  keys: Record<string, boolean>;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
}

export class Input {
  private keys: Record<string, boolean> = {};
  private mouseX = 0;
  private mouseY = 0;
  private mouseDown = false;

  private handleKeyDown: (e: KeyboardEvent) => void;
  private handleKeyUp: (e: KeyboardEvent) => void;
  private handleMouseMove: (e: MouseEvent) => void;
  private handleMouseDown: (e: MouseEvent) => void;
  private handleMouseUp: (e: MouseEvent) => void;
  private handleContextMenu: (e: MouseEvent) => void;

  constructor(private canvas: HTMLCanvasElement) {
    this.handleKeyDown = (e) => {
      this.keys[e.code] = true;
    };
    this.handleKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    this.handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
    };
    this.handleMouseDown = (e) => {
      if (e.button === 0) this.mouseDown = true;
    };
    this.handleMouseUp = (e) => {
      if (e.button === 0) this.mouseDown = false;
    };
    this.handleContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  public getMovementVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) y -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) y += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;

    const len = Math.sqrt(x * x + y * y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public getAimAngle(playerX: number, playerY: number, screenToWorld: (x: number, y: number) => { x: number; y: number }): number {
    const worldMouse = screenToWorld(this.mouseX, this.mouseY);
    return Math.atan2(worldMouse.y - playerY, worldMouse.x - playerX);
  }

  public isShooting(): boolean {
    return this.mouseDown;
  }

  public isReloading(): boolean {
    return this.keys['KeyR'] || false;
  }

  public isPausing(): boolean {
    const p = this.keys['Escape'];
    this.keys['Escape'] = false;
    return !!p;
  }

  public getSnapshot(): InputSnapshot {
    return {
      keys: { ...this.keys },
      mouseX: this.mouseX,
      mouseY: this.mouseY,
      mouseDown: this.mouseDown,
    };
  }

  public applySnapshot(snapshot: InputSnapshot): void {
    this.keys = { ...snapshot.keys };
    this.mouseX = snapshot.mouseX;
    this.mouseY = snapshot.mouseY;
    this.mouseDown = snapshot.mouseDown;
  }
}
