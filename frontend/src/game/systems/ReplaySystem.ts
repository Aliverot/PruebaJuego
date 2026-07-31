import { InputSnapshot } from '../core/Input';

export interface ReplayFrame {
  frame: number;
  input: InputSnapshot;
}

export class ReplaySystem {
  private recording: ReplayFrame[] = [];
  private isRecording = false;
  private isPlaying = false;
  private playbackIndex = 0;

  public startRecording(): void {
    this.recording = [];
    this.isRecording = true;
  }

  public stopRecording(): void {
    this.isRecording = false;
  }

  public recordFrame(frame: number, input: InputSnapshot): void {
    if (this.isRecording) {
      this.recording.push({ frame, input: { ...input, keys: { ...input.keys } } });
    }
  }

  public startPlayback(): void {
    this.isPlaying = true;
    this.playbackIndex = 0;
  }

  public getPlaybackInput(frame: number): InputSnapshot | null {
    if (!this.isPlaying) return null;
    
    while (this.playbackIndex < this.recording.length && 
           this.recording[this.playbackIndex].frame <= frame) {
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
    this.recording = frames;
  }

  public isPlaybackComplete(frame: number): boolean {
    return this.isPlaying && this.playbackIndex >= this.recording.length;
  }
}
