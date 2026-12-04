export type StudioVoiceId = 'Zephyr' | 'Charon' | 'Kore' | 'Puck';

export const AUTO_ENSEMBLE_VOICE_ID = 'auto:ensemble';

export interface VoiceChoice {
  id: string;
  label: string;
  description: string;
  engine: 'auto' | 'gemini' | 'browser';
  geminiVoice?: StudioVoiceId;
  browserVoiceUri?: string;
}

export const STUDIO_VOICE_CHOICES: VoiceChoice[] = [
  {
    id: AUTO_ENSEMBLE_VOICE_ID,
    label: 'Chapter Ensemble · Multi-Voice (Recommended)',
    description: 'Smoothly transitions between female & male voices across chapters',
    engine: 'auto',
  },
  {
    id: 'gemini:Zephyr',
    label: 'Studio Narrator · Zephyr',
    description: 'Warm, poised educational documentary voice',
    engine: 'gemini',
    geminiVoice: 'Zephyr',
  },
  {
    id: 'gemini:Charon',
    label: 'Studio Narrator · Charon',
    description: 'Deep, reflective broadcast narrator',
    engine: 'gemini',
    geminiVoice: 'Charon',
  },
  {
    id: 'gemini:Kore',
    label: 'Studio Narrator · Kore',
    description: 'Crisp, clear editorial educator',
    engine: 'gemini',
    geminiVoice: 'Kore',
  },
  {
    id: 'gemini:Puck',
    label: 'Studio Narrator · Puck',
    description: 'Bright, engaging youth voice',
    engine: 'gemini',
    geminiVoice: 'Puck',
  },
];

// Dramatic multi-voice chapter arc:
// Intro + Ch 1 (The Signal & SDGs) -> Zephyr (warm female storyteller)
// Ch 2 (Before You Lead Others, Lead Yourself) -> Charon (deep male narrator transition)
// Ch 3 (Leadership Is Not a Solo Journey) -> Kore (crisp female ensemble host)
// Ch 4 (From Good Intentions to Real Impact) -> Puck (energetic youth action voice, with Zephyr finale)
export function resolveEnsembleVoice(sectionIndex: number, isClosingQuote = false): StudioVoiceId {
  if (isClosingQuote) return 'Zephyr';
  switch (sectionIndex) {
    case 0:
      return 'Zephyr';
    case 1:
      return 'Charon';
    case 2:
      return 'Kore';
    default:
      return 'Puck';
  }
}

export function getBrowserVoiceChoices(): VoiceChoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices() || [];
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;
  return pool.slice(0, 8).map((v) => ({
    id: `browser:${v.voiceURI}`,
    label: `Device Voice · ${v.name}`,
    description: `${v.lang} built-in speech`,
    engine: 'browser',
    browserVoiceUri: v.voiceURI,
  }));
}

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

// Minimal, energizing, scroll-reactive editorial soundscape for Knowledge Hub
// Works gracefully across Read, Listen, and Cinematic modes, ducking underneath narration.
class DocumentaryAtmosphere {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private grooveTimer: number | null = null;
  private muted = false;
  private active = false;
  private wantsAmbient = false;
  private unlocked = false;
  private narrationSpeaking = false;
  private lastScrollShimmerAt = 0;

  private get targetGain(): number {
    if (this.muted) return 0;
    return this.narrationSpeaking ? 0.022 : 0.056;
  }

  unlock() {
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && this.wantsAmbient && !this.muted && !this.active) {
      this.startAmbient();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !this.unlocked) return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.targetGain;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private scheduleKalimbaPulse = () => {
    if (!this.active || !this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Gentle, inspiring Dmaj9 Afro-editorial pluck groove (~94 BPM)
    const motif = [
      { freq: 293.66, offset: 0.0, gain: 0.14 }, // D4
      { freq: 440.0, offset: 0.64, gain: 0.09 }, // A4
      { freq: 369.99, offset: 1.28, gain: 0.11 }, // F#4
      { freq: 554.37, offset: 1.92, gain: 0.08 }, // C#5
      { freq: 440.0, offset: 2.56, gain: 0.1 }, // A4
      { freq: 329.63, offset: 3.2, gain: 0.09 }, // E4
    ];

    motif.forEach((step) => {
      if (!this.masterGain) return;
      const start = now + step.offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step.freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, start);
      filter.frequency.exponentialRampToValueAtTime(420, start + 0.55);

      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(step.gain, start + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.58);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.62);
    });
  };

  startAmbient() {
    this.wantsAmbient = true;
    if (!this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.active) return;
    this.active = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 390;
    filter.connect(this.masterGain);
    this.padFilter = filter;

    // Warm uplifting Dmaj9 velvet drone
    const freqs = [146.83, 220.0, 293.66, 369.99];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      oscGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      oscGain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.25 : 0.11, ctx.currentTime + 1.6);
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    });

    this.scheduleKalimbaPulse();
    if (this.grooveTimer === null) {
      this.grooveTimer = window.setInterval(this.scheduleKalimbaPulse, 3840);
    }
  }

  setNarrationActive(speaking: boolean) {
    this.narrationSpeaking = speaking;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.targetGain, this.ctx.currentTime, 0.18);
    }
  }

  notifyScrollActivity(progressRatio: number) {
    if (this.muted || !this.unlocked || !this.ctx || !this.padFilter || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;

    const nowMs = Date.now();
    // Gently brighten pad warmth as reader scrolls through the story
    const targetHz = 360 + Math.min(1, Math.max(0, progressRatio)) * 340;
    this.padFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.35);

    if (nowMs - this.lastScrollShimmerAt < 1800) return;
    this.lastScrollShimmerAt = nowMs;

    const shimmerNotes = [440.0, 554.37, 587.33, 659.25, 739.99];
    const idx = Math.floor(progressRatio * (shimmerNotes.length - 1));
    const freq = shimmerNotes[Math.max(0, Math.min(shimmerNotes.length - 1, idx))];

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.9);
  }

  playChapterPulse(sceneIndex: number) {
    if (this.muted || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const pentatonic = [293.66, 369.99, 440.0, 554.37, 587.33, 739.99];
    const baseFreq = pentatonic[sceneIndex % pentatonic.length];

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.16, now + 0.07);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.targetGain, this.ctx.currentTime, 0.14);
    }
  }

  stopAmbient() {
    this.wantsAmbient = false;
    this.active = false;
    if (this.grooveTimer !== null) {
      window.clearInterval(this.grooveTimer);
      this.grooveTimer = null;
    }
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore stopped oscillators
      }
    }
    this.droneOscs = [];
    this.padFilter = null;
  }
}

export const documentaryAtmosphere = new DocumentaryAtmosphere();

const STATIC_KNOWLEDGE_AUDIO_KEYS = new Set<string>([
  'leadership-in-motion-sdgs--Zephyr--lead-intro',
]);

export function pickMatchingBrowserVoice(studioVoice: StudioVoiceId): {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
} {
  const defaultPitch =
    studioVoice === 'Charon' ? 0.86 : studioVoice === 'Puck' ? 1.1 : studioVoice === 'Kore' ? 1.05 : 1.0;

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, pitch: defaultPitch };
  }
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return { voice: null, pitch: defaultPitch };

  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = english.length ? english : voices;
  const wantMale = studioVoice === 'Charon' || studioVoice === 'Puck';

  const scored = [...pool].sort((a, b) => {
    const scoreVoice = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      let s = 0;
      if (n.includes('natural') || n.includes('neural') || n.includes('online')) s += 45;
      if (n.includes('google')) s += 25;
      const soundsMale =
        n.includes('daniel') ||
        n.includes('david') ||
        n.includes('george') ||
        n.includes('ryan') ||
        n.includes('guy') ||
        n.includes('mark') ||
        n.includes('alex') ||
        n.includes('male');
      const soundsFemale =
        n.includes('aria') ||
        n.includes('jenny') ||
        n.includes('samantha') ||
        n.includes('libby') ||
        n.includes('serena') ||
        n.includes('zira') ||
        n.includes('victoria') ||
        n.includes('karen') ||
        n.includes('female');
      if (wantMale && soundsMale) s += 35;
      if (!wantMale && soundsFemale) s += 35;
      if (v.localService) s += 4;
      return s;
    };
    return scoreVoice(b) - scoreVoice(a);
  });

  return { voice: scored[0] ?? null, pitch: defaultPitch };
}

// Segment prefetcher for instant Listen transitions between paragraphs
const audioBlobUrlCache = new Map<string, string>();
const inflightPrefetch = new Map<string, Promise<string | null>>();
let apiTtsUnavailableOnHost = false;

async function fetchValidAudioBlobUrl(url: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Guard against static hosts (e.g., Vercel SPA fallback) returning text/html with HTTP 200
    if (!contentType.includes('audio') && !contentType.includes('octet-stream')) {
      return null;
    }
    const blob = await res.blob();
    if (blob.size <= 44) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function fetchSegmentAudioUrl(
  slug: string,
  voice: StudioVoiceId,
  segmentId: string,
  signal?: AbortSignal
): Promise<string | null> {
  const key = `${slug}:${voice}:${segmentId}`;
  const existing = audioBlobUrlCache.get(key);
  if (existing) return existing;

  const inflight = inflightPrefetch.get(key);
  if (inflight) return inflight;

  const fileKey = `${slug}--${voice}--${segmentId}`;
  const promise = (async () => {
    try {
      let url: string | null = null;
      if (STATIC_KNOWLEDGE_AUDIO_KEYS.has(fileKey)) {
        url = await fetchValidAudioBlobUrl(
          `/audio/knowledge/${encodeURIComponent(fileKey)}.wav`,
          signal
        );
      }
      if (!url && !apiTtsUnavailableOnHost) {
        url = await fetchValidAudioBlobUrl(
          `/api/knowledge/tts/${encodeURIComponent(slug)}/${encodeURIComponent(voice)}/${encodeURIComponent(segmentId)}`,
          signal
        );
        if (!url && !signal?.aborted) {
          apiTtsUnavailableOnHost = true;
        }
      }
      if (!url) return null;
      audioBlobUrlCache.set(key, url);
      return url;
    } catch {
      return null;
    } finally {
      inflightPrefetch.delete(key);
    }
  })();

  inflightPrefetch.set(key, promise);
  return promise;
}
