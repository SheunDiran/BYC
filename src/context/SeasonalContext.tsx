import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchSeasonalShowcase, type SeasonalShowcaseResponse } from '../lib/api.ts';
import { christmasMusic } from '../lib/christmasMusic.ts';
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
  toggleChristmasMusic: () => void;
}

const DEFAULT_VALUE: SeasonalContextValue = {
  config: INITIAL_SEASONAL_CONFIG,
  santasPicks: [],
  decemberEvents: [],
  loading: false,
  refreshSeasonal: async () => {},
  christmasMusicEnabled: true,
  christmasMusicPlaying: false,
  toggleChristmasMusic: () => {},
};

const SeasonalContext = createContext<SeasonalContextValue | null>(null);

export const SeasonalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<SeasonalShowcaseResponse>({
    config: INITIAL_SEASONAL_CONFIG,
    santasPicks: [],
    decemberEvents: [],
  });
  const [loading, setLoading] = useState(true);
  const [christmasMusicEnabled, setChristmasMusicEnabled] = useState<boolean>(() =>
    christmasMusic.isUserEnabled()
  );
  const [christmasMusicPlaying, setChristmasMusicPlaying] = useState<boolean>(() =>
    christmasMusic.isActivelyPlaying()
  );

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
      setChristmasMusicEnabled(christmasMusic.isUserEnabled());
      setChristmasMusicPlaying(christmasMusic.isActivelyPlaying());
    };
    const unsubscribe = christmasMusic.subscribe(syncState);

    const onGestureUnlock = async () => {
      const ok = await christmasMusic.unlockAndStart();
      syncState();
      if (ok) {
        window.removeEventListener('pointerdown', onGestureUnlock);
        window.removeEventListener('touchstart', onGestureUnlock);
        window.removeEventListener('click', onGestureUnlock);
        window.removeEventListener('keydown', onGestureUnlock);
      }
    };
    window.addEventListener('pointerdown', onGestureUnlock, { passive: true });
    window.addEventListener('touchstart', onGestureUnlock, { passive: true });
    window.addEventListener('click', onGestureUnlock, { passive: true });
    window.addEventListener('keydown', onGestureUnlock, { passive: true });

    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', onGestureUnlock);
      window.removeEventListener('touchstart', onGestureUnlock);
      window.removeEventListener('click', onGestureUnlock);
      window.removeEventListener('keydown', onGestureUnlock);
    };
  }, []);

  const toggleChristmasMusic = useCallback(() => {
    const next = christmasMusic.toggle();
    setChristmasMusicEnabled(next);
    setChristmasMusicPlaying(christmasMusic.isActivelyPlaying());
  }, []);

  return (
    <SeasonalContext.Provider
      value={{
        config: data.config,
        santasPicks: data.santasPicks,
        decemberEvents: data.decemberEvents,
        loading,
        refreshSeasonal,
        christmasMusicEnabled,
        christmasMusicPlaying,
        toggleChristmasMusic,
      }}
    >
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

