// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Input } from '../game/core/Input';

describe('Input Latches (Non-destructive snapshots)', () => {
  let canvas: HTMLCanvasElement;
  let input: Input;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    input = new Input(canvas);
  });

  it('A. Disparo: should not consume latch on getSnapshot(), but consume it on isShooting()', () => {
    // Simulate fleeting click (down then up)
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));

    // Snapshot returns true but does NOT consume the latch
    const snap = input.getSnapshot();
    expect(snap.isShooting).toBe(true);

    // First call to isShooting() returns true AND consumes the latch
    expect(input.isShooting()).toBe(true);

    // Second call returns false since the button is up and latch is consumed
    expect(input.isShooting()).toBe(false);
  });

  it('B. Recarga: should not consume latch on getSnapshot(), but consume it on isReloading()', () => {
    // Simulate fleeting keypress
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }));

    // Snapshot returns true but does NOT consume the latch
    const snap = input.getSnapshot();
    expect(snap.isReloading).toBe(true);

    // First call to isReloading() returns true AND consumes the latch
    expect(input.isReloading()).toBe(true);

    // Second call returns false since key is up and latch is consumed
    expect(input.isReloading()).toBe(false);
  });

  it('C. Consumo normal: calling without snapshot behaves destructively', () => {
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));

    // Direct call consumes it
    expect(input.isShooting()).toBe(true);
    // Second call returns false
    expect(input.isShooting()).toBe(false);
  });
});

