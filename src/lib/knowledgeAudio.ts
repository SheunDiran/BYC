export type StudioVoiceId = 'Zephyr' | 'Charon' | 'Kore' | 'Puck';

export interface VoiceChoice {
  id: string;
  label: string;
  description: string;
  engine: 'gemini' | 'browser';
  geminiVoice?: StudioVoiceId;
  browserVoiceUri?: string;
}

export const STUDIO_VOICE_CHOICES: VoiceChoice[] = [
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

// Gentle Web Audio ambient chord & scene chime for Cinematic Mode (user-gesture gated & muteable)
class DocumentaryAtmosphere {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private muted = false;
  private active = false;
  private wantsAmbient = false;
  private unlocked = false;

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
      this.masterGain.gain.value = this.muted ? 0 : 0.065;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startAmbient() {
    this.wantsAmbient = true;
    if (!this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.active) return;
    this.active = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(this.masterGain);

    // Warm forest D-minor9 atmospheric drone
    const freqs = [146.83, 220.0, 261.63, 329.63];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      oscGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      oscGain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.28 : 0.12, ctx.currentTime + 1.8);
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    });
  }

  playChapterPulse(sceneIndex: number) {
    if (this.muted || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const pentatonic = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const baseFreq = pentatonic[sceneIndex % pentatonic.length];

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.065, this.ctx.currentTime, 0.12);
    }
  }

  stopAmbient() {
    this.wantsAmbient = false;
    this.active = false;
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore stopped oscillators
      }
    }
    this.droneOscs = [];
  }
}

export const documentaryAtmosphere = new DocumentaryAtmosphere();

// Segment prefetcher for instant Listen transitions between paragraphs
const audioBlobUrlCache = new Map<string, string>();
const inflightPrefetch = new Map<string, Promise<string | null>>();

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

  const promise = (async () => {
    try {
      const res = await fetch(
        `/api/knowledge/tts/${encodeURIComponent(slug)}/${encodeURIComponent(voice)}/${encodeURIComponent(segmentId)}`,
        { signal }
      );
      if (!res.ok) return null;
      const blob = await res.blob();
      if (blob.size <= 44) return null;
      const url = URL.createObjectURL(blob);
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
