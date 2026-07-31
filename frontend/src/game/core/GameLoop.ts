export class GameLoop {
    private lastTime: number = 0;
    private accumulator: number = 0;
    private readonly step: number = 1 / 60;
    private animationFrameId: number | null = null;
    private running: boolean = false;
    private paused: boolean = false;
    public frameCount: number = 0;

    constructor(
        private onUpdate: (dt: number) => void,
        private onRender: () => void
    ) {}

    public start(): void {
        if (this.running) return;
        this.running = true;
        this.paused = false;
        this.lastTime = performance.now();
        this.frameCount = 0;
        this.animationFrameId = requestAnimationFrame((t) => this.loop(t));
    }

    public stop(): void {
        this.running = false;
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    public pause(): void {
        this.paused = true;
    }

    public resume(): void {
        this.paused = false;
        this.lastTime = performance.now();
    }

    private loop(time: number): void {
        if (!this.running) return;

        let dt = (time - this.lastTime) / 1000;
        this.lastTime = time;

        if (dt > 0.25) dt = 0.25;

        if (!this.paused) {
            this.accumulator += dt;
            while (this.accumulator >= this.step) {
                this.onUpdate(this.step);
                this.accumulator -= this.step;
                this.frameCount++;
            }
            this.onRender();
        }

        this.animationFrameId = requestAnimationFrame((t) => this.loop(t));
    }
}
