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
import { christmasMusic } from '../lib/christmasMusic.ts';
import { primeHtmlAudioElement } from '../lib/iosExport.ts';
import {
  AUTO_ENSEMBLE_VOICE_ID,
  documentaryAtmosphere,
  fetchSegmentAudioUrl,
  getBrowserVoiceChoices,
  isSpeechSynthesisAvailable,
  pickMatchingBrowserVoice,
  resolveEnsembleVoice,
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
  const [ambientMuted, setAmbientMuted] = useState<boolean>(() => documentaryAtmosphere.isMuted());
  const [voiceChoices, setVoiceChoices] = useState<VoiceChoice[]>(STUDIO_VOICE_CHOICES);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(AUTO_ENSEMBLE_VOICE_ID);
  const [activeVoiceName, setActiveVoiceName] = useState<string>('Zephyr');
  const [autoFollowScroll, setAutoFollowScroll] = useState<boolean>(true);
  const [pausedByManualScroll, setPausedByManualScroll] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [speechCharIndex, setSpeechCharIndex] = useState<number>(0);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef<number>(0);
  const speechTrackerTimerRef = useRef<number | null>(null);
  const lastAudioMetricsRef = useRef<{ segmentText: string; token: number }>({
    segmentText: '',
    token: 0,
  });
  const lastSpokenVoiceRef = useRef<string | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  isPlayingRef.current = isPlaying;

  // Sync mode when navigating directly to ?mode=cinematic or ?mode=listen via nav links
  useEffect(() => {
    const param = searchParams.get('mode');
    if (param === 'cinematic' || param === 'listen') {
      setMode(param);
    } else if (param === null) {
      setMode('read');
    }
  }, [searchParams]);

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

  // Manage Knowledge Hub minimal background soundscape & coordinate cleanly with Christmas beat
  useEffect(() => {
    documentaryAtmosphere.setMuted(ambientMuted);
    if (mode === 'cinematic') {
      documentaryAtmosphere.startAmbient();
    }

    const unlockAmbient = () => {
      documentaryAtmosphere.unlock();
    };
    window.addEventListener('pointerdown', unlockAmbient, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAmbient, { once: true, passive: true });
    window.addEventListener('click', unlockAmbient, { once: true, passive: true });
    window.addEventListener('keydown', unlockAmbient, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAmbient);
      window.removeEventListener('touchstart', unlockAmbient);
      window.removeEventListener('click', unlockAmbient);
      window.removeEventListener('keydown', unlockAmbient);
      documentaryAtmosphere.stopAmbient();
      christmasMusic.setSuppressedByOtherAudio(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === 'cinematic') {
      documentaryAtmosphere.startAmbient();
    } else if (!isPlaying) {
      documentaryAtmosphere.stopAmbient();
    }
    christmasMusic.setSuppressedByOtherAudio(mode === 'cinematic' || isPlaying);
  }, [isPlaying, mode]);

  useEffect(() => {
    documentaryAtmosphere.setMuted(ambientMuted);
  }, [ambientMuted]);

  useEffect(() => {
    documentaryAtmosphere.setNarrationActive(isPlaying);
  }, [isPlaying]);

  // Scroll tracking (reading progress + scroll-reactive musical shimmer + Return-to-Top)
  useEffect(() => {
    const onScroll = () => {
      if (mode === 'cinematic') return;
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadProgressPct(pct);
      setShowReturnTop(scrollTop > 480);

      if (scrollTop > 12) {
        documentaryAtmosphere.notifyScrollActivity(pct / 100);
      }
    };

    const onUserScrollIntent = () => {
      if (mode !== 'cinematic' && isPlayingRef.current && autoFollowScroll) {
        setPausedByManualScroll(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('touchmove', onUserScrollIntent, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onUserScrollIntent);
      window.removeEventListener('touchmove', onUserScrollIntent);
    };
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

  const clearSpeechTracker = useCallback(() => {
    if (speechTrackerTimerRef.current !== null) {
      window.clearInterval(speechTrackerTimerRef.current);
      speechTrackerTimerRef.current = null;
    }
  }, []);

  const ensureAudioPrimed = useCallback(() => {
    audioElRef.current = primeHtmlAudioElement(audioElRef.current);
  }, []);

  const startHtmlAudioTracker = useCallback(
    (el: HTMLAudioElement, segmentText: string, token: number) => {
      clearSpeechTracker();
      lastAudioMetricsRef.current = { segmentText, token };
      speechTrackerTimerRef.current = window.setInterval(() => {
        if (playTokenRef.current !== token) {
          clearSpeechTracker();
          return;
        }
        if (el.paused || el.ended) return;
        const duration = el.duration;
        if (Number.isFinite(duration) && duration > 0) {
          const ratio = Math.max(0, Math.min(0.995, el.currentTime / duration));
          setSpeechCharIndex(Math.floor(ratio * segmentText.length));
        }
      }, 55);
    },
    [clearSpeechTracker]
  );

  const stopAllAudio = useCallback(() => {
    playTokenRef.current += 1;
    clearSpeechTracker();
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechCharIndex(0);
    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, [clearSpeechTracker]);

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
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      clearSpeechTracker();
      const seg = flatSegments[idx];
      const activeVoiceId = voiceIdOverride || selectedVoiceId;
      const voiceSpec =
        voiceChoices.find((v) => v.id === activeVoiceId) || STUDIO_VOICE_CHOICES[0];
      const activeSpeed = speedOverride ?? playbackSpeed;

      setActiveSegmentIdx(idx);
      setActiveSectionIndex(seg.sectionIndex);
      setSpeechCharIndex(0);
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

      documentaryAtmosphere.unlock();
      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      audioElRef.current.setAttribute('playsinline', '');
      (audioElRef.current as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audioElRef.current.muted = muted;
      audioElRef.current.volume = muted ? 0 : volume;

      const playViaSpeechSynthesis = () => {
        if (!isSpeechSynthesisAvailable()) {
          setAudioError('Voice playback is not supported in this browser without network audio.');
          setIsPlaying(false);
          setIsLoadingAudio(false);
          return;
        }
        const resolvedName = resolveEnsembleVoice(
          seg.sectionIndex,
          seg.segmentId === 's4-p24'
        );
        const chapterVoiceId: StudioVoiceId =
          voiceSpec.engine === 'gemini' && voiceSpec.geminiVoice
            ? voiceSpec.geminiVoice
            : resolvedName;

        setActiveVoiceName(
          voiceSpec.engine === 'browser'
            ? voiceSpec.label.replace('Device Voice · ', '')
            : chapterVoiceId
        );
        const utter = new SpeechSynthesisUtterance(seg.text);
        utter.rate = activeSpeed;
        utter.volume = muted ? 0 : volume;
        if (voiceSpec.engine === 'browser' && voiceSpec.browserVoiceUri) {
          const match = window.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === voiceSpec.browserVoiceUri);
          if (match) utter.voice = match;
        } else {
          const matched = pickMatchingBrowserVoice(chapterVoiceId);
          if (matched.voice) {
            utter.voice = matched.voice;
            utter.lang = matched.voice.lang;
          }
          utter.pitch = matched.pitch;
        }

        // Hybrid real-time highlight cursor: prefers native SpeechSynthesis onboundary,
        // seamlessly backed by calibrated speech-rate pacing where voices omit onboundary.
        let boundaryDriven = false;
        let startedAtMs = 0;
        const estDurationMs = Math.max(
          1100,
          (seg.text.length / (14.4 * Math.max(0.6, activeSpeed))) * 1000
        );

        utter.onstart = () => {
          if (playTokenRef.current !== token) return;
          startedAtMs = performance.now();
          clearSpeechTracker();
          speechTrackerTimerRef.current = window.setInterval(() => {
            if (playTokenRef.current !== token) {
              clearSpeechTracker();
              return;
            }
            if (boundaryDriven) return;
            const elapsed = performance.now() - startedAtMs;
            const ratio = Math.max(0, Math.min(0.98, elapsed / estDurationMs));
            setSpeechCharIndex(Math.floor(ratio * seg.text.length));
          }, 55);
        };

        utter.onboundary = (event) => {
          if (playTokenRef.current !== token) return;
          if (typeof event.charIndex === 'number') {
            boundaryDriven = true;
            setSpeechCharIndex(event.charIndex);
          }
        };

        utter.onend = () => {
          if (playTokenRef.current !== token) return;
          clearSpeechTracker();
          setSpeechCharIndex(seg.text.length);
          if (idx + 1 < flatSegments.length) {
            void playSegmentAt(idx + 1, activeVoiceId, activeSpeed);
          } else {
            stopAllAudio();
          }
        };
        utter.onerror = () => {
          if (playTokenRef.current !== token) return;
          clearSpeechTracker();
          setIsPlaying(false);
          setIsLoadingAudio(false);
        };
        setIsLoadingAudio(false);
        window.speechSynthesis.speak(utter);
      };

      const resolvedStudioVoice: StudioVoiceId | null =
        voiceSpec.engine === 'auto'
          ? resolveEnsembleVoice(seg.sectionIndex, seg.segmentId === 's4-p24')
          : voiceSpec.engine === 'gemini' && voiceSpec.geminiVoice
            ? voiceSpec.geminiVoice
            : null;

      if (resolvedStudioVoice) {
        if (lastSpokenVoiceRef.current && lastSpokenVoiceRef.current !== resolvedStudioVoice) {
          documentaryAtmosphere.playChapterPulse(seg.sectionIndex);
        }
        lastSpokenVoiceRef.current = resolvedStudioVoice;
        setActiveVoiceName(resolvedStudioVoice);
        setIsLoadingAudio(true);

        // Preload upcoming paragraph cleanly with the next paragraph's resolved voice
        const nextSeg = flatSegments[idx + 1];
        if (nextSeg) {
          const nextVoice =
            voiceSpec.engine === 'auto'
              ? resolveEnsembleVoice(nextSeg.sectionIndex, nextSeg.segmentId === 's4-p24')
              : resolvedStudioVoice;
          void fetchSegmentAudioUrl(article.slug, nextVoice, nextSeg.segmentId);
        }

        const audioUrl = await fetchSegmentAudioUrl(
          article.slug,
          resolvedStudioVoice,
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
        el.setAttribute('playsinline', '');
        (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
        el.src = audioUrl;
        el.playbackRate = activeSpeed;
        el.muted = muted;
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
          startHtmlAudioTracker(el, seg.text, token);
        } catch (err) {
          if (playTokenRef.current !== token) return;
          if (err instanceof DOMException && err.name === 'NotAllowedError') {
            setIsLoadingAudio(false);
            setAudioError('Tap Play to start audio narration.');
            setIsPlaying(false);
          } else {
            playViaSpeechSynthesis();
          }
        }
      } else {
        playViaSpeechSynthesis();
      }
    },
    [
      article.slug,
      autoFollowScroll,
      clearSpeechTracker,
      flatSegments,
      mode,
      muted,
      pausedByManualScroll,
      playbackSpeed,
      scrollToSegmentElement,
      selectedVoiceId,
      startHtmlAudioTracker,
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
        ensureAudioPrimed();
        setPausedByManualScroll(false);
        void playSegmentAt(activeSegmentIdx);
      }
    },
    [activeSegmentIdx, ensureAudioPrimed, isPlaying, playSegmentAt, searchParams, setSearchParams]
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
        ensureAudioPrimed();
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
    ensureAudioPrimed();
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
      clearSpeechTracker();
      if (audioElRef.current) audioElRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      setIsLoadingAudio(false);
    } else {
      ensureAudioPrimed();
      const el = audioElRef.current;
      if (el && el.src && !el.ended && el.paused && el.currentTime > 0 && !selectedVoiceId.startsWith('browser:')) {
        const resumeToken = ++playTokenRef.current;
        el.muted = muted;
        el.volume = muted ? 0 : volume;
        setIsPlaying(true);
        startHtmlAudioTracker(el, activeSegment.text, resumeToken);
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
    ensureAudioPrimed();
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

  const handleToggleAmbientMute = useCallback(() => {
    documentaryAtmosphere.unlock();
    setAmbientMuted((prev) => {
      const next = !prev;
      documentaryAtmosphere.setMuted(next);
      return next;
    });
  }, []);

  const handleSceneFocusChange = useCallback(
    (secIdx: number, segId: string) => {
      setActiveSectionIndex(secIdx);
      if (!isPlayingRef.current) {
        const foundIdx = flatSegments.findIndex((s) => s.segmentId === segId);
        if (foundIdx >= 0) setActiveSegmentIdx(foundIdx);
      }
    },
    [flatSegments]
  );

  return (
    <AppShell pageTitle="Knowledge Hub" savedCount={savedIds.length}>
      {mode === 'cinematic' ? (
        <CinematicExperienceMode
          article={article}
          initialSectionIndex={activeSectionIndex}
          isPlayingNarration={isPlaying}
          activeSegmentId={activeSegment.segmentId}
          activeSegmentText={activeSegment.text}
          activeNarrationSectionIndex={activeSegment.sectionIndex}
          speechCharIndex={speechCharIndex}
          ambientMuted={ambientMuted}
          onToggleAmbientMute={handleToggleAmbientMute}
          activeVoiceName={activeVoiceName}
          onToggleNarrationForScene={(segId, targetSectionIdx) => {
            const isSameChapterPlaying =
              isPlaying &&
              (targetSectionIdx !== undefined
                ? activeSegment.sectionIndex === targetSectionIdx
                : activeSegment.segmentId === segId);
            if (isSameChapterPlaying) {
              stopAllAudio();
            } else {
              ensureAudioPrimed();
              const idx = flatSegments.findIndex((s) => s.segmentId === segId);
              void playSegmentAt(idx >= 0 ? idx : 0);
            }
          }}
          onPlaySegmentById={(segId) => {
            ensureAudioPrimed();
            const idx = flatSegments.findIndex((s) => s.segmentId === segId);
            if (idx >= 0) {
              void playSegmentAt(idx);
            }
          }}
          onTogglePlayPause={handleTogglePlayPause}
          onPrevSection={handlePrevSection}
          onNextSection={handleNextSection}
          onSceneFocusChange={handleSceneFocusChange}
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
            speechCharIndex={speechCharIndex}
            activeVoiceName={activeVoiceName}
            autoFollowScroll={autoFollowScroll && !pausedByManualScroll}
            isPlayingAudio={isPlaying}
            onTogglePlayPause={handleTogglePlayPause}
            readProgressPct={readProgressPct}
            ambientMuted={ambientMuted}
            onToggleAmbientMute={handleToggleAmbientMute}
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
              activeSegmentText={activeSegment.text}
              speechCharIndex={speechCharIndex}
              activeVoiceName={activeVoiceName}
              playbackSpeed={playbackSpeed}
              onChangeSpeed={handleChangeSpeed}
              volume={volume}
              muted={muted}
              onChangeVolume={(v) => {
                setVolume(v);
                if (v > 0 && muted) setMuted(false);
              }}
              onToggleMute={() => setMuted((prev) => !prev)}
              ambientMuted={ambientMuted}
              onToggleAmbientMute={handleToggleAmbientMute}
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
