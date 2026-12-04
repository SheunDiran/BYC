// Section-by-section studio voice narration engine.
// Primary path: preloaded sleek Gemini TTS WAV buffers played through the shared AudioContext voice bus
// (immune to inter-stage autoplay drops and OS voice differences).
// Fallback path: enhanced Web Speech API with voiceschanged readiness and post-cancel race protection.

import {
  duckIntroAudio,
  ensureIntroAudioGraph,
  isIntroAudioRunning,
  unlockIntroAudio,
} from './introSound.ts';

const rawAudioCache = new Map<number, ArrayBuffer>();
const decodedAudioCache = new Map<number, AudioBuffer>();
const inflightPreloads = new Map<number, Promise<ArrayBuffer | null>>();

let activeVoiceSource: AudioBufferSourceNode | null = null;
let speakTimer: number | null = null;
let speakRequestId = 0;

export function isVoiceNarrationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
      'speechSynthesis' in window
  );
}

function clearTimers() {
  if (speakTimer !== null) {
    window.clearTimeout(speakTimer);
    speakTimer = null;
  }
}

export function stopVoiceNarration(): void {
  speakRequestId += 1;
  clearTimers();
  duckIntroAudio(false);

  if (activeVoiceSource) {
    try {
      activeVoiceSource.onended = null;
      activeVoiceSource.stop();
      activeVoiceSource.disconnect();
    } catch {
      // Ignore already-stopped source
    }
    activeVoiceSource = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore browser speech cleanup errors
    }
  }
}

export function pauseVoiceNarration(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
      }
    } catch {
      // Ignore pause errors
    }
  }
  duckIntroAudio(false);
}

export function resumeVoiceNarration(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        duckIntroAudio(true);
      }
    } catch {
      // Ignore resume errors
    }
  }
  if (activeVoiceSource) {
    duckIntroAudio(true);
  }
}

async function tryFetchAudioBuffer(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('audio') && !contentType.includes('octet-stream')) {
      return null;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength <= 44) return null;
    return buf;
  } catch {
    return null;
  }
}

async function fetchVoiceArrayBuffer(act: number): Promise<ArrayBuffer | null> {
  if (act < 1 || act > 5) return null;
  const cached = rawAudioCache.get(act);
  if (cached) return cached;

  let inflight = inflightPreloads.get(act);
  if (!inflight) {
    inflight = (async () => {
      try {
        const buf =
          (await tryFetchAudioBuffer(`/audio/intro/act-${act}.wav`)) ||
          (await tryFetchAudioBuffer(`/api/intro-voice/${act}`));
        if (!buf) return null;

        rawAudioCache.set(act, buf);
        if (isIntroAudioRunning()) {
          const graph = ensureIntroAudioGraph();
          if (graph) {
            void graph.ctx
              .decodeAudioData(buf.slice(0))
              .then((decoded) => decodedAudioCache.set(act, decoded))
              .catch(() => {});
          }
        }
        return buf;
      } catch {
        return null;
      } finally {
        inflightPreloads.delete(act);
      }
    })();
    inflightPreloads.set(act, inflight);
  }
  return inflight;
}

export function preloadIntroVoices(acts: number[] = [1, 2, 3, 4, 5]): void {
  acts.forEach((act) => {
    void fetchVoiceArrayBuffer(act);
  });
}

function pickPreferredBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = english.length ? english : voices;

  const ranked = [...pool].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const name = v.name.toLowerCase();
      let s = 0;
      if (name.includes('natural') || name.includes('neural') || name.includes('online')) s += 55;
      if (name.includes('google')) s += 35;
      if (name.includes('aria') || name.includes('jenny') || name.includes('libby')) s += 32;
      if (name.includes('samantha') || name.includes('daniel') || name.includes('serena')) s += 28;
      if (v.lang.toLowerCase() === 'en-gb' || v.lang.toLowerCase() === 'en-ng') s += 15;
      if (v.localService) s += 5;
      return s;
    };
    return score(b) - score(a);
  });

  return ranked[0] ?? null;
}

function speakWithBrowserSpeech(
  text: string,
  reqId: number,
  opts?: {
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onBlocked?: () => void;
  }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts?.onEnd?.();
    return;
  }

  const doSpeak = () => {
    if (reqId !== speakRequestId) return;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickPreferredBrowserVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = opts?.rate ?? 0.96;
      utterance.pitch = opts?.pitch ?? 1.02;
      utterance.volume = 1;

      utterance.onstart = () => {
        if (reqId !== speakRequestId) return;
        duckIntroAudio(true);
        opts?.onStart?.();
      };
      utterance.onend = () => {
        duckIntroAudio(false);
        opts?.onEnd?.();
      };
      utterance.onerror = (event) => {
        duckIntroAudio(false);
        if (event.error === 'not-allowed') {
          opts?.onBlocked?.();
        } else {
          opts?.onEnd?.();
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      duckIntroAudio(false);
      opts?.onBlocked?.();
    }
  };

  // Wait 60ms if cancel() just ran so Chromium does not drop the queued utterance
  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      window.setTimeout(doSpeak, 65);
    } else {
      doSpeak();
    }
  } catch {
    doSpeak();
  }
}

export function speakActNarration(
  actOrText: number | string,
  textOrOpts?:
    | string
    | {
        rate?: number;
        pitch?: number;
        delayMs?: number;
        onStart?: () => void;
        onEnd?: () => void;
        onBlocked?: () => void;
      },
  maybeOpts?: {
    rate?: number;
    pitch?: number;
    delayMs?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onBlocked?: () => void;
  }
): void {
  const act = typeof actOrText === 'number' ? actOrText : 0;
  const text = typeof actOrText === 'string' ? actOrText : String(textOrOpts || '');
  const opts = typeof textOrOpts === 'object' ? textOrOpts : maybeOpts;

  if (!text.trim()) return;

  stopVoiceNarration();
  const currentReqId = speakRequestId;
  const delayMs = opts?.delayMs ?? 80;

  const execute = async () => {
    if (currentReqId !== speakRequestId) return;

    if (act >= 1 && act <= 5) {
      const wavData = await fetchVoiceArrayBuffer(act);
      if (currentReqId !== speakRequestId) return;

      if (wavData) {
        const graph = ensureIntroAudioGraph();
        if (graph) {
          const running = graph.ctx.state === 'running' ? true : await unlockIntroAudio();
          if (currentReqId !== speakRequestId) return;

          if (!running) {
            opts?.onBlocked?.();
            return;
          }

          try {
            const cachedDecoded = decodedAudioCache.get(act);
            const audioBuffer =
              cachedDecoded || (await graph.ctx.decodeAudioData(wavData.slice(0)));
            if (!cachedDecoded) {
              decodedAudioCache.set(act, audioBuffer);
            }
            if (currentReqId !== speakRequestId) return;

            const src = graph.ctx.createBufferSource();
            src.buffer = audioBuffer;
            src.connect(graph.voiceBus);

            activeVoiceSource = src;
            duckIntroAudio(true);
            opts?.onStart?.();

            src.onended = () => {
              if (activeVoiceSource === src) {
                activeVoiceSource = null;
              }
              duckIntroAudio(false);
              opts?.onEnd?.();
            };

            src.start(0);
            return;
          } catch {
            // Fall through to browser speech fallback if WAV decode fails
          }
        }
      }
    }

    speakWithBrowserSpeech(text, currentReqId, opts);
  };

  if (delayMs <= 0) {
    void execute();
  } else {
    speakTimer = window.setTimeout(() => {
      void execute();
    }, delayMs);
  }
}
