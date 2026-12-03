// Coordinated Web Audio soundscape + signature Netflix-inspired BTC sonic logo + voice bus.
// Uses a master dynamics compressor + calibrated gain so cues and narration stay crisp and balanced.

let sharedCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicBusGain: GainNode | null = null;
let voiceBusGain: GainNode | null = null;

const BASE_MUSIC_GAIN = 0.62;
const DUCKED_MUSIC_GAIN = 0.22;

const activeMusicNodes = new Set<AudioScheduledSourceNode>();

export function ensureIntroAudioGraph(): {
  ctx: AudioContext;
  musicBus: GainNode;
  voiceBus: GainNode;
} | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(14, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(3.5, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.22, sharedCtx.currentTime);

    masterGain = sharedCtx.createGain();
    masterGain.gain.setValueAtTime(0.9, sharedCtx.currentTime);

    musicBusGain = sharedCtx.createGain();
    musicBusGain.gain.setValueAtTime(BASE_MUSIC_GAIN, sharedCtx.currentTime);

    voiceBusGain = sharedCtx.createGain();
    voiceBusGain.gain.setValueAtTime(1.0, sharedCtx.currentTime);

    musicBusGain.connect(compressor);
    voiceBusGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(sharedCtx.destination);
  }

  if (!musicBusGain || !voiceBusGain) return null;
  return { ctx: sharedCtx, musicBus: musicBusGain, voiceBus: voiceBusGain };
}

export async function unlockIntroAudio(): Promise<boolean> {
  const graph = ensureIntroAudioGraph();
  if (!graph) return false;
  if (graph.ctx.state === 'suspended') {
    try {
      await graph.ctx.resume();
    } catch {
      return false;
    }
  }
  return graph.ctx.state === 'running';
}

export function isIntroAudioRunning(): boolean {
  return Boolean(sharedCtx && sharedCtx.state === 'running');
}

export function duckIntroAudio(ducked: boolean): void {
  if (!sharedCtx || !musicBusGain) return;
  const target = ducked ? DUCKED_MUSIC_GAIN : BASE_MUSIC_GAIN;
  const now = sharedCtx.currentTime;
  musicBusGain.gain.cancelScheduledValues(now);
  musicBusGain.gain.setValueAtTime(musicBusGain.gain.value, now);
  musicBusGain.gain.linearRampToValueAtTime(target, now + 0.16);
}

export function stopAllMusicNodes(): void {
  for (const node of activeMusicNodes) {
    try {
      node.stop();
      node.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
  }
  activeMusicNodes.clear();
}

export function pauseIntroAudio(): void {
  if (sharedCtx && sharedCtx.state === 'running') {
    void sharedCtx.suspend().catch(() => {});
  }
}

export function resumeIntroAudio(): void {
  if (sharedCtx && sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
}

function registerMusicNode(node: AudioScheduledSourceNode) {
  activeMusicNodes.add(node);
  node.onended = () => {
    activeMusicNodes.delete(node);
  };
}

function playTone(
  ctx: AudioContext,
  destination: AudioNode,
  opts: {
    freqStart: number;
    freqEnd?: number;
    delaySec?: number;
    attackSec?: number;
    durationSec: number;
    peakGain: number;
    type?: OscillatorType;
    filterStartHz?: number;
    filterEndHz?: number;
    detuneCents?: number;
  }
) {
  const {
    freqStart,
    freqEnd = freqStart,
    delaySec = 0,
    attackSec = 0.03,
    durationSec,
    peakGain,
    type = 'sine',
    filterStartHz,
    filterEndHz,
    detuneCents = 0,
  } = opts;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  if (detuneCents !== 0) {
    osc.detune.setValueAtTime(detuneCents, start);
  }
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), start + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.001, peakGain),
    start + Math.min(attackSec, durationSec * 0.45)
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  if (filterStartHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterStartHz, start);
    if (filterEndHz && filterEndHz !== filterStartHz) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterEndHz), start + durationSec);
    }
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(destination);
  registerMusicNode(osc);
  osc.start(start);
  osc.stop(start + durationSec + 0.06);
}

function playSoftAirWhoosh(
  ctx: AudioContext,
  destination: AudioNode,
  delaySec: number,
  durationSec: number,
  peakGain = 0.16
) {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    channel[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.Q.setValueAtTime(1.5, ctx.currentTime + delaySec);
  bandpass.frequency.setValueAtTime(220, ctx.currentTime + delaySec);
  bandpass.frequency.exponentialRampToValueAtTime(
    1900,
    ctx.currentTime + delaySec + durationSec * 0.65
  );
  bandpass.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + delaySec + durationSec);

  const gain = ctx.createGain();
  const start = ctx.currentTime + delaySec;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + durationSec * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  src.connect(bandpass);
  bandpass.connect(gain);
  gain.connect(destination);
  registerMusicNode(src);
  src.start(start);
  src.stop(start + durationSec + 0.03);
}

/**
 * Unique BTC Sonic Logo ("Ta-dum" inspired original double-pulse + lush Dmaj9 horizon bloom
 * + subtle living 30-second emerald ambient resonance that swells into the curtain reveal).
 */
export function playSignatureIntro(remainingPrologueSec = 30): void {
  const graph = ensureIntroAudioGraph();
  if (!graph || graph.ctx.state !== 'running') return;
  const { ctx, musicBus } = graph;

  stopAllMusicNodes();

  // Beat 1 (0.08s): Deep resonant sub pulse + warm marimba pluck ("Be-")
  playTone(ctx, musicBus, {
    freqStart: 112,
    freqEnd: 48,
    delaySec: 0.08,
    attackSec: 0.012,
    durationSec: 0.45,
    peakGain: 0.54,
    type: 'sine',
    filterStartHz: 320,
  });
  playTone(ctx, musicBus, {
    freqStart: 293.66, // D4
    delaySec: 0.08,
    attackSec: 0.01,
    durationSec: 0.38,
    peakGain: 0.18,
    type: 'triangle',
    filterStartHz: 1150,
  });

  // Beat 2 (0.36s): Punchy deeper studio anchor ("-yond")
  playTone(ctx, musicBus, {
    freqStart: 146.83, // D3
    freqEnd: 58,
    delaySec: 0.36,
    attackSec: 0.012,
    durationSec: 1.05,
    peakGain: 0.62,
    type: 'sine',
    filterStartHz: 380,
  });
  playTone(ctx, musicBus, {
    freqStart: 440.0, // A4 warm fifth chime
    delaySec: 0.36,
    attackSec: 0.014,
    durationSec: 0.72,
    peakGain: 0.24,
    type: 'triangle',
    filterStartHz: 1900,
  });

  // Beat 3 (0.60s -> 3.6s): Signature BTC Dmaj9 Horizon Chord Bloom
  const chordNotes = [
    { f: 146.83, gain: 0.24, type: 'sine' as OscillatorType, detune: -4 }, // D3
    { f: 220.0, gain: 0.18, type: 'sine' as OscillatorType, detune: 3 }, // A3
    { f: 293.66, gain: 0.19, type: 'triangle' as OscillatorType, detune: -3 }, // D4
    { f: 369.99, gain: 0.17, type: 'sine' as OscillatorType, detune: 5 }, // F#4
    { f: 440.0, gain: 0.16, type: 'triangle' as OscillatorType, detune: -5 }, // A4
    { f: 554.37, gain: 0.14, type: 'sine' as OscillatorType, detune: 0 }, // C#5
    { f: 659.25, gain: 0.11, type: 'sine' as OscillatorType, detune: 6 }, // E5 shimmer
  ];

  chordNotes.forEach((n, idx) => {
    playTone(ctx, musicBus, {
      freqStart: n.f,
      delaySec: 0.56 + idx * 0.03,
      attackSec: 0.14,
      durationSec: 2.8,
      peakGain: n.gain,
      type: n.type,
      filterStartHz: 480,
      filterEndHz: 3600,
      detuneCents: n.detune,
    });
  });

  // Delicate upper crystal bell glint as the BTC logo gleams
  playTone(ctx, musicBus, {
    freqStart: 1174.66, // D6
    delaySec: 0.85,
    attackSec: 0.02,
    durationSec: 1.4,
    peakGain: 0.09,
    type: 'sine',
  });

  // Warm ambient studio pad sustained cleanly across the remaining prologue
  const padDuration = Math.max(4, Math.min(28, remainingPrologueSec - 1.5));
  if (padDuration > 4) {
    [73.42, 146.83, 220.0].forEach((freq, i) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 1.8,
        attackSec: 2.2,
        durationSec: padDuration,
        peakGain: i === 0 ? 0.12 : 0.075,
        type: 'sine',
        filterStartHz: 420,
      });
    });

    // Subtle harmonic shimmer pulses during long hold (at ~9s and ~18s if remaining time allows)
    if (remainingPrologueSec > 16) {
      playTone(ctx, musicBus, {
        freqStart: 587.33,
        delaySec: Math.min(9.5, remainingPrologueSec * 0.35),
        attackSec: 0.6,
        durationSec: 3.4,
        peakGain: 0.06,
        type: 'sine',
      });
    }
    if (remainingPrologueSec > 23) {
      playTone(ctx, musicBus, {
        freqStart: 739.99,
        delaySec: Math.min(18.5, remainingPrologueSec * 0.65),
        attackSec: 0.7,
        durationSec: 3.6,
        peakGain: 0.055,
        type: 'sine',
      });
    }
    // Anticipation swell right before the 30s curtain parts
    if (remainingPrologueSec > 6) {
      playTone(ctx, musicBus, {
        freqStart: 293.66,
        freqEnd: 440.0,
        delaySec: Math.max(2.5, remainingPrologueSec - 2.4),
        attackSec: 1.6,
        durationSec: 2.4,
        peakGain: 0.11,
        type: 'triangle',
        filterStartHz: 500,
        filterEndHz: 2400,
      });
    }
  }
}

export function playIntroCue(act: 0 | 1 | 2 | 3 | 4 | 5, remainingPrologueSec = 30): void {
  if (act === 0) {
    playSignatureIntro(remainingPrologueSec);
    return;
  }

  const graph = ensureIntroAudioGraph();
  if (!graph || graph.ctx.state !== 'running') return;
  const { ctx, musicBus } = graph;

  stopAllMusicNodes();

  if (act === 1) {
    // Curtain open silk whoosh + Signal crystalline arpeggio
    playSoftAirWhoosh(ctx, musicBus, 0, 0.95, 0.18);
    playTone(ctx, musicBus, {
      freqStart: 146.83,
      delaySec: 0.05,
      attackSec: 0.25,
      durationSec: 3.2,
      peakGain: 0.18,
      type: 'sine',
      filterStartHz: 480,
    });
    playTone(ctx, musicBus, {
      freqStart: 587.33, // D5
      delaySec: 0.2,
      attackSec: 0.02,
      durationSec: 1.4,
      peakGain: 0.15,
      type: 'sine',
    });
    playTone(ctx, musicBus, {
      freqStart: 880.0, // A5
      delaySec: 0.42,
      attackSec: 0.02,
      durationSec: 1.5,
      peakGain: 0.11,
      type: 'triangle',
      filterStartHz: 2400,
    });
  } else if (act === 2) {
    // Convergence — warm harmonic lock
    playTone(ctx, musicBus, {
      freqStart: 110,
      freqEnd: 62,
      delaySec: 0.06,
      attackSec: 0.02,
      durationSec: 0.75,
      peakGain: 0.3,
      type: 'sine',
    });
    [293.66, 369.99, 554.37].forEach((freq, i) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.14 + i * 0.09,
        attackSec: 0.04,
        durationSec: 2.0,
        peakGain: 0.14,
        type: 'triangle',
        filterStartHz: 1900,
      });
    });
  } else if (act === 3) {
    // Campus World opens — airy sweep + open fifth uplift
    playSoftAirWhoosh(ctx, musicBus, 0, 0.85, 0.15);
    playTone(ctx, musicBus, {
      freqStart: 196.0, // G3
      delaySec: 0.08,
      attackSec: 0.3,
      durationSec: 2.4,
      peakGain: 0.2,
      type: 'sine',
    });
    playTone(ctx, musicBus, {
      freqStart: 440.0,
      freqEnd: 587.33,
      delaySec: 0.18,
      attackSec: 0.22,
      durationSec: 1.8,
      peakGain: 0.13,
      type: 'triangle',
      filterStartHz: 1800,
    });
  } else if (act === 4) {
    // Method — subtle rhythmic 5-pulse cadence
    const steps = [329.63, 369.99, 440.0, 493.88, 587.33];
    steps.forEach((freq, idx) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.1 + idx * 0.32,
        attackSec: 0.02,
        durationSec: 0.7,
        peakGain: 0.12,
        type: 'triangle',
        filterStartHz: 2100,
      });
    });
  } else if (act === 5) {
    // Launch — warm uplifting resolution chord
    [293.66, 440.0, 554.37, 739.99].forEach((freq, idx) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.06 + idx * 0.05,
        attackSec: 0.06,
        durationSec: 2.6,
        peakGain: 0.16,
        type: idx % 2 === 0 ? 'sine' : 'triangle',
        filterStartHz: 2500,
      });
    });
  }
}

export function closeIntroAudio(): void {
  stopAllMusicNodes();
  pauseIntroAudio();
}
