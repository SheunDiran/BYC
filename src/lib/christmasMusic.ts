// Cozy, clearly audible polyphonic Web Audio Christmas background groove.
// Synthesizes warm electric-piano chords, bouncy kick/brush rhythm, sleigh bells, and a festive glockenspiel melody.
// Coordinates cleanly with active speech narration so music never talks over a narrator.

const STORAGE_KEY = 'btc_christmas_music_enabled';

interface NoteStep {
  melodyFreq: number | null;
  melodyAccent?: boolean;
  kick?: boolean;
  rim?: boolean;
  sleigh?: boolean;
}

interface BarChord {
  bass: number;
  chord: number[];
  steps: NoteStep[];
}

// 4-bar joyful winter holiday groove in C major (~96 BPM, 8 eighth-notes per bar = 2.5s/bar)
const HOLIDAY_BARS: BarChord[] = [
  {
    // Bar 1: Cmaj7 — "Jin-gle bells, jin-gle bells"
    bass: 130.81, // C3
    chord: [261.63, 329.63, 392.0, 493.88],
    steps: [
      { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
      { melodyFreq: 659.25 }, // E5
      { melodyFreq: 659.25, rim: true, sleigh: true }, // E5
      { melodyFreq: null },
      { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
      { melodyFreq: 659.25 }, // E5
      { melodyFreq: 659.25, rim: true, sleigh: true }, // E5
      { melodyFreq: null },
    ],
  },
  {
    // Bar 2: Am9 — "Jin-gle all the way!"
    bass: 110.0, // A2
    chord: [220.0, 261.63, 329.63, 392.0],
    steps: [
      { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
      { melodyFreq: 783.99 }, // G5
      { melodyFreq: 523.25, rim: true, sleigh: true }, // C5
      { melodyFreq: 587.33 }, // D5
      { melodyFreq: 659.25, melodyAccent: true, kick: true, sleigh: true }, // E5
      { melodyFreq: null },
      { melodyFreq: 493.88, rim: true, sleigh: true }, // B4
      { melodyFreq: null },
    ],
  },
  {
    // Bar 3: Fmaj7 — "Oh what fun it is to ride"
    bass: 174.61, // F3
    chord: [261.63, 349.23, 440.0, 523.25],
    steps: [
      { melodyFreq: 698.46, kick: true, sleigh: true }, // F5
      { melodyFreq: 698.46 }, // F5
      { melodyFreq: 698.46, rim: true, sleigh: true }, // F5
      { melodyFreq: 698.46 }, // F5
      { melodyFreq: 698.46, kick: true, sleigh: true }, // F5
      { melodyFreq: 659.25 }, // E5
      { melodyFreq: 659.25, rim: true, sleigh: true }, // E5
      { melodyFreq: 659.25 }, // E5
    ],
  },
  {
    // Bar 4: G7 -> C cadence — "In a one-horse o-pen sleigh!"
    bass: 196.0, // G3
    chord: [246.94, 293.66, 349.23, 392.0],
    steps: [
      { melodyFreq: 659.25, kick: true, sleigh: true }, // E5
      { melodyFreq: 587.33 }, // D5
      { melodyFreq: 587.33, rim: true, sleigh: true }, // D5
      { melodyFreq: 659.25 }, // E5
      { melodyFreq: 587.33, melodyAccent: true, kick: true, sleigh: true }, // D5
      { melodyFreq: null },
      { melodyFreq: 783.99, melodyAccent: true, rim: true, sleigh: true }, // G5
      { melodyFreq: null },
    ],
  },
];

class ChristmasBackgroundMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mixBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private loopTimer: number | null = null;
  private userEnabled = true;
  private seasonalActive = true;
  private playing = false;
  private unlocked = false;
  private ducked = false;
  private suppressedByOtherMusic = false;
  private stepIndex = 0;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === 'false') {
          this.userEnabled = false;
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const l of this.listeners) {
      l();
    }
  }

  private getTargetGain(): number {
    if (!this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) return 0;
    return this.ducked ? 0.08 : 0.3;
  }

  private buildContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;

      this.ctx = new Ctx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(14, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.mixBus = this.ctx.createGain();
      this.mixBus.gain.setValueAtTime(1, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.getTargetGain(), this.ctx.currentTime);

      this.mixBus.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private async ensureRunningContext(): Promise<AudioContext | null> {
    if (!this.unlocked) return null;
    const ctx = this.buildContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    return ctx.state === 'running' ? ctx : null;
  }

  isUnlockedAndRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  async unlockAndStart(): Promise<boolean> {
    this.unlocked = true;
    const ctx = await this.ensureRunningContext();
    if (!ctx) return false;

    if (this.userEnabled && this.seasonalActive && !this.suppressedByOtherMusic) {
      await this.startLoop();
    }
    this.syncGain();
    this.emit();
    return true;
  }

  setSeasonalActive(active: boolean) {
    this.seasonalActive = active;
    if (!active) {
      this.stopLoop();
    } else if (this.unlocked && this.userEnabled && !this.suppressedByOtherMusic) {
      void this.startLoop();
    }
    this.syncGain();
    this.emit();
  }

  setSuppressedByOtherAudio(suppressed: boolean) {
    this.suppressedByOtherMusic = suppressed;
    this.syncGain();
    if (!suppressed && this.unlocked && this.userEnabled && this.seasonalActive && !this.playing) {
      void this.startLoop();
    }
    this.emit();
  }

  setDucked(ducked: boolean) {
    this.ducked = ducked;
    this.syncGain();
  }

  isUserEnabled(): boolean {
    return this.userEnabled;
  }

  isActivelyPlaying(): boolean {
    return (
      this.playing &&
      this.userEnabled &&
      this.seasonalActive &&
      !this.suppressedByOtherMusic &&
      this.isUnlockedAndRunning()
    );
  }

  toggle(): boolean {
    const next = !this.userEnabled;
    this.userEnabled = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore storage error
    }
    if (next) {
      this.unlocked = true;
      // Clear accidental page suppression if user explicitly clicked music play
      if (this.suppressedByOtherMusic) {
        this.suppressedByOtherMusic = false;
      }
      if (this.seasonalActive) {
        void this.startLoop();
      }
    } else {
      this.stopLoop();
    }
    this.syncGain();
    this.emit();
    return next;
  }

  private syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.getTargetGain(), now, 0.14);
  }

  private getSleighBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleRate = ctx.sampleRate;
    const duration = 0.11;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.028));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    freqStart: number,
    delaySec: number,
    durationSec: number,
    peak: number,
    type: OscillatorType = 'sine',
    cutoff = 2400,
    freqEnd?: number
  ) {
    if (!this.mixBus || ctx.state !== 'running') return;
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + durationSec);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.55), start + durationSec);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), start + Math.min(0.018, durationSec * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.mixBus);
    osc.start(start);
    osc.stop(start + durationSec + 0.03);
  }

  private playSleighJingle(ctx: AudioContext, delaySec: number, bright = false) {
    if (!this.mixBus || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    src.buffer = this.getSleighBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = bright ? 7400 : 5900;
    bp.Q.value = 3.0;

    const env = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(bright ? 0.24 : 0.16, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.mixBus);
    src.start(start);
    src.stop(start + 0.13);

    // Subtle metallic chime harmonics that read clearly on mobile speakers
    this.playTone(ctx, bright ? 2637 : 2093, delaySec, 0.09, bright ? 0.065 : 0.045, 'sine', 6000);
  }

  private playBar = () => {
    if (!this.playing || !this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) {
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const bar = HOLIDAY_BARS[this.stepIndex % HOLIDAY_BARS.length];
    this.stepIndex += 1;

    // 1. Warm bass groove (beats 1 & 3)
    this.playTone(ctx, bar.bass, 0.0, 1.1, 0.32, 'sine', 520);
    this.playTone(ctx, bar.bass * 1.5, 1.25, 0.9, 0.2, 'sine', 560);

    // 2. Cozy Rhodes electric-piano chord cushion
    bar.chord.forEach((freq, idx) => {
      this.playTone(ctx, freq, idx * 0.025, 2.35, 0.12, 'triangle', 1600);
    });

    // 3. 8th-note festive rhythm & recognizable Christmas glockenspiel melody (0.3125s per 8th = 2.5s bar)
    const eighthSec = 0.3125;
    bar.steps.forEach((step, idx) => {
      const offset = idx * eighthSec;

      if (step.kick) {
        // Warm low heartbeat kick (clearly audible on mobile too via 135Hz punch)
        this.playTone(ctx, 138, offset, 0.22, 0.42, 'sine', 340, 48);
      }
      if (step.rim) {
        // Crisp warm snare-rim brush + soft shaker
        this.playTone(ctx, 290, offset, 0.075, 0.15, 'triangle', 1400, 120);
      }
      if (step.sleigh) {
        this.playSleighJingle(ctx, offset, idx % 4 === 2);
      }
      if (step.melodyFreq) {
        // Crisp glockenspiel / celesta bell tone
        const peak = step.melodyAccent ? 0.26 : 0.21;
        this.playTone(ctx, step.melodyFreq, offset, step.melodyAccent ? 0.65 : 0.34, peak, 'sine', 4200);
        this.playTone(ctx, step.melodyFreq * 2, offset, 0.18, peak * 0.24, 'sine', 6400);
      }
    });
  };

  private async startLoop() {
    if (this.playing) return;
    const ctx = await this.ensureRunningContext();
    if (!ctx || !this.userEnabled || !this.seasonalActive || this.suppressedByOtherMusic) {
      return;
    }
    this.playing = true;
    this.syncGain();
    this.playBar();
    if (this.loopTimer === null) {
      this.loopTimer = window.setInterval(this.playBar, 2500);
    }
    this.emit();
  }

  private stopLoop() {
    this.playing = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.syncGain();
    this.emit();
  }
}

export const christmasMusic = new ChristmasBackgroundMusic();
