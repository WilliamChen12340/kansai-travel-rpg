/**
 * Lightweight 8-bit GBC-style Web Audio chiptune sound effects.
 * Uses pure OscillatorNode synthesis with zero external audio files.
 */
export class GbcAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, startOffset = 0, type: OscillatorType = 'square', gainVal = 0.06): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public blip(): void {
    this.tone(740, 0.045, 0, 'square', 0.045);
  }

  public confirm(): void {
    this.tone(660, 0.055, 0, 'square', 0.05);
    this.tone(990, 0.08, 0.055, 'square', 0.05);
  }

  public cancel(): void {
    this.tone(440, 0.05, 0, 'square', 0.045);
    this.tone(330, 0.07, 0.05, 'square', 0.045);
  }

  public trainJingle(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.09, i * 0.085, 'triangle', 0.07));
  }

  public goshuinChime(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => this.tone(n, 0.12, i * 0.09, 'square', 0.05));
  }

  public eatJingle(): void {
    this.tone(523.25, 0.07, 0, 'square', 0.05);
    this.tone(659.25, 0.07, 0.07, 'square', 0.05);
    this.tone(783.99, 0.12, 0.14, 'square', 0.05);
  }

  public endingFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.15, i * 0.12, 'square', 0.055));
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }
}
