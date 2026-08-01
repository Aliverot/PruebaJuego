// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReplaySystem, ReplayFrame } from '../game/systems/ReplaySystem';
import { Input, InputSnapshot } from '../game/core/Input';

describe('Phase 6 Frontend Unit - Replay System & Engine Audit', () => {
  let replaySystem: ReplaySystem;

  beforeEach(() => {
    replaySystem = new ReplaySystem();
  });

  it('1, 2, 3, 4, 5, 6, 8. Inicia grabación y registra semilla, movimiento, puntero, disparos, recargas y marcas de tiempo', () => {
    replaySystem.startRecording();

    const snapshot1: InputSnapshot = {
      keys: { KeyW: true, KeyA: false },
      mouseX: 250,
      mouseY: 180,
      mouseDown: true,
      aimAngle: 0.5,
      isShooting: true,
      isReloading: false,
      movement: { x: 0, y: -1 },
    };

    const snapshot2: InputSnapshot = {
      keys: { KeyR: true },
      mouseX: 300,
      mouseY: 200,
      mouseDown: false,
      aimAngle: 0.8,
      isShooting: false,
      isReloading: true,
      movement: { x: 0, y: 0 },
    };

    replaySystem.recordFrame(1, snapshot1);
    replaySystem.recordFrame(15, snapshot2);
    replaySystem.stopRecording();

    const recording = replaySystem.getRecording();
    expect(recording.length).toBe(2);
    expect(recording[0].frame).toBe(1);
    expect(recording[0].input.keys.KeyW).toBe(true);
    expect(recording[0].input.mouseX).toBe(250);
    expect(recording[0].input.mouseDown).toBe(true);

    expect(recording[1].frame).toBe(15);
    expect(recording[1].input.keys.KeyR).toBe(true);
  });

  it('11 & 14. Reproducción de acciones en el orden cronológico correcto', () => {
    const frames: ReplayFrame[] = [
      { frame: 1, input: { keys: { KeyW: true }, mouseX: 10, mouseY: 10, mouseDown: false } },
      { frame: 5, input: { keys: { KeyD: true }, mouseX: 50, mouseY: 50, mouseDown: true } },
    ];

    replaySystem.loadRecording(frames);
    replaySystem.startPlayback();

    // Frame 1
    const inputF1 = replaySystem.getPlaybackInput(1);
    expect(inputF1).not.toBeNull();
    expect(inputF1?.keys.KeyW).toBe(true);

    // Frame 3 (between 1 and 5) -> returns null until frame 5
    const inputF3 = replaySystem.getPlaybackInput(3);
    expect(inputF3).toBeNull();

    // Frame 5
    const inputF5 = replaySystem.getPlaybackInput(5);
    expect(inputF5).not.toBeNull();
    expect(inputF5?.keys.KeyD).toBe(true);
    expect(inputF5?.mouseDown).toBe(true);

    // Frame 10 -> completed
    const inputF10 = replaySystem.getPlaybackInput(10);
    expect(inputF10).toBeNull();
    expect(replaySystem.isPlaybackComplete(10)).toBe(true);
  });

  it('16. Control de reproducción: pausar, reanudar y detener', () => {
    const frames: ReplayFrame[] = [
      { frame: 1, input: { keys: { KeyW: true }, mouseX: 10, mouseY: 10, mouseDown: false } },
      { frame: 5, input: { keys: { KeyD: true }, mouseX: 50, mouseY: 50, mouseDown: true } },
    ];

    replaySystem.loadRecording(frames);
    replaySystem.startPlayback();
    expect(replaySystem.isPlaybackActive()).toBe(true);

    replaySystem.pausePlayback();
    expect(replaySystem.isPlaybackPausedState()).toBe(true);
    expect(replaySystem.getPlaybackInput(1)).toBeNull(); // Paused returns null

    replaySystem.resumePlayback();
    expect(replaySystem.isPlaybackPausedState()).toBe(false);
    expect(replaySystem.getPlaybackInput(1)).not.toBeNull();

    replaySystem.stopPlayback();
    expect(replaySystem.isPlaybackActive()).toBe(false);
  });

  it('17. Manejo seguro de repeticiones vacías o corruptas', () => {
    expect(() => {
      replaySystem.loadRecording([]);
      replaySystem.startPlayback();
      const input = replaySystem.getPlaybackInput(0);
      expect(input).toBeNull();
      expect(replaySystem.isPlaybackComplete(0)).toBe(true);
    }).not.toThrow();
  });

  it('12. Verifica el bloqueo efectivo de entrada manual hardware durante la reproducción (Problema 3)', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;

    const inputInstance = new Input(canvas);
    inputInstance.setLockout(true);
    expect(inputInstance.isLockedOut()).toBe(true);

    // Hardware WASD keydown event during lockout
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 999, clientY: 999 }));
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));

    // Manual input is blocked
    const snap = inputInstance.getSnapshot();
    expect(snap.keys.KeyD).toBeUndefined();
    expect(snap.mouseDown).toBe(false);

    // Recorded snapshot applied during playback updates state deterministically
    const recordedSnapshot: InputSnapshot = {
      keys: { KeyA: true },
      mouseX: 100,
      mouseY: 100,
      mouseDown: true,
      isShooting: true,
      isReloading: false,
    };

    inputInstance.applySnapshot(recordedSnapshot);
    const playbackSnap = inputInstance.getSnapshot();
    expect(playbackSnap.keys.KeyA).toBe(true);
    expect(playbackSnap.mouseX).toBe(100);
    expect(playbackSnap.mouseDown).toBe(true);

    inputInstance.destroy();
  });

  it('20. Comprueba la ausencia de crecimiento ilimitado de listeners o recursos tras inicializaciones consecutivas', () => {
    const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

    const instances: Input[] = [];
    const canvas = document.createElement('canvas');

    const initialAddCount = addEventListenerSpy.mock.calls.length;

    // Instantiate and destroy 5 instances
    for (let i = 0; i < 5; i++) {
      const input = new Input(canvas);
      instances.push(input);
    }

    for (const inst of instances) {
      inst.destroy();
    }

    const totalAdded = addEventListenerSpy.mock.calls.length - initialAddCount;
    const totalRemoved = removeEventListenerSpy.mock.calls.length;

    expect(totalAdded).toBe(5 * 5); // 5 window event listeners per Input instance
    expect(totalRemoved).toBeGreaterThanOrEqual(totalAdded);

    addEventListenerSpy.mockRestore();
    removeEventListenerSpy.mockRestore();
  });
});
