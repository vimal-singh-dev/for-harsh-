/**
 * Pure procedural Web Audio API lullaby engine:
 * Plays a gentle romantic celesta/harp arpeggio over a warm string pad swell
 * with shimmering chime bursts on click ripples. Zero external audio dependencies.
 */
export class GardenAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isPlaying = false;
  private timerId: number | null = null;
  private stepIndex = 0;

  // Dreamy Fmaj7 -> Dm9 -> Bbmaj7 -> Csus4/C romantic fairytale progression (Hz)
  private readonly chords: number[][] = [
    [174.61, 220.0, 261.63, 329.63, 392.0, 523.25], // Fmaj9
    [146.83, 220.0, 261.63, 329.63, 440.0, 523.25], // Dm9
    [116.54, 174.61, 220.0, 293.66, 349.23, 440.0], // Bbmaj7
    [130.81, 196.0, 261.63, 293.66, 392.0, 523.25], // C6/9
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public resumeIfNeeded(): void {
    if (this.isPlaying && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isPlaying) return;

    this.isPlaying = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.28, now + 0.9);

    this.scheduleNext();
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.45);
    }
  }

  public playRippleChime(): void {
    if (!this.isPlaying || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.0001, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 1.45);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 1.5);
    });
  }

  private playPadChord(freqs: number[]): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    freqs.slice(0, 3).forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.linearRampToValueAtTime(680, now + 1.8);
      filter.frequency.linearRampToValueAtTime(380, now + 4.4);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 1.2);
      gain.gain.linearRampToValueAtTime(0.0001, now + 4.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(now);
      osc.stop(now + 4.9);
    });
  }

  private playCelestaNote(freq: number, volume = 0.09): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.0);
    overtone.stop(now + 2.0);
  }

  private scheduleNext(): void {
    if (!this.isPlaying) return;
    const chordIdx = Math.floor(this.stepIndex / 8) % this.chords.length;
    const notePos = this.stepIndex % 8;
    const chord = this.chords[chordIdx];

    if (notePos === 0) {
      this.playPadChord(chord);
    }

    // Gentle ascending/descending music-box arpeggio pattern
    const pattern = [0, 2, 3, 4, 5, 4, 3, 2];
    const freq = chord[pattern[notePos]] * (notePos === 4 ? 2 : 1);
    this.playCelestaNote(freq, notePos === 0 || notePos === 4 ? 0.1 : 0.065);

    this.stepIndex++;
    this.timerId = window.setTimeout(() => this.scheduleNext(), 540);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
