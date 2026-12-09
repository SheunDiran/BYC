// Coordinated Web Audio soundscape + signature Netflix-inspired BTC sonic logo + voice bus.
// Uses a master dynamics compressor + calibrated gain so cues and narration stay crisp and balanced.

let sharedCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicBusGain: GainNode | null = null;
let voiceBusGain: GainNode | null = null;

const BASE_MUSIC_GAIN = 0.62;
const DUCKED_MUSIC_GAIN = 0.22;

const activeMusicNodes = new Set<AudioScheduledSourceNode>();
let ambientLoopTimer: number | null = null;
let ambientBusGain: GainNode | null = null;
let ambientPlaying = false;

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

    ambientBusGain = sharedCtx.createGain();
    ambientBusGain.gain.setValueAtTime(0.14, sharedCtx.currentTime);

    voiceBusGain = sharedCtx.createGain();
    voiceBusGain.gain.setValueAtTime(1.0, sharedCtx.currentTime);

    musicBusGain.connect(compressor);
    ambientBusGain.connect(musicBusGain);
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

export function stopIntroAmbientBed(): void {
  ambientPlaying = false;
  if (ambientLoopTimer !== null) {
    window.clearInterval(ambientLoopTimer);
    ambientLoopTimer = null;
  }
}

export function stopAllMusicNodes(): void {
  stopIntroAmbientBed();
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
  stopIntroAmbientBed();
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
 * Unique BTC Sonic Logo synced to the 5-second prologue:
 * - 0.05s–1.25s: Rising kinetic air shimmer as scattered logo pieces converge
 * - 1.32s: Signature BTC Double-Pulse ("Buh-BUM") as logo locks in the center
 * - 1.65s–4.85s: Lush Dmaj9 horizon bloom + subtle signature studio beat pulse into the 5s reveal
 */
export function playSignatureIntro(remainingPrologueSec = 5): void {
  const graph = ensureIntroAudioGraph();
  if (!graph || graph.ctx.state !== 'running') return;
  const { ctx, musicBus } = graph;

  stopAllMusicNodes();

  const totalWindow = Math.max(2.2, Math.min(8, remainingPrologueSec));
  const compact = totalWindow < 3.4;

  // Phase 1: Kinetic convergence shimmer + subtle magnetic lock ticks as scattered pieces appear & converge
  if (!compact) {
    playSoftAirWhoosh(ctx, musicBus, 0.25, 1.8, 0.14);
    playTone(ctx, musicBus, {
      freqStart: 220,
      freqEnd: 440,
      delaySec: 0.35,
      attackSec: 0.45,
      durationSec: 1.72,
      peakGain: 0.1,
      type: 'sine',
      filterStartHz: 900,
      filterEndHz: 2200,
    });
    // Delicate ascending magnetic chimes as the 7 scattered pieces converge toward center
    [
      { delay: 0.85, freq: 587.33 },
      { delay: 1.15, freq: 739.99 },
      { delay: 1.45, freq: 880.0 },
      { delay: 1.78, freq: 1046.5 },
    ].forEach((tick) => {
      playTone(ctx, musicBus, {
        freqStart: tick.freq,
        delaySec: tick.delay,
        attackSec: 0.008,
        durationSec: 0.16,
        peakGain: 0.075,
        type: 'triangle',
        filterStartHz: 2200,
      });
    });
  }

  // Phase 2: Signature BTC Double-Pulse ("Be-YOND") right at 2.12s crest lock
  const lockOffset = compact ? 0.08 : Math.min(2.12, totalWindow * 0.43);

  // Pulse 1: Deep resonant sub + warm marimba D4
  playTone(ctx, musicBus, {
    freqStart: 118,
    freqEnd: 48,
    delaySec: lockOffset,
    attackSec: 0.01,
    durationSec: 0.36,
    peakGain: 0.56,
    type: 'sine',
    filterStartHz: 340,
  });
  playTone(ctx, musicBus, {
    freqStart: 293.66, // D4
    delaySec: lockOffset,
    attackSec: 0.01,
    durationSec: 0.32,
    peakGain: 0.2,
    type: 'triangle',
    filterStartHz: 1400,
  });

  // Pulse 2: Deeper punchier studio anchor + A4 fifth chime
  playTone(ctx, musicBus, {
    freqStart: 146.83, // D3
    freqEnd: 54,
    delaySec: lockOffset + 0.26,
    attackSec: 0.01,
    durationSec: 0.9,
    peakGain: 0.65,
    type: 'sine',
    filterStartHz: 420,
  });
  playTone(ctx, musicBus, {
    freqStart: 440.0, // A4
    delaySec: lockOffset + 0.26,
    attackSec: 0.012,
    durationSec: 0.68,
    peakGain: 0.25,
    type: 'triangle',
    filterStartHz: 2100,
  });

  // Phase 3: Signature BTC Dmaj9 Horizon Chord + Rhythmic Background Beat as "Beyond the Classroom" appears
  const chordStart = lockOffset + 0.44;
  const chordDuration = Math.max(1.5, totalWindow - chordStart - 0.1);
  const chordNotes = [
    { f: 146.83, gain: 0.22, type: 'sine' as OscillatorType, detune: -4 }, // D3
    { f: 220.0, gain: 0.16, type: 'sine' as OscillatorType, detune: 3 }, // A3
    { f: 293.66, gain: 0.18, type: 'triangle' as OscillatorType, detune: -3 }, // D4
    { f: 369.99, gain: 0.16, type: 'sine' as OscillatorType, detune: 5 }, // F#4
    { f: 440.0, gain: 0.15, type: 'triangle' as OscillatorType, detune: -5 }, // A4
    { f: 554.37, gain: 0.13, type: 'sine' as OscillatorType, detune: 0 }, // C#5
    { f: 659.25, gain: 0.1, type: 'sine' as OscillatorType, detune: 6 }, // E5 shimmer
  ];

  chordNotes.forEach((n, idx) => {
    playTone(ctx, musicBus, {
      freqStart: n.f,
      delaySec: chordStart + idx * 0.025,
      attackSec: 0.1,
      durationSec: chordDuration,
      peakGain: n.gain,
      type: n.type,
      filterStartHz: 520,
      filterEndHz: 3600,
      detuneCents: n.detune,
    });
  });

  // Crystal glint + festive Santa-hat bell chime right as Christmas crest lands (~2.32s)
  playTone(ctx, musicBus, {
    freqStart: 1174.66, // D6
    delaySec: chordStart + 0.18,
    attackSec: 0.015,
    durationSec: 1.15,
    peakGain: 0.095,
    type: 'sine',
  });
  playTone(ctx, musicBus, {
    freqStart: 1479.98, // F#6 winter bell sparkle
    delaySec: lockOffset + 0.18,
    attackSec: 0.008,
    durationSec: 0.9,
    peakGain: 0.07,
    type: 'sine',
  });
  playTone(ctx, musicBus, {
    freqStart: 1760.0, // A6 sleigh shimmer
    delaySec: lockOffset + 0.28,
    attackSec: 0.008,
    durationSec: 0.85,
    peakGain: 0.055,
    type: 'sine',
  });

  // Distinctive BTC background groove beat (warm kick + crisp rim pulse) carrying into Act I
  const beatStepSec = 0.56; // ~107 BPM confident pulse
  const beatCount = Math.max(2, Math.floor((totalWindow - chordStart - 0.25) / beatStepSec));
  for (let b = 0; b < beatCount; b += 1) {
    const t = chordStart + 0.12 + b * beatStepSec;
    // Warm heartbeat kick
    playTone(ctx, musicBus, {
      freqStart: 108,
      freqEnd: 46,
      delaySec: t,
      attackSec: 0.008,
      durationSec: 0.24,
      peakGain: 0.42,
      type: 'sine',
      filterStartHz: 260,
    });
    // Crisp woody marimba off-beat accent
    if (t + beatStepSec * 0.5 < totalWindow - 0.15) {
      playTone(ctx, musicBus, {
        freqStart: b % 2 === 0 ? 587.33 : 659.25,
        delaySec: t + beatStepSec * 0.5,
        attackSec: 0.006,
        durationSec: 0.16,
        peakGain: 0.11,
        type: 'triangle',
        filterStartHz: 1800,
      });
    }
  }
}

export function startIntroAmbientBed(): void {
  if (ambientPlaying) return;
  const graph = ensureIntroAudioGraph();
  if (!graph || !ambientBusGain || graph.ctx.state !== 'running') return;

  ambientPlaying = true;
  const schedulePhrase = () => {
    if (!ambientPlaying || !sharedCtx || !ambientBusGain || sharedCtx.state !== 'running') {
      return;
    }
    const ctx = sharedCtx;
    const bus = ambientBusGain;

    // Minimal, warm, energizing Dmaj9 winter pad + soft sleigh-celesta pulse (2.4s cycle)
    playTone(ctx, bus, {
      freqStart: 146.83, // D3
      delaySec: 0,
      attackSec: 0.45,
      durationSec: 2.35,
      peakGain: 0.34,
      type: 'sine',
      filterStartHz: 360,
    });
    playTone(ctx, bus, {
      freqStart: 220.0, // A3
      delaySec: 0.05,
      attackSec: 0.5,
      durationSec: 2.3,
      peakGain: 0.22,
      type: 'sine',
      filterStartHz: 480,
    });
    playTone(ctx, bus, {
      freqStart: 369.99, // F#4
      delaySec: 0.15,
      attackSec: 0.35,
      durationSec: 2.1,
      peakGain: 0.14,
      type: 'triangle',
      filterStartHz: 780,
    });

    // Subtle 4-beat winter celesta pulse
    const plucks = [293.66, 440.0, 554.37, 739.99];
    plucks.forEach((f, idx) => {
      playTone(ctx, bus, {
        freqStart: f,
        delaySec: idx * 0.6,
        attackSec: 0.015,
        durationSec: 0.48,
        peakGain: idx === 0 ? 0.18 : 0.11,
        type: 'triangle',
        filterStartHz: 1400,
      });
    });
    // High festive bell glint on beat 2 & 4
    playTone(ctx, bus, {
      freqStart: 1479.98,
      delaySec: 0.6,
      attackSec: 0.008,
      durationSec: 0.35,
      peakGain: 0.05,
      type: 'sine',
    });
    playTone(ctx, bus, {
      freqStart: 1174.66,
      delaySec: 1.8,
      attackSec: 0.008,
      durationSec: 0.35,
      peakGain: 0.05,
      type: 'sine',
    });
  };

  schedulePhrase();
  ambientLoopTimer = window.setInterval(schedulePhrase, 2400);
}

export function playIntroCue(
  act: 0 | 1 | 2 | 3 | 4 | 5,
  remainingPrologueSec = 5,
  options?: { skipAmbientBed?: boolean }
): void {
  if (act === 0) {
    playSignatureIntro(remainingPrologueSec);
    return;
  }

  const graph = ensureIntroAudioGraph();
  if (!graph || graph.ctx.state !== 'running') return;
  const { ctx, musicBus } = graph;

  stopAllMusicNodes();
  if (!options?.skipAmbientBed) {
    startIntroAmbientBed();
  } else {
    stopIntroAmbientBed();
  }

  if (act === 1) {
    // Curtain open silk whoosh + Signal crystalline arpeggio
    playSoftAirWhoosh(ctx, musicBus, 0, 0.85, 0.16);
    playTone(ctx, musicBus, {
      freqStart: 146.83,
      delaySec: 0.04,
      attackSec: 0.2,
      durationSec: 2.6,
      peakGain: 0.15,
      type: 'sine',
      filterStartHz: 460,
    });
    playTone(ctx, musicBus, {
      freqStart: 587.33, // D5
      delaySec: 0.12,
      attackSec: 0.02,
      durationSec: 1.15,
      peakGain: 0.12,
      type: 'sine',
    });
    playTone(ctx, musicBus, {
      freqStart: 880.0, // A5
      delaySec: 0.28,
      attackSec: 0.02,
      durationSec: 1.25,
      peakGain: 0.09,
      type: 'triangle',
      filterStartHz: 2200,
    });
  } else if (act === 2) {
    // Convergence — warm harmonic lock
    playTone(ctx, musicBus, {
      freqStart: 110,
      freqEnd: 62,
      delaySec: 0.04,
      attackSec: 0.02,
      durationSec: 0.7,
      peakGain: 0.26,
      type: 'sine',
    });
    [293.66, 369.99, 554.37].forEach((freq, i) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.1 + i * 0.08,
        attackSec: 0.04,
        durationSec: 1.8,
        peakGain: 0.12,
        type: 'triangle',
        filterStartHz: 1800,
      });
    });
  } else if (act === 3) {
    // Campus World opens — airy sweep + open fifth uplift
    playSoftAirWhoosh(ctx, musicBus, 0, 0.75, 0.13);
    playTone(ctx, musicBus, {
      freqStart: 196.0, // G3
      delaySec: 0.06,
      attackSec: 0.25,
      durationSec: 2.2,
      peakGain: 0.16,
      type: 'sine',
    });
    playTone(ctx, musicBus, {
      freqStart: 440.0,
      freqEnd: 587.33,
      delaySec: 0.14,
      attackSec: 0.2,
      durationSec: 1.6,
      peakGain: 0.11,
      type: 'triangle',
      filterStartHz: 1700,
    });
  } else if (act === 4) {
    // Method — subtle rhythmic 5-pulse cadence
    const steps = [329.63, 369.99, 440.0, 493.88, 587.33];
    steps.forEach((freq, idx) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.08 + idx * 0.3,
        attackSec: 0.02,
        durationSec: 0.65,
        peakGain: 0.1,
        type: 'triangle',
        filterStartHz: 1900,
      });
    });
  } else if (act === 5) {
    // Launch — warm uplifting resolution chord
    [293.66, 440.0, 554.37, 739.99].forEach((freq, idx) => {
      playTone(ctx, musicBus, {
        freqStart: freq,
        delaySec: 0.05 + idx * 0.05,
        attackSec: 0.06,
        durationSec: 2.4,
        peakGain: 0.14,
        type: idx % 2 === 0 ? 'sine' : 'triangle',
        filterStartHz: 2400,
      });
    });
  }
}

export function closeIntroAudio(): void {
  stopAllMusicNodes();
  pauseIntroAudio();
}
