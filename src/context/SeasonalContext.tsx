import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSeasonalShowcase, type SeasonalShowcaseResponse } from '../lib/api.ts';
import { christmasMusic, type ChristmasTrackSummary } from '../lib/christmasMusic.ts';
import { INITIAL_SEASONAL_CONFIG } from '../server/seedData.ts';
import type { Opportunity, SeasonalConfig } from '../shared/types.ts';

interface SeasonalContextValue {
  config: SeasonalConfig;
  santasPicks: Opportunity[];
  decemberEvents: Opportunity[];
  loading: boolean;
  refreshSeasonal: () => Promise<void>;
  christmasMusicEnabled: boolean;
  christmasMusicPlaying: boolean;
  currentChristmasTrack: ChristmasTrackSummary;
  christmasPlaylist: ChristmasTrackSummary[];
  toggleChristmasMusic: () => void;
  setChristmasMusicEnabled: (enabled: boolean) => void;
  nextChristmasTrack: () => void;
  selectChristmasTrack: (index: number) => void;
}

const DEFAULT_VALUE: SeasonalContextValue = {
  config: INITIAL_SEASONAL_CONFIG,
  santasPicks: [],
  decemberEvents: [],
  loading: false,
  refreshSeasonal: async () => {},
  christmasMusicEnabled: true,
  christmasMusicPlaying: false,
  currentChristmasTrack: christmasMusic.getCurrentTrack(),
  christmasPlaylist: christmasMusic.getPlaylist(),
  toggleChristmasMusic: () => {},
  setChristmasMusicEnabled: () => {},
  nextChristmasTrack: () => {},
  selectChristmasTrack: () => {},
};

const SeasonalContext = createContext<SeasonalContextValue | null>(null);

export const SeasonalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<SeasonalShowcaseResponse>({
    config: INITIAL_SEASONAL_CONFIG,
    santasPicks: [],
    decemberEvents: [],
  });
  const [loading, setLoading] = useState(true);
  const [christmasMusicEnabled, setChristmasMusicEnabledState] = useState<boolean>(() =>
    christmasMusic.isUserEnabled()
  );
  const [christmasMusicPlaying, setChristmasMusicPlaying] = useState<boolean>(() =>
    christmasMusic.isActivelyPlaying()
  );
  const [currentChristmasTrack, setCurrentChristmasTrack] = useState<ChristmasTrackSummary>(() =>
    christmasMusic.getCurrentTrack()
  );
  const christmasPlaylist = useMemo(() => christmasMusic.getPlaylist(), []);

  const refreshSeasonal = useCallback(async () => {
    try {
      const res = await fetchSeasonalShowcase();
      setData(res);
    } catch {
      // Retain existing state if transient network error occurs
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSeasonal();
    const onRefresh = () => {
      void refreshSeasonal();
    };
    window.addEventListener('btc:seasonal-updated', onRefresh);
    window.addEventListener('btc:opportunities-updated', onRefresh);
    return () => {
      window.removeEventListener('btc:seasonal-updated', onRefresh);
      window.removeEventListener('btc:opportunities-updated', onRefresh);
    };
  }, [refreshSeasonal]);

  useEffect(() => {
    christmasMusic.setSeasonalActive(data.config.december_mode_enabled);
  }, [data.config.december_mode_enabled]);

  useEffect(() => {
    const syncState = () => {
      const nextEnabled = christmasMusic.isUserEnabled();
      const nextPlaying = christmasMusic.isActivelyPlaying();
      const nextTrack = christmasMusic.getCurrentTrack();
      setChristmasMusicEnabledState((prev) => (prev === nextEnabled ? prev : nextEnabled));
      setChristmasMusicPlaying((prev) => (prev === nextPlaying ? prev : nextPlaying));
      setCurrentChristmasTrack((prev) =>
        prev.id === nextTrack.id &&
        prev.index === nextTrack.index &&
        prev.total === nextTrack.total
          ? prev
          : nextTrack
      );
    };
    const unsubscribe = christmasMusic.subscribe(syncState);

    // Attempt immediate autoplay if browser allows it; otherwise unlock on earliest interaction anywhere
    void christmasMusic.unlockAndStart().then((started) => {
      syncState();
      if (started) return;
    });

    const onGestureUnlock = async () => {
      const ok = await christmasMusic.unlockAndStart();
      syncState();
      if (ok) {
        window.removeEventListener('pointerdown', onGestureUnlock);
        window.removeEventListener('touchstart', onGestureUnlock);
        window.removeEventListener('touchend', onGestureUnlock);
        window.removeEventListener('click', onGestureUnlock);
        window.removeEventListener('keydown', onGestureUnlock);
      }
    };
    window.addEventListener('pointerdown', onGestureUnlock, { passive: true });
    window.addEventListener('touchstart', onGestureUnlock, { passive: true });
    window.addEventListener('touchend', onGestureUnlock, { passive: true });
    window.addEventListener('click', onGestureUnlock, { passive: true });
    window.addEventListener('keydown', onGestureUnlock, { passive: true });

    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', onGestureUnlock);
      window.removeEventListener('touchstart', onGestureUnlock);
      window.removeEventListener('touchend', onGestureUnlock);
      window.removeEventListener('click', onGestureUnlock);
      window.removeEventListener('keydown', onGestureUnlock);
    };
  }, []);

  const setChristmasMusicEnabled = useCallback((enabled: boolean) => {
    const next = christmasMusic.setEnabled(enabled);
    setChristmasMusicEnabledState(next);
    if (next) {
      void christmasMusic.unlockAndStart().then(() => {
        setChristmasMusicPlaying(christmasMusic.isActivelyPlaying());
      });
    } else {
      setChristmasMusicPlaying(false);
    }
    setCurrentChristmasTrack(christmasMusic.getCurrentTrack());
  }, []);

  const toggleChristmasMusic = useCallback(() => {
    setChristmasMusicEnabled(!christmasMusic.isUserEnabled());
  }, [setChristmasMusicEnabled]);

  const nextChristmasTrack = useCallback(() => {
    void christmasMusic.unlockAndStart().then(() => {
      const next = christmasMusic.nextTrack();
      setCurrentChristmasTrack(next);
      setChristmasMusicPlaying(christmasMusic.isActivelyPlaying());
    });
  }, []);

  const selectChristmasTrack = useCallback((index: number) => {
    void christmasMusic.unlockAndStart().then(() => {
      const next = christmasMusic.selectTrack(index);
      setChristmasMusicEnabledState(christmasMusic.isUserEnabled());
      setCurrentChristmasTrack(next);
      setChristmasMusicPlaying(christmasMusic.isActivelyPlaying());
    });
  }, []);

  const contextValue = useMemo<SeasonalContextValue>(
    () => ({
      config: data.config,
      santasPicks: data.santasPicks,
      decemberEvents: data.decemberEvents,
      loading,
      refreshSeasonal,
      christmasMusicEnabled,
      christmasMusicPlaying,
      currentChristmasTrack,
      christmasPlaylist,
      toggleChristmasMusic,
      setChristmasMusicEnabled,
      nextChristmasTrack,
      selectChristmasTrack,
    }),
    [
      data.config,
      data.santasPicks,
      data.decemberEvents,
      loading,
      refreshSeasonal,
      christmasMusicEnabled,
      christmasMusicPlaying,
      currentChristmasTrack,
      christmasPlaylist,
      toggleChristmasMusic,
      setChristmasMusicEnabled,
      nextChristmasTrack,
      selectChristmasTrack,
    ]
  );

  return (
    <SeasonalContext.Provider value={contextValue}>
      {children}
    </SeasonalContext.Provider>
  );
};

export function useSeasonal(): SeasonalContextValue {
  return useContext(SeasonalContext) ?? DEFAULT_VALUE;
}

export function useOptionalSeasonalConfig(): SeasonalConfig | null {
  return useContext(SeasonalContext)?.config ?? null;
}
