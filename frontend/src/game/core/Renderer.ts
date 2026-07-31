export class Renderer {
    private ctx: CanvasRenderingContext2D;

    constructor(private canvas: HTMLCanvasElement) {
        this.ctx = canvas.getContext('2d')!;
    }

    public clear(): void {
        this.ctx.fillStyle = '#111';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    public rect(x: number, y: number, w: number, h: number, color: string): void {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, w, h);
    }

    public circle(x: number, y: number, radius: number, color: string): void {
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
    }

    public line(x1: number, y1: number, x2: number, y2: number, color: string, width: number = 1): void {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = width;
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.stroke();
    }

    public text(str: string, x: number, y: number, color: string, font: string = '12px Arial'): void {
        this.ctx.fillStyle = color;
        this.ctx.font = font;
        this.ctx.fillText(str, x, y);
    }

    public minimap(grid: number[][], currentX: number, currentY: number): void {
        const size = 3;
        const width = grid[0].length * size;
        const height = grid.length * size;
        const offsetX = this.canvas.width - width - 10;
        const offsetY = 10;

        this.ctx.fillStyle = 'rgba(0,0,0,0.5)';
        this.ctx.fillRect(offsetX - 2, offsetY - 2, width + 4, height + 4);

        for (let y = 0; y < grid.length; y++) {
            for (let x = 0; x < grid[0].length; x++) {
                if (grid[y][x] !== 0) {
                    this.ctx.fillStyle = grid[y][x] === 1 ? '#555' : (grid[y][x] === 5 ? '#00f' : '#888');
                    this.ctx.fillRect(offsetX + x * size, offsetY + y * size, size, size);
                }
            }
        }
        
        this.ctx.fillStyle = '#f00';
        this.ctx.fillRect(offsetX + Math.floor(currentX / 32) * size, offsetY + Math.floor(currentY / 32) * size, size, size);
    }
}
