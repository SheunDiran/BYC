import React from 'react';
import { useOptionalSeasonalConfig } from '../context/SeasonalContext.tsx';

interface BrandMarkProps {
  variant?: 'icon' | 'lockup';
  tone?: 'auto' | 'dark-on-light' | 'light-on-dark' | 'monochrome';
  size?: 'sm' | 'md' | 'lg';
  festive?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant = 'lockup',
  tone = 'auto',
  size = 'md',
  festive,
  className = '',
}) => {
  const seasonalConfig = useOptionalSeasonalConfig();
  const showSantaHat = festive ?? seasonalConfig?.december_mode_enabled ?? true;

  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-14 h-14',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  const strokeClass =
    tone === 'light-on-dark'
      ? 'stroke-[#FFFFFF]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'stroke-[#18181B]'
        : 'stroke-[#18181B] dark:stroke-[#FFFFFF]';

  const fillClass =
    tone === 'light-on-dark'
      ? 'fill-[#0F766E]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'fill-[#CCFBF1]'
        : 'fill-[#CCFBF1] dark:fill-[#0F766E]';

  const sparkleClass =
    tone === 'monochrome'
      ? 'fill-[#18181B]'
      : 'fill-[#FF6B4A]';

  const textClass =
    tone === 'light-on-dark'
      ? 'text-[#FFFFFF]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'text-[#18181B]'
        : 'text-[#18181B] dark:text-[#FFFFFF]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSizes[size]} shrink-0`}
        aria-hidden="true"
      >
        {/* Graduation Cap Mortarboard */}
        <path
          d="M30 22L8 32L30 42L52 32L30 22Z"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`${strokeClass} ${fillClass}`}
        />
        <path
          d="M17 36.5V46.5C17 50 22.8 53 30 53C37.2 53 43 50 43 46.5V36.5"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={strokeClass}
        />
        <path
          d="M48 34V46"
          stroke={tone === 'monochrome' ? '#18181B' : '#C9A24D'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="48" cy="48.5" r="2.2" className={sparkleClass} />

        {/* Festive Santa Hat perched atop the graduation cap */}
        {showSantaHat ? (
          <g>
            {/* Red hat cone curving right */}
            <path
              d="M19 23C21 11.5 31 6.5 41 11.5C44.5 13.3 46 17 44.5 21L19 23Z"
              fill={tone === 'monochrome' ? '#18181B' : '#DC2626'}
              strokeWidth="2.2"
              strokeLinejoin="round"
              className={strokeClass}
            />
            {/* Plush white brim */}
            <rect
              x="16.5"
              y="20.5"
              width="25"
              height="6"
              rx="3"
              fill="#FBF6EE"
              strokeWidth="2.2"
              className={strokeClass}
            />
            {/* Fluffy pom-pom */}
            <circle
              cx="45.5"
              cy="19"
              r="3.8"
              fill="#FBF6EE"
              strokeWidth="2"
              className={strokeClass}
            />
          </g>
        ) : (
          <path
            d="M50 8L51.8 12.7L56.5 14.5L51.8 16.3L50 21L48.2 16.3L43.5 14.5L48.2 12.7L50 8Z"
            className={sparkleClass}
          />
        )}
      </svg>
      {variant === 'lockup' && (
        <span
          className={`font-display font-semibold tracking-tight whitespace-nowrap ${textSizes[size]} ${textClass}`}
        >
          Beyond the Classroom
        </span>
      )}
    </span>
  );
};
