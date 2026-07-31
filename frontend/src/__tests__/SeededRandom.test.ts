import { describe, it, expect } from 'vitest';
import { SeededRandom } from '../game/core/SeededRandom';

describe('SeededRandom', () => {
  it('should produce deterministic output for identical seeds', () => {
    const rng1 = new SeededRandom('sector-omega-seed');
    const rng2 = new SeededRandom('sector-omega-seed');

    const sequence1 = [rng1.next(), rng1.next(), rng1.nextInt(1, 100)];
    const sequence2 = [rng2.next(), rng2.next(), rng2.nextInt(1, 100)];

    expect(sequence1).toEqual(sequence2);
  });

  it('should generate numbers within requested integer bounds', () => {
    const rng = new SeededRandom('test-bounds');
    for (let i = 0; i < 50; i++) {
      const val = rng.nextInt(5, 15);
      expect(val).toBeGreaterThanOrEqual(5);
      expect(val).toBeLessThanOrEqual(15);
    }
  });

  it('should pick items randomly from array', () => {
    const rng = new SeededRandom('pick-test');
    const items = ['a', 'b', 'c', 'd'];
    const picked = rng.pick(items);
    expect(items).toContain(picked);
  });
});
