import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2, VolumeX } from 'lucide-react';

export const BRAND_TRANSCRIPT =
  'Beyond the Classroom. Discover opportunities, explore what interests you, and take your next step beyond lectures.';

type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

interface BrandAudioPlayerProps {
  compact?: boolean;
  className?: string;
  autoPlay?: boolean;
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
      utterance.onerror = () => updateStatus('idle');
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [updateStatus]
  );

  const playAudio = useCallback(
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
            updateStatus('idle');
          });
      } else {
        updateStatus('playing');
      }
    },
    [updateStatus]
  );

  useEffect(() => {
    mountedRef.current = true;
    triedFallbackUrlRef.current = false;

    const audio = new Audio('/brand-intro.wav');
    audio.setAttribute('playsinline', '');
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    audio.preload = 'metadata';
    audio.volume = 1;
    audio.muted = mutedRef.current;

    audio.onplaying = () => updateStatus('playing');
    audio.onpause = () => {
      if (mountedRef.current && !audio.ended && statusRef.current === 'playing') {
        updateStatus('paused');
      }
    };
    audio.onended = () => updateStatus('idle');
    audio.onerror = () => {
      if (!triedFallbackUrlRef.current) {
        triedFallbackUrlRef.current = true;
        audio.src = '/api/brand-audio';
        audio.load();
        return;
      }
      audioRef.current = null;
      if (statusRef.current === 'loading') {
        if (speakWithBrowserFallback(mutedRef.current)) {
          updateStatus('playing');
          return;
        }
      }
      updateStatus('idle');
    };

    audioRef.current = audio;

    if (autoPlay) {
      playAudio(audio);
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
  }, [autoPlay, playAudio, stopSpeechFallback, updateStatus]);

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
      playAudio(audio);
      return;
    }

    if (speakWithBrowserFallback(mutedRef.current)) {
      updateStatus('playing');
    } else {
      updateStatus('error');
      setErrorText('Voice audio unavailable in this browser.');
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

  const buttonSurfaceClass = onEmeraldSurface
    ? 'border-[#F7EFE6]/25 bg-[#102C25]/70 text-[#F7EFE6] hover:bg-[#173D32]'
    : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#173D32] dark:text-[#F4EFE7] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128]';

  const secondaryLinkClass = onEmeraldSurface
    ? 'text-[#DCE6DA]/85 hover:text-[#F7EFE6]'
    : 'text-[#747C75] dark:text-[#A6B5AC] hover:text-[#173D32] dark:hover:text-[#F4EFE7]';

  const iconAccentClass = onEmeraldSurface
    ? 'text-[#D8C39E]'
    : 'text-[#173D32] dark:text-[#D8C39E]';

  return (
    <div className={`space-y-2 ${className}`} data-brand-audio-control="true">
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
          ) : (
            <Play className={`w-4 h-4 ${iconAccentClass}`} aria-hidden="true" />
          )}
          <span>
            {status === 'loading'
              ? 'Loading audio...'
              : status === 'playing'
                ? 'Pause voiceover'
                : status === 'paused'
                  ? 'Resume voiceover'
                  : 'Listen to intro'}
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
          {showTranscript ? 'Hide transcript' : 'Transcript'}
        </button>
      </div>

      {showTranscript && (
        <div
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-xs leading-relaxed max-w-md text-left ${
            onEmeraldSurface
              ? 'border-[#F7EFE6]/20 bg-[#102C25]/85 text-[#F7EFE6]'
              : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7]'
          }`}
        >
          <p
            className={`font-medium mb-0.5 ${
              onEmeraldSurface ? 'text-[#D8C39E]' : 'text-[#173D32] dark:text-[#D8C39E]'
            }`}
          >
            Voice Transcript
          </p>
          <p>&ldquo;{BRAND_TRANSCRIPT}&rdquo;</p>
          {errorText && (
            <p className="mt-1.5 text-[#B44842] dark:text-[#E57D76] font-medium">
              {errorText}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
