import React, { useMemo } from 'react';
import { Gift, Snowflake, Sparkles, Star } from 'lucide-react';
import { useOptionalSeasonalConfig } from '../context/SeasonalContext.tsx';

export type SnowfallVariant = 'curtain' | 'winter-wonderland' | 'ambient';

interface ChristmasSnowfallProps {
  variant?: SnowfallVariant;
  forceShow?: boolean;
  className?: string;
}

interface FlakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  swayPx: number;
  kind: 'dot' | 'crystal' | 'gold-dot';
}

interface FloatingIconSpec {
  id: number;
  leftPct: number;
  topPct: number;
  durationSec: number;
  delaySec: number;
  kind: 'snowflake' | 'star' | 'gift' | 'holly';
  toneClass: string;
}

// Deterministic pseudo-random helper so particles never flicker across React re-renders
function seeded(idx: number, salt: number): number {
  const x = Math.sin(idx * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const ChristmasSnowfall: React.FC<ChristmasSnowfallProps> = ({
  variant = 'ambient',
  forceShow = false,
  className = '',
}) => {
  const seasonalConfig = useOptionalSeasonalConfig();
  const isEnabled = forceShow || (seasonalConfig?.december_mode_enabled ?? true);

  const flakes = useMemo<FlakeSpec[]>(() => {
    const count = variant === 'winter-wonderland' ? 38 : variant === 'curtain' ? 28 : 20;
    return Array.from({ length: count }, (_, i) => {
      const r1 = seeded(i + 1, 1);
      const r2 = seeded(i + 1, 2);
      const r3 = seeded(i + 1, 3);
      const r4 = seeded(i + 1, 4);
      const kind: FlakeSpec['kind'] =
        variant === 'curtain'
          ? i % 5 === 0
            ? 'gold-dot'
            : i % 4 === 0
              ? 'crystal'
              : 'dot'
          : i % 4 === 0
            ? 'crystal'
            : i % 9 === 0
              ? 'gold-dot'
              : 'dot';
      return {
        id: i,
        leftPct: Math.round(r1 * 98 * 10) / 10,
        sizePx:
          kind === 'crystal'
            ? 10 + Math.round(r2 * 8)
            : variant === 'ambient'
              ? 4 + Math.round(r2 * 4)
              : 5 + Math.round(r2 * 6),
        durationSec:
          variant === 'ambient'
            ? 11 + Math.round(r3 * 9)
            : 7 + Math.round(r3 * 8),
        delaySec: -(Math.round(r4 * 14 * 10) / 10),
        opacity:
          variant === 'curtain'
            ? 0.35 + r2 * 0.5
            : variant === 'winter-wonderland'
              ? 0.45 + r2 * 0.45
              : 0.32 + r2 * 0.38,
        swayPx: Math.round((r1 - 0.5) * 44),
        kind,
      };
    });
  }, [variant]);

  const floatingMotifs = useMemo<FloatingIconSpec[]>(() => {
    if (variant !== 'winter-wonderland') return [];
    // Kept strictly near outer perimeter margins so center choreography stays crisp and readable
    return [
      { id: 1, leftPct: 6, topPct: 22, durationSec: 4.8, delaySec: 0, kind: 'snowflake', toneClass: 'text-[#0F766E]/55' },
      { id: 2, leftPct: 91, topPct: 20, durationSec: 5.4, delaySec: 0.7, kind: 'star', toneClass: 'text-[#C9A24D]/75' },
      { id: 3, leftPct: 8, topPct: 72, durationSec: 5.1, delaySec: 0.3, kind: 'holly', toneClass: 'text-[#DC2626]/65' },
      { id: 4, leftPct: 92, topPct: 68, durationSec: 4.6, delaySec: 1.1, kind: 'gift', toneClass: 'text-[#DC2626]/65' },
      { id: 5, leftPct: 14, topPct: 46, durationSec: 5.8, delaySec: 0.5, kind: 'star', toneClass: 'text-[#C9A24D]/65' },
      { id: 6, leftPct: 86, topPct: 44, durationSec: 5.0, delaySec: 0.9, kind: 'snowflake', toneClass: 'text-[#0F766E]/50' },
    ];
  }, [variant]);

  if (!isEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden select-none ${className}`}
    >
      {/* Falling white snow & soft gold winter stardust */}
      {flakes.map((flake) => {
        const style: React.CSSProperties & { '--snow-sway': string } = {
          left: `${flake.leftPct}%`,
          top: '-8%',
          opacity: flake.opacity,
          animationDuration: `${flake.durationSec}s`,
          animationDelay: `${flake.delaySec}s`,
          '--snow-sway': `${flake.swayPx}px`,
        };

        if (flake.kind === 'crystal') {
          return (
            <span key={flake.id} style={style} className="absolute btc-snow-particle">
              <Snowflake
                style={{ width: flake.sizePx, height: flake.sizePx }}
                className={
                  variant === 'curtain'
                    ? 'text-[#ECFDF5]/90 drop-shadow-[0_0_6px_rgba(255,255,255,0.45)]'
                    : 'text-[#0F766E]/45 dark:text-[#FFFFFF]/70 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]'
                }
              />
            </span>
          );
        }

        const isGold = flake.kind === 'gold-dot';
        return (
          <span
            key={flake.id}
            style={{
              ...style,
              width: `${flake.sizePx}px`,
              height: `${flake.sizePx}px`,
            }}
            className={`absolute rounded-full btc-snow-particle ${
              isGold
                ? 'bg-[#FDE68A] shadow-[0_0_8px_rgba(201,162,77,0.6)]'
                : variant === 'curtain'
                  ? 'bg-[#FFFFFF] shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                  : 'bg-[#FFFFFF] ring-1 ring-[#BAE6FD]/75 dark:ring-0 shadow-[0_1px_4px_rgba(15,118,110,0.2)]'
            }`}
          />
        );
      })}

      {/* Floating Christmas perimeter icons on Winter Wonderland stage */}
      {floatingMotifs.map((m) => (
        <div
          key={m.id}
          style={{
            left: `${m.leftPct}%`,
            top: `${m.topPct}%`,
            animationDuration: `${m.durationSec}s`,
            animationDelay: `${m.delaySec}s`,
          }}
          className={`hidden sm:flex absolute btc-festive-float items-center justify-center ${m.toneClass}`}
        >
          {m.kind === 'snowflake' && <Snowflake className="w-6 h-6" />}
          {m.kind === 'star' && <Sparkles className="w-5 h-5" />}
          {m.kind === 'gift' && <Gift className="w-5 h-5" />}
          {m.kind === 'holly' && <Star className="w-5 h-5 fill-current" />}
        </div>
      ))}
    </div>
  );
};
