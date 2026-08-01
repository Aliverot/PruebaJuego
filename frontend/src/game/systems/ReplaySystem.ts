import { InputSnapshot } from '../core/Input';

export interface ReplayFrame {
  frame: number;
  input: InputSnapshot;
}

export class ReplaySystem {
  private recording: ReplayFrame[] = [];
  private isRecording = false;
  private isPlaying = false;
  private isPaused = false;
  private playbackIndex = 0;

  public startRecording(): void {
    this.recording = [];
    this.isRecording = true;
    this.isPlaying = false;
    this.isPaused = false;
    this.playbackIndex = 0;
  }

  public stopRecording(): void {
    this.isRecording = false;
  }

  public recordFrame(frame: number, input: InputSnapshot): void {
    if (this.isRecording && !this.isPlaying) {
      this.recording.push({
        frame,
        input: {
          ...input,
          keys: { ...input.keys },
          movement: input.movement ? { ...input.movement } : { x: 0, y: 0 },
        },
      });
    }
  }

  public startPlayback(): void {
    this.isPlaying = true;
    this.isPaused = false;
    this.playbackIndex = 0;
    this.isRecording = false;
  }

  public pausePlayback(): void {
    if (this.isPlaying) {
      this.isPaused = true;
    }
  }

  public resumePlayback(): void {
    if (this.isPlaying) {
      this.isPaused = false;
    }
  }

  public stopPlayback(): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.playbackIndex = 0;
  }

  public isPlaybackActive(): boolean {
    return this.isPlaying;
  }

  public isPlaybackPausedState(): boolean {
    return this.isPaused;
  }

  public getPlaybackInput(frame: number): InputSnapshot | null {
    if (!this.isPlaying || this.isPaused) return null;
    
    while (
      this.playbackIndex < this.recording.length &&
      this.recording[this.playbackIndex].frame <= frame
    ) {
      if (this.recording[this.playbackIndex].frame === frame) {
        return this.recording[this.playbackIndex].input;
      }
      this.playbackIndex++;
    }
    
    return null;
  }

  public getRecording(): ReplayFrame[] {
    return [...this.recording];
  }

  public loadRecording(frames: ReplayFrame[]): void {
    this.recording = Array.isArray(frames) ? frames : [];
    this.playbackIndex = 0;
  }

  public isPlaybackComplete(frame: number): boolean {
    if (!this.isPlaying) return false;
    if (this.recording.length === 0) return true;
    const maxFrame = this.recording[this.recording.length - 1].frame;
    return frame >= maxFrame || this.playbackIndex >= this.recording.length;
  }

  public getMaxFrame(): number {
    if (this.recording.length === 0) return 0;
    return this.recording[this.recording.length - 1].frame;
  }

  public getCurrentPlaybackFrame(): number {
    if (this.recording.length === 0 || this.playbackIndex >= this.recording.length) {
      return this.getMaxFrame();
    }
    return this.recording[this.playbackIndex]?.frame || 0;
  }

  public getRecordingLength(): number {
    return this.recording.length;
  }
}
