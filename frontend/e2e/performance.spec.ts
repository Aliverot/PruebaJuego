import { test, expect } from '@playwright/test';

test.describe('Performance Metrics', () => {
  test('should maintain stable frame rate with varying enemy loads (20, 50, 100)', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-new-game');
    await page.waitForFunction(() => (window as any).__GAME__ !== undefined);

    const levelsToTest = [
      { expectedEnemies: 20 },
      { expectedEnemies: 50 },
      { expectedEnemies: 100 }
    ];

    for (const testCase of levelsToTest) {
      console.log(`\n--- Testing Performance for ${testCase.expectedEnemies} enemies ---`);
      
      // Load the specific scenario using the test hook
      await page.evaluate((count) => {
        const game = (window as any).__GAME__;
        if (typeof game.__testSpawnEnemies === 'function') {
          game.__testSpawnEnemies(count);
        }
      }, testCase.expectedEnemies);
      
      // Wait for at least 30 frames of warmup
      await page.evaluate(() => {
        return new Promise<void>((resolve) => {
          let frames = 0;
          const warmup = () => {
            frames++;
            if (frames >= 30) resolve();
            else requestAnimationFrame(warmup);
          };
          requestAnimationFrame(warmup);
        });
      });

      const metrics = await page.evaluate(async () => {
        return new Promise<{
          frameDeltas: number[];
          frameCount: number;
          memoryBefore: number | null;
          memoryAfter: number | null;
          actualEnemies: number;
          durationMs: number;
        }>((resolve) => {
          const game = (window as any).__GAME__;
          const actualEnemies = game.enemies.length;
          
          const perf: any = window.performance;
          const memoryBefore = perf.memory ? perf.memory.usedJSHeapSize : null;
          
          let lastTime = perf.now();
          const startTime = lastTime;
          const frameDeltas: number[] = [];
          let frameCount = 0;
          
          const measureFrames = (time: number) => {
            const delta = time - lastTime;
            lastTime = time;
            
            if (frameCount > 0) { // Skip first delta
              frameDeltas.push(delta);
            }
            frameCount++;
            
            if (frameCount < 180) { // Measure 180 frames (approx 3 seconds)
              requestAnimationFrame(measureFrames);
            } else {
              const memoryAfter = perf.memory ? perf.memory.usedJSHeapSize : null;
              resolve({
                frameDeltas,
                frameCount,
                memoryBefore,
                memoryAfter,
                actualEnemies,
                durationMs: perf.now() - startTime
              });
            }
          };
          
          requestAnimationFrame(measureFrames);
        });
      });

      // Assert exact requested quantities
      expect(metrics.actualEnemies).toBe(testCase.expectedEnemies);
      expect(metrics.frameCount).toBeGreaterThanOrEqual(180);
      expect(metrics.frameDeltas.length).toBeGreaterThan(0);

      metrics.frameDeltas.sort((a, b) => a - b);
      const p50 = metrics.frameDeltas[Math.floor(metrics.frameDeltas.length * 0.50)];
      const p95 = metrics.frameDeltas[Math.floor(metrics.frameDeltas.length * 0.95)];
      const worstFrame = metrics.frameDeltas[metrics.frameDeltas.length - 1];
      const avgFps = 1000 / (metrics.durationMs / metrics.frameCount);

      console.log(`Results for ${testCase.expectedEnemies} enemies:
        Requested Enemies: ${testCase.expectedEnemies}
        Actual Enemies: ${metrics.actualEnemies}
        Frames Measured: ${metrics.frameCount}
        Duration: ${metrics.durationMs.toFixed(2)}ms
        Calculated FPS: ${avgFps.toFixed(2)}
        p50 Frame Time: ${p50.toFixed(2)}ms
        p95 Frame Time: ${p95.toFixed(2)}ms
        Worst Frame Time: ${worstFrame.toFixed(2)}ms
      `);
      
      if (metrics.memoryBefore !== null && metrics.memoryAfter !== null) {
        const mbBefore = (metrics.memoryBefore / 1024 / 1024).toFixed(2);
        const mbAfter = (metrics.memoryAfter / 1024 / 1024).toFixed(2);
        const mbDelta = ((metrics.memoryAfter - metrics.memoryBefore) / 1024 / 1024).toFixed(2);
        console.log(`        Memory: ${mbBefore}MB -> ${mbAfter}MB (Delta: ${mbDelta}MB)`);
      } else {
        console.log(`        Memory metrics not available in this environment.`);
      }

      // Assertions con umbrales amplios para evitar fragilidad en CI y no hacer afirmaciones absolutas
      expect(p50).toBeLessThan(100); 
      expect(p95).toBeLessThan(150);
      expect(worstFrame).toBeLessThan(500); 
    }
  });
});
