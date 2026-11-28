import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2, VolumeX } from 'lucide-react';

export const BRAND_TRANSCRIPT =
  'Beyond the Classroom. Discover opportunities, explore what interests you, and take your next step beyond lectures.';

type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'waiting_gesture' | 'error';

interface BrandAudioPlayerProps {
  compact?: boolean;
  className?: string;
  autoPlay?: boolean;
  preload?: boolean;
  onEmeraldSurface?: boolean;
}

export const BrandAudioPlayer: React.FC<BrandAudioPlayerProps> = ({
  compact = false,
  className = '',
  autoPlay = false,
  onEmeraldSurface = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const statusRef = useRef<PlayerStatus>('idle');
  const mutedRef = useRef(false);
  const mountedRef = useRef(true);
  const triedFallbackUrlRef = useRef(false);
  const autoAttemptedRef = useRef(false);

  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [muted, setMuted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const updateStatus = useCallback((next: PlayerStatus) => {
    statusRef.current = next;
    if (mountedRef.current) {
      setStatus(next);
    }
  }, []);

  const stopSpeechFallback = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakWithBrowserFallback = useCallback(
    (isMuted: boolean): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(BRAND_TRANSCRIPT);
      utterance.rate = 0.98;
      utterance.volume = isMuted ? 0 : 1;
      utterance.onend = () => updateStatus('idle');
      utterance.onerror = () => updateStatus('waiting_gesture');
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [updateStatus]
  );

  const playAudioSync = useCallback(
    (audio: HTMLAudioElement) => {
      audio.volume = 1;
      audio.muted = mutedRef.current;
      const playResult = audio.play();
      if (playResult && typeof playResult.then === 'function') {
        playResult
          .then(() => {
            updateStatus('playing');
          })
          .catch(() => {
            // Browser blocked unmuted autoplay without user gesture; wait cleanly for first tap
            updateStatus('waiting_gesture');
          });
      } else {
        updateStatus('playing');
      }
    },
    [updateStatus]
  );

  // Create and preload the static WAV audio element synchronously on mount
  useEffect(() => {
    mountedRef.current = true;
    triedFallbackUrlRef.current = false;

    const audio = new Audio('/brand-intro.wav');
    audio.preload = 'auto';
    audio.volume = 1;
    audio.muted = mutedRef.current;

    audio.onplaying = () => {
      updateStatus('playing');
    };
    audio.onpause = () => {
      if (mountedRef.current && !audio.ended && statusRef.current === 'playing') {
        updateStatus('paused');
      }
    };
    audio.onended = () => {
      updateStatus('idle');
    };
    audio.onerror = () => {
      if (!triedFallbackUrlRef.current) {
        triedFallbackUrlRef.current = true;
        audio.src = '/api/brand-audio';
        audio.load();
        if (autoPlay) {
          playAudioSync(audio);
        }
        return;
      }
      if (speakWithBrowserFallback(mutedRef.current)) {
        updateStatus('playing');
      } else {
        updateStatus('error');
        if (mountedRef.current) {
          setErrorText('Unable to play voice audio in this browser.');
        }
      }
    };

    audioRef.current = audio;

    // Immediately attempt playback on page entry if autoPlay is enabled
    if (autoPlay && !autoAttemptedRef.current) {
      autoAttemptedRef.current = true;
      playAudioSync(audio);
    }

    return () => {
      mountedRef.current = false;
      audio.onplaying = null;
      audio.onpause = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audioRef.current = null;
      stopSpeechFallback();
    };
  }, [autoPlay, playAudioSync, speakWithBrowserFallback, stopSpeechFallback, updateStatus]);

  // If browser blocked initial autoplay before user gesture, start immediately on the first tap/key anywhere OUTSIDE this button
  useEffect(() => {
    if (status !== 'waiting_gesture') return;

    const resumeOnPageGesture = (event: Event) => {
      const target = event.target;
      // If user clicked our own audio button, let the button's onClick handle it without race conditions
      if (target instanceof Element && target.closest('[data-brand-audio-control]')) {
        return;
      }
      const audio = audioRef.current;
      if (audio) {
        playAudioSync(audio);
      } else if (speakWithBrowserFallback(mutedRef.current)) {
        updateStatus('playing');
      }
    };

    window.addEventListener('pointerdown', resumeOnPageGesture, { capture: true });
    window.addEventListener('keydown', resumeOnPageGesture, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnPageGesture, { capture: true });
      window.removeEventListener('keydown', resumeOnPageGesture, { capture: true });
    };
  }, [playAudioSync, speakWithBrowserFallback, status, updateStatus]);

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    const currentStatus = statusRef.current;

    if (currentStatus === 'playing') {
      if (audio) {
        audio.pause();
      } else {
        stopSpeechFallback();
      }
      updateStatus('paused');
      return;
    }

    setErrorText(null);
    if (audio) {
      if (audio.ended) {
        audio.currentTime = 0;
      }
      playAudioSync(audio);
      return;
    }

    if (speakWithBrowserFallback(mutedRef.current)) {
      updateStatus('playing');
    } else {
      updateStatus('error');
      setErrorText('Voice audio unavailable right now.');
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    } else if (nextMuted) {
      stopSpeechFallback();
      updateStatus('paused');
    }
  };

  const buttonSurfaceClass =
    status === 'waiting_gesture'
      ? 'border-[#0F2F22] bg-[#0F2F22] text-[#F8F6ED] dark:border-[#D4A94E] dark:bg-[#D4A94E] dark:text-[#0A1711] hover:opacity-95'
      : onEmeraldSurface
        ? 'border-[#F8F6ED]/25 bg-[#0A1711]/55 text-[#F8F6ED] hover:bg-[#162E23]'
        : 'border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-[#0F2F22] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23]';

  const secondaryLinkClass = onEmeraldSurface
    ? 'text-[#E8EFE3]/85 hover:text-[#F8F6ED]'
    : 'text-[#5E8066] dark:text-[#8FB89A] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6]';

  const iconAccentClass =
    status === 'waiting_gesture'
      ? 'text-[#D4A94E] dark:text-[#0A1711]'
      : onEmeraldSurface
        ? 'text-[#D4A94E]'
        : 'text-[#0F2F22] dark:text-[#D4A94E]';

  return (
    <div className={`space-y-2.5 ${className}`} data-brand-audio-control="true">
      <div className="inline-flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleTogglePlay}
          disabled={status === 'loading'}
          className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-2 ${buttonSurfaceClass} ${
            compact ? '' : 'shadow-xs'
          }`}
        >
          {status === 'loading' ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : status === 'playing' ? (
            <Pause className={`w-4 h-4 ${iconAccentClass}`} aria-hidden="true" />
          ) : status === 'waiting_gesture' ? (
            <Volume2 className={`w-4 h-4 ${iconAccentClass}`} aria-hidden="true" />
          ) : (
            <Play className={`w-4 h-4 ${iconAccentClass}`} aria-hidden="true" />
          )}
          <span>
            {status === 'loading'
              ? 'Loading voiceover...'
              : status === 'playing'
                ? 'Pause voiceover'
                : status === 'paused'
                  ? 'Resume voiceover'
                  : status === 'waiting_gesture'
                    ? 'Tap anywhere to play sound'
                    : "Hear what we're about"}
          </span>
        </button>

        {(status === 'playing' || status === 'paused') && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute voiceover' : 'Mute voiceover'}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${buttonSurfaceClass}`}
          >
            {muted ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className={`w-4 h-4 ${iconAccentClass}`} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowTranscript((v) => !v)}
          className={`min-h-[44px] px-2.5 text-xs font-medium transition-colors ${secondaryLinkClass}`}
        >
          {showTranscript ? 'Hide transcript' : 'Read transcript'}
        </button>
      </div>

      {showTranscript && (
        <div
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-xs leading-relaxed max-w-md text-left ${
            onEmeraldSurface
              ? 'border-[#F8F6ED]/20 bg-[#0A1711]/75 text-[#F8F6ED]'
              : 'border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-[#17251D] dark:text-[#F4F1E6]'
          }`}
        >
          <p
            className={`font-medium mb-0.5 ${
              onEmeraldSurface ? 'text-[#D4A94E]' : 'text-[#5E8066] dark:text-[#8FB89A]'
            }`}
          >
            Voice Transcript
          </p>
          <p>&ldquo;{BRAND_TRANSCRIPT}&rdquo;</p>
          {errorText && (
            <p className="mt-1.5 text-[#E57D76] font-medium">
              {errorText}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
