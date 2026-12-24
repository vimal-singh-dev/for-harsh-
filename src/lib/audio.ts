// Romantic procedural Web Audio soundtrack + delicate sparkle chime engine (zero external assets)
class SparkleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private enabled = false;
  private musicTimer: number | null = null;
  private musicPlaying = false;
  private stepIdx = 0;
  private lastChimeTime = 0;

  // Tender F major -> Dm7 -> Bbmaj7 -> C progression (Hz)
  private readonly chords: Array<{ bass: number; pad: number[]; arp: number[] }> = [
    {
      // Fmaj7
      bass: 174.61,
      pad: [261.63, 329.63, 349.23, 440.0],
      arp: [349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 659.25, 698.46],
    },
    {
      // Dm7
      bass: 146.83,
      pad: [220.0, 261.63, 329.63, 349.23],
      arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23],
    },
    {
      // Bbmaj7
      bass: 116.54,
      pad: [233.08, 293.66, 349.23, 440.0],
      arp: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23, 293.66],
    },
    {
      // Cadd9 / C
      bass: 130.81,
      pad: [261.63, 293.66, 329.63, 392.0],
      arp: [329.63, 392.0, 523.25, 587.33, 659.25, 523.25, 392.0, 329.63],
    },
  ];

  // Delicate sparkle chime frequencies harmonized with F major
  private readonly scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 1046.5, 1174.66];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;

      // Dreamy subtle echo bus for warm piano / music-box space
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.42;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.34;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1800;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(on ? 0.85 : 0.0001, now, on ? 0.22 : 0.14);

    if (on && !this.musicPlaying) {
      this.startMusicLoop();
    }
  }

  public startMusic(_restart = false) {
    this.enabled = true;
    startBackgroundSong();
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public isEnabled() {
    return this.enabled;
  }

  private playPadChord(notes: number[], bassFreq: number, durationSec: number) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.enabled) return;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(840, now + durationSec * 0.48);
    filter.frequency.linearRampToValueAtTime(480, now + durationSec);
    filter.connect(this.masterGain);

    // Warm subtle bass root
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.065, now + 0.9);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.4);
    bass.connect(bassGain);
    bassGain.connect(filter);
    bass.start(now);
    bass.stop(now + durationSec + 0.5);

    // Soft string-pad tones
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 1.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.6);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.7);
    });
  }

  private playPianoNote(freq: number, velocity = 0.05) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.enabled) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.16, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 1.8);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(velocity, now + 0.032);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(filter);
    filter.connect(this.masterGain);
    if (this.delayNode) filter.connect(this.delayNode);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.2);
    overtone.stop(now + 2.2);
  }

  private startMusicLoop() {
    this.stopMusic();
    this.musicPlaying = true;

    const beatMs = 640; // Calm ~94 BPM eighth-note romantic pulse
    const tick = () => {
      if (!this.musicPlaying) return;
      const chordIdx = Math.floor(this.stepIdx / 8) % this.chords.length;
      const noteInBar = this.stepIdx % 8;
      const chord = this.chords[chordIdx];

      if (noteInBar === 0) {
        this.playPadChord(chord.pad, chord.bass, (beatMs * 8) / 1000);
      }

      const arpNote = chord.arp[noteInBar];
      const accent = noteInBar === 0 || noteInBar === 3 || noteInBar === 6 ? 0.056 : 0.038;
      this.playPianoNote(arpNote, accent);

      // Occasional delicate high octave shimmer bell on beat 4
      if (noteInBar === 4 && chordIdx % 2 === 0) {
        this.playPianoNote(arpNote * 2, 0.022);
      }

      this.stepIdx += 1;
    };

    tick();
    this.musicTimer = window.setInterval(tick, beatMs);
  }

  public playSparkle(intensity = 0.5, pitchOffset = 0) {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastChimeTime < 105) return;
    this.lastChimeTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const idx =
      Math.floor(Math.abs(pitchOffset * this.scale.length + Math.random() * 2)) % this.scale.length;
    const freq = this.scale[idx];
    this.playPianoNote(freq, Math.min(0.055, 0.018 + intensity * 0.032));
  }

  public playBloomChord() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    [349.23, 440.0, 523.25, 659.25].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.enabled) this.playPianoNote(freq, 0.042);
      }, i * 85);
    });
  }
}

export const sparkleAudio = new SparkleAudioEngine();

let bgSong: HTMLAudioElement | null = null;
let bgSongWanted = false;

function getBgSong(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!bgSong) {
    bgSong = new Audio('/assets/audio/song.mp3');
    bgSong.loop = true;
    bgSong.preload = 'auto';
    bgSong.volume = 0.85;
  }
  return bgSong;
}

export function startBackgroundSong(): void {
  bgSongWanted = true;
  const audio = getBgSong();
  if (!audio) return;
  if (audio.paused) {
    audio.play().catch(() => {});
  }
}

export function resumeBackgroundSongIfNeeded(): void {
  if (!bgSongWanted) return;
  const audio = getBgSong();
  if (audio && audio.paused) {
    audio.play().catch(() => {});
  }
}
