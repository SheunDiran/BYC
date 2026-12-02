import React from 'react';

interface BrandMarkProps {
  variant?: 'icon' | 'lockup';
  tone?: 'auto' | 'dark-on-light' | 'light-on-dark' | 'monochrome';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant = 'lockup',
  tone = 'auto',
  size = 'md',
  className = '',
}) => {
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
      ? 'stroke-[#FFF8EA]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'stroke-[#103D2B]'
        : 'stroke-[#103D2B] dark:stroke-[#FFF8EA]';

  const fillClass =
    tone === 'light-on-dark'
      ? 'fill-[#09291F]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'fill-[#FFF8EA]'
        : 'fill-[#FFF8EA] dark:fill-[#09291F]';

  const sparkleClass =
    tone === 'monochrome' ? 'fill-[#103D2B]' : 'fill-[#D8B66A]';

  const textClass =
    tone === 'light-on-dark'
      ? 'text-[#FFF8EA]'
      : tone === 'dark-on-light' || tone === 'monochrome'
        ? 'text-[#103D2B]'
        : 'text-[#103D2B] dark:text-[#FFF8EA]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSizes[size]} shrink-0`}
        aria-hidden="true"
      >
        <path
          d="M30 14L8 25L30 36L52 25L30 14Z"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`${strokeClass} ${fillClass}`}
        />
        <path
          d="M17 30V41.5C17 45.2 22.8 48.5 30 48.5C37.2 48.5 43 45.2 43 41.5V30"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={strokeClass}
        />
        <path
          d="M48 27.5V41"
          stroke={tone === 'monochrome' ? '#103D2B' : '#D8B66A'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="48" cy="43.5" r="2.2" className={sparkleClass} />
        <path
          d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
          className={sparkleClass}
        />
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
