type SoundName = 'shoot' | 'hit' | 'explosion' | 'pickup' | 'reload' | 'enemyDeath' | 'playerHurt' | 'bossPhase' | 'levelComplete' | 'gameOver' | 'menuSelect';

interface SoundConfig {
  frequency: number;
  type: OscillatorType;
  duration: number;
  rampEnd: number;
  detune?: number;
}

const SOUND_CONFIGS: Record<SoundName, SoundConfig> = {
  shoot: { frequency: 800, type: 'square', duration: 0.08, rampEnd: 200 },
  hit: { frequency: 300, type: 'sawtooth', duration: 0.1, rampEnd: 100 },
  explosion: { frequency: 100, type: 'sawtooth', duration: 0.4, rampEnd: 20 },
  pickup: { frequency: 600, type: 'sine', duration: 0.15, rampEnd: 900 },
  reload: { frequency: 400, type: 'triangle', duration: 0.3, rampEnd: 600 },
  enemyDeath: { frequency: 200, type: 'square', duration: 0.2, rampEnd: 50 },
  playerHurt: { frequency: 150, type: 'sawtooth', duration: 0.25, rampEnd: 80 },
  bossPhase: { frequency: 100, type: 'sawtooth', duration: 0.8, rampEnd: 400, detune: 100 },
  levelComplete: { frequency: 500, type: 'sine', duration: 0.5, rampEnd: 800 },
  gameOver: { frequency: 400, type: 'sine', duration: 1.0, rampEnd: 50 },
  menuSelect: { frequency: 700, type: 'sine', duration: 0.1, rampEnd: 900 },
};

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.5;
  private enabled = true;

  public init(): void {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.value = this.volume;
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public play(name: SoundName): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    
    // Resume context if suspended (browser autoplay policy)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const config = SOUND_CONFIGS[name];
    if (!config) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.type = config.type;
    osc.frequency.setValueAtTime(config.frequency, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(config.rampEnd, this.ctx.currentTime + config.duration);
    
    if (config.detune) {
      osc.detune.setValueAtTime(config.detune, this.ctx.currentTime);
    }

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + config.duration);

    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + config.duration);
  }

  public destroy(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
