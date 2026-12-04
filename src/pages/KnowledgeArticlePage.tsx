import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell.tsx';
import { CinematicExperienceMode } from '../components/knowledge/CinematicExperienceMode.tsx';
import { ListenModeBar } from '../components/knowledge/ListenModeBar.tsx';
import { ReadModeView } from '../components/knowledge/ReadModeView.tsx';
import {
  flattenArticleSegments,
  getKnowledgeArticleBySlug,
  type ArticleMode,
} from '../data/knowledgeArticles.ts';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchSegmentAudioUrl,
  getBrowserVoiceChoices,
  isSpeechSynthesisAvailable,
  STUDIO_VOICE_CHOICES,
  type StudioVoiceId,
  type VoiceChoice,
} from '../lib/knowledgeAudio.ts';

export const KnowledgeArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { savedIds } = useAppStorage();

  const article = useMemo(() => getKnowledgeArticleBySlug(slug), [slug]);
  const flatSegments = useMemo(() => flattenArticleSegments(article), [article]);

  const initialModeParam = searchParams.get('mode');
  const [mode, setMode] = useState<ArticleMode>(() =>
    initialModeParam === 'listen' || initialModeParam === 'cinematic' ? initialModeParam : 'read'
  );

  const [activeSegmentIdx, setActiveSegmentIdx] = useState<number>(0);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number>(0);
  const [readProgressPct, setReadProgressPct] = useState<number>(0);
  const [showReturnTop, setShowReturnTop] = useState<boolean>(false);

  // Audio / Listen State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.95);
  const [muted, setMuted] = useState<boolean>(false);
  const [voiceChoices, setVoiceChoices] = useState<VoiceChoice[]>(STUDIO_VOICE_CHOICES);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(STUDIO_VOICE_CHOICES[0].id);
  const [autoFollowScroll, setAutoFollowScroll] = useState<boolean>(true);
  const [pausedByManualScroll, setPausedByManualScroll] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef<number>(0);
  const programmaticScrollRef = useRef<boolean>(false);
  const isPlayingRef = useRef<boolean>(false);
  isPlayingRef.current = isPlaying;

  const activeSegment = flatSegments[activeSegmentIdx] || flatSegments[0];

  // Populate dynamic browser SpeechSynthesis voices alongside Gemini Studio voices
  useEffect(() => {
    const refreshVoices = () => {
      const browserList = getBrowserVoiceChoices();
      setVoiceChoices([...STUDIO_VOICE_CHOICES, ...browserList]);
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      };
    }
    return undefined;
  }, []);

  // Scroll tracking (reading progress + Return-to-Top visibility + manual scroll detection)
  useEffect(() => {
    const onScroll = () => {
      if (mode === 'cinematic') return;
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadProgressPct(pct);
      setShowReturnTop(scrollTop > 480);

      if (isPlayingRef.current && !programmaticScrollRef.current && autoFollowScroll) {
        setPausedByManualScroll(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [autoFollowScroll, mode]);

  // Passive reading position tracker when NOT actively narrating (maintains continuity across mode switches)
  useEffect(() => {
    if (mode === 'cinematic' || isPlaying) return undefined;

    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-segment-id]'));
    if (nodes.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const segId = entry.target.getAttribute('data-segment-id');
            if (!segId) continue;
            const foundIdx = flatSegments.findIndex((s) => s.segmentId === segId);
            if (foundIdx >= 0) {
              setActiveSegmentIdx(foundIdx);
              setActiveSectionIndex(flatSegments[foundIdx].sectionIndex);
            }
            break;
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 }
    );

    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [flatSegments, isPlaying, mode]);

  const stopAllAudio = useCallback(() => {
    playTokenRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  // Keep HTMLAudioElement volume / speed synced dynamically
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackSpeed;
      audioElRef.current.volume = muted ? 0 : volume;
    }
  }, [muted, playbackSpeed, volume]);

  const scrollToSegmentElement = useCallback((segmentId: string) => {
    const el = document.querySelector<HTMLElement>(`[data-segment-id="${segmentId}"]`);
    if (!el) return;
    programmaticScrollRef.current = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 650);
  }, []);

  // Core playback runner from a specific segment index
  const playSegmentAt = useCallback(
    async (
      idx: number,
      voiceIdOverride?: string,
      speedOverride?: number
    ) => {
      if (idx < 0 || idx >= flatSegments.length) {
        stopAllAudio();
        return;
      }

      const token = ++playTokenRef.current;
      const seg = flatSegments[idx];
      const activeVoiceId = voiceIdOverride || selectedVoiceId;
      const voiceSpec =
        voiceChoices.find((v) => v.id === activeVoiceId) || STUDIO_VOICE_CHOICES[0];
      const activeSpeed = speedOverride ?? playbackSpeed;

      setActiveSegmentIdx(idx);
      setActiveSectionIndex(seg.sectionIndex);
      setAudioError(null);
      setIsPlaying(true);

      if (autoFollowScroll && !pausedByManualScroll && mode !== 'cinematic') {
        scrollToSegmentElement(seg.segmentId);
      }

      // Clean any prior audio before starting this segment
      if (audioElRef.current) {
        audioElRef.current.onended = null;
        audioElRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      const playViaSpeechSynthesis = () => {
        if (!isSpeechSynthesisAvailable()) {
          setAudioError('Voice playback is not supported in this browser without network audio.');
          setIsPlaying(false);
          setIsLoadingAudio(false);
          return;
        }
        const utter = new SpeechSynthesisUtterance(seg.text);
        utter.rate = activeSpeed;
        utter.volume = muted ? 0 : volume;
        if (voiceSpec.engine === 'browser' && voiceSpec.browserVoiceUri) {
          const match = window.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === voiceSpec.browserVoiceUri);
          if (match) utter.voice = match;
        }
        utter.onend = () => {
          if (playTokenRef.current !== token) return;
          if (idx + 1 < flatSegments.length) {
            void playSegmentAt(idx + 1, activeVoiceId, activeSpeed);
          } else {
            stopAllAudio();
          }
        };
        utter.onerror = () => {
          if (playTokenRef.current !== token) return;
          setIsPlaying(false);
          setIsLoadingAudio(false);
        };
        setIsLoadingAudio(false);
        window.speechSynthesis.speak(utter);
      };

      if (voiceSpec.engine === 'gemini' && voiceSpec.geminiVoice) {
        const geminiVoice: StudioVoiceId = voiceSpec.geminiVoice;
        setIsLoadingAudio(true);

        // Preload upcoming paragraph silently so transitions stay crisp
        const nextSeg = flatSegments[idx + 1];
        if (nextSeg) {
          void fetchSegmentAudioUrl(article.slug, geminiVoice, nextSeg.segmentId);
        }

        const audioUrl = await fetchSegmentAudioUrl(
          article.slug,
          geminiVoice,
          seg.segmentId
        );
        if (playTokenRef.current !== token) return;

        if (!audioUrl) {
          // Graceful automatic fallback to device voice synthesis if Gemini TTS is unavailable
          playViaSpeechSynthesis();
          return;
        }

        if (!audioElRef.current) {
          audioElRef.current = new Audio();
        }
        const el = audioElRef.current;
        el.src = audioUrl;
        el.playbackRate = activeSpeed;
        el.volume = muted ? 0 : volume;
        el.onended = () => {
          if (playTokenRef.current !== token) return;
          if (idx + 1 < flatSegments.length) {
            void playSegmentAt(idx + 1, activeVoiceId, activeSpeed);
          } else {
            stopAllAudio();
          }
        };
        el.onerror = () => {
          if (playTokenRef.current !== token) return;
          playViaSpeechSynthesis();
        };

        try {
          await el.play();
          if (playTokenRef.current !== token) {
            el.pause();
            return;
          }
          setIsLoadingAudio(false);
        } catch {
          setIsLoadingAudio(false);
          setAudioError('Tap Play to start audio narration.');
          setIsPlaying(false);
        }
      } else {
        playViaSpeechSynthesis();
      }
    },
    [
      article.slug,
      autoFollowScroll,
      flatSegments,
      mode,
      muted,
      pausedByManualScroll,
      playbackSpeed,
      scrollToSegmentElement,
      selectedVoiceId,
      stopAllAudio,
      voiceChoices,
      volume,
    ]
  );

  const handleSelectMode = useCallback(
    (nextMode: ArticleMode) => {
      setMode(nextMode);
      const nextParams = new URLSearchParams(searchParams);
      if (nextMode === 'read') {
        nextParams.delete('mode');
      } else {
        nextParams.set('mode', nextMode);
      }
      setSearchParams(nextParams, { replace: true });

      if (nextMode === 'listen' && !isPlaying) {
        setPausedByManualScroll(false);
        void playSegmentAt(activeSegmentIdx);
      }
    },
    [activeSegmentIdx, isPlaying, playSegmentAt, searchParams, setSearchParams]
  );

  const handleStartReading = () => {
    const canvas = document.getElementById('article-reading-canvas');
    if (canvas) {
      canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToSection = (sectionId: string, secIdx: number) => {
    setActiveSectionIndex(secIdx);
    const firstSegIdx = flatSegments.findIndex((s) => s.sectionId === sectionId);
    if (firstSegIdx >= 0) {
      setActiveSegmentIdx(firstSegIdx);
      if (isPlaying) {
        setPausedByManualScroll(false);
        void playSegmentAt(firstSegIdx);
        return;
      }
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleListenFromSegment = (segmentId: string) => {
    const idx = flatSegments.findIndex((s) => s.segmentId === segmentId);
    const targetIdx = idx >= 0 ? idx : 0;
    setMode('listen');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('mode', 'listen');
    setSearchParams(nextParams, { replace: true });
    setPausedByManualScroll(false);
    void playSegmentAt(targetIdx);
  };

  const handleTogglePlayPause = () => {
    if (isPlaying) {
      playTokenRef.current += 1;
      if (audioElRef.current) audioElRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      setIsLoadingAudio(false);
    } else {
      const el = audioElRef.current;
      if (el && el.src && !el.ended && el.paused && el.currentTime > 0 && !selectedVoiceId.startsWith('browser:')) {
        setIsPlaying(true);
        void el.play().catch(() => {
          void playSegmentAt(activeSegmentIdx);
        });
      } else {
        void playSegmentAt(activeSegmentIdx);
      }
    }
  };

  const handlePrevSection = () => {
    const prevSec = Math.max(0, activeSectionIndex - 1);
    const targetSection = article.sections[prevSec];
    const targetIdx = flatSegments.findIndex((s) => s.sectionId === targetSection.id);
    if (targetIdx >= 0) {
      setPausedByManualScroll(false);
      if (isPlaying) {
        void playSegmentAt(targetIdx);
      } else {
        setActiveSegmentIdx(targetIdx);
        setActiveSectionIndex(prevSec);
        scrollToSegmentElement(flatSegments[targetIdx].segmentId);
      }
    }
  };

  const handleNextSection = () => {
    const nextSec = Math.min(article.sections.length - 1, activeSectionIndex + 1);
    const targetSection = article.sections[nextSec];
    const targetIdx = flatSegments.findIndex((s) => s.sectionId === targetSection.id);
    if (targetIdx >= 0) {
      setPausedByManualScroll(false);
      if (isPlaying) {
        void playSegmentAt(targetIdx);
      } else {
        setActiveSegmentIdx(targetIdx);
        setActiveSectionIndex(nextSec);
        scrollToSegmentElement(flatSegments[targetIdx].segmentId);
      }
    }
  };

  const handleChangeVoice = (nextVoiceId: string) => {
    setSelectedVoiceId(nextVoiceId);
    if (isPlaying) {
      void playSegmentAt(activeSegmentIdx, nextVoiceId);
    }
  };

  const handleChangeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioElRef.current) {
      audioElRef.current.playbackRate = speed;
    }
    if (isPlaying && selectedVoiceId.startsWith('browser:')) {
      void playSegmentAt(activeSegmentIdx, selectedVoiceId, speed);
    }
  };

  const handleExitCinematicToRead = (sectionIdx: number, segId: string) => {
    setActiveSectionIndex(sectionIdx);
    const foundIdx = flatSegments.findIndex((s) => s.segmentId === segId);
    if (foundIdx >= 0) {
      setActiveSegmentIdx(foundIdx);
    }
    setMode('read');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('mode');
    setSearchParams(nextParams, { replace: true });

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        scrollToSegmentElement(segId);
      }, 60);
    });
  };

  const handleSwitchCinematicToListen = (sectionIdx: number, segId: string) => {
    setActiveSectionIndex(sectionIdx);
    const foundIdx = flatSegments.findIndex((s) => s.segmentId === segId);
    const targetIdx = foundIdx >= 0 ? foundIdx : 0;
    setActiveSegmentIdx(targetIdx);
    setMode('listen');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('mode', 'listen');
    setSearchParams(nextParams, { replace: true });
    setPausedByManualScroll(false);

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        scrollToSegmentElement(segId);
        void playSegmentAt(targetIdx);
      }, 60);
    });
  };

  return (
    <AppShell pageTitle="Knowledge Hub" savedCount={savedIds.length}>
      {mode === 'cinematic' ? (
        <CinematicExperienceMode
          article={article}
          initialSectionIndex={activeSectionIndex}
          isPlayingNarration={isPlaying}
          onToggleNarrationForScene={(segId) => {
            if (isPlaying) {
              stopAllAudio();
            } else {
              const idx = flatSegments.findIndex((s) => s.segmentId === segId);
              void playSegmentAt(idx >= 0 ? idx : 0);
            }
          }}
          onSceneFocusChange={(secIdx, segId) => {
            setActiveSectionIndex(secIdx);
            const foundIdx = flatSegments.findIndex((s) => s.segmentId === segId);
            if (foundIdx >= 0) setActiveSegmentIdx(foundIdx);
          }}
          onExitToRead={handleExitCinematicToRead}
          onSwitchToListen={handleSwitchCinematicToListen}
        />
      ) : (
        <>
          <ReadModeView
            article={article}
            activeMode={mode}
            onSelectMode={handleSelectMode}
            activeSectionIndex={activeSectionIndex}
            activeSegmentId={activeSegment.segmentId}
            isPlayingAudio={isPlaying}
            readProgressPct={readProgressPct}
            onStartReading={handleStartReading}
            onJumpToSection={handleJumpToSection}
            onListenFromSegment={handleListenFromSegment}
            showReturnTop={showReturnTop}
            onReturnTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          />

          {mode === 'listen' && (
            <ListenModeBar
              isPlaying={isPlaying}
              isLoadingAudio={isLoadingAudio}
              currentSectionTitle={activeSegment.sectionShortTitle}
              currentSectionIndex={activeSectionIndex}
              totalSections={article.sections.length}
              currentSegmentIndex={activeSegmentIdx}
              totalSegments={flatSegments.length}
              playbackSpeed={playbackSpeed}
              onChangeSpeed={handleChangeSpeed}
              volume={volume}
              muted={muted}
              onChangeVolume={(v) => {
                setVolume(v);
                if (v > 0 && muted) setMuted(false);
              }}
              onToggleMute={() => setMuted((prev) => !prev)}
              selectedVoiceId={selectedVoiceId}
              voiceChoices={voiceChoices}
              onSelectVoice={handleChangeVoice}
              autoFollowScroll={autoFollowScroll}
              pausedByManualScroll={pausedByManualScroll}
              onToggleAutoFollow={() => {
                setAutoFollowScroll((prev) => !prev);
                setPausedByManualScroll(false);
              }}
              onJumpToActiveParagraph={() => {
                setPausedByManualScroll(false);
                scrollToSegmentElement(activeSegment.segmentId);
              }}
              onTogglePlayPause={handleTogglePlayPause}
              onStop={stopAllAudio}
              onPrevSection={handlePrevSection}
              onNextSection={handleNextSection}
              onCloseListenMode={() => {
                stopAllAudio();
                handleSelectMode('read');
              }}
              audioError={audioError}
            />
          )}
        </>
      )}
    </AppShell>
  );
};
