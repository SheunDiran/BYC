// Minimal, strictly opt-in Web Audio chime engine for the 4-stage intro reveal.
// Never autoplays; only synthesizes subtle tones after explicit user toggle.

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  delaySec: number,
  durationSec: number,
  peakGain = 0.035,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playIntroCue(stage: 1 | 2 | 3 | 4): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (stage === 1) {
    // Signal pulse: crisp pure harmonic
    playTone(ctx, 329.63, 0, 0.7, 0.032, 'sine');
    playTone(ctx, 659.25, 0.02, 0.55, 0.014, 'triangle');
  } else if (stage === 2) {
    // Connection lattice: subtle ascending fifth
    playTone(ctx, 392.0, 0, 0.65, 0.028, 'sine');
    playTone(ctx, 493.88, 0.14, 0.75, 0.026, 'sine');
  } else if (stage === 3) {
    // Transformation & emblem lock: warm forest triad resolution
    playTone(ctx, 329.63, 0, 1.15, 0.028, 'sine');
    playTone(ctx, 415.3, 0.07, 1.05, 0.022, 'sine');
    playTone(ctx, 493.88, 0.14, 1.15, 0.024, 'sine');
    playTone(ctx, 739.99, 0.24, 1.0, 0.015, 'triangle');
  } else if (stage === 4) {
    // Reveal: gentle open airy shimmer
    playTone(ctx, 659.25, 0, 0.85, 0.02, 'sine');
  }
}

export function closeIntroAudio(): void {
  if (sharedCtx && sharedCtx.state === 'running') {
    void sharedCtx.suspend().catch(() => {});
  }
}
