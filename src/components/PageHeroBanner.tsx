import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

export type HeroScrimVariant = 'emerald' | 'midnight' | 'gold' | 'slate' | 'warm';

const SCRIM_STYLES: Record<
  HeroScrimVariant,
  { bg: string; primary: string; secondary: string; eyebrow: string }
> = {
  emerald: {
    bg: 'bg-[#071D17]',
    primary: 'bg-gradient-to-r from-[#071D17]/92 via-[#0A2920]/76 to-[#111827]/56',
    secondary: 'bg-gradient-to-t from-[#071D17]/90 via-transparent to-[#071D17]/40',
    eyebrow: 'text-[#5EEAD4]',
  },
  midnight: {
    bg: 'bg-[#090F24]',
    primary: 'bg-gradient-to-r from-[#090F24]/92 via-[#101836]/76 to-[#0B1228]/52',
    secondary: 'bg-gradient-to-t from-[#090F24]/90 via-transparent to-[#090F24]/45',
    eyebrow: 'text-[#93C5FD]',
  },
  gold: {
    bg: 'bg-[#17140C]',
    primary: 'bg-gradient-to-r from-[#141712]/92 via-[#1D2016]/74 to-[#241B0D]/52',
    secondary: 'bg-gradient-to-t from-[#121510]/90 via-transparent to-[#141712]/40',
    eyebrow: 'text-[#FDE68A]',
  },
  slate: {
    bg: 'bg-[#0C171B]',
    primary: 'bg-gradient-to-r from-[#0B161A]/92 via-[#112228]/75 to-[#16202A]/54',
    secondary: 'bg-gradient-to-t from-[#0B161A]/90 via-transparent to-[#0B161A]/42',
    eyebrow: 'text-[#5EEAD4]',
  },
  warm: {
    bg: 'bg-[#1A0D10]',
    primary: 'bg-gradient-to-r from-[#180C10]/92 via-[#1D1512]/74 to-[#0C221A]/54',
    secondary: 'bg-gradient-to-t from-[#160B0E]/90 via-transparent to-[#180C10]/40',
    eyebrow: 'text-[#FDE68A]',
  },
};

interface PageHeroBannerProps {
  imageSrc: string;
  imageAlt: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
  withNavOffset?: boolean;
  scrimVariant?: HeroScrimVariant;
}

export const PageHeroBanner: React.FC<PageHeroBannerProps> = ({
  imageSrc,
  imageAlt,
  eyebrow,
  title,
  subtitle,
  rightSlot,
  children,
  compact = false,
  withNavOffset = false,
  scrimVariant = 'emerald',
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const palette = SCRIM_STYLES[scrimVariant];

  const spacingClass = withNavOffset
    ? compact
      ? 'pt-24 sm:pt-28 pb-10 sm:pb-12'
      : 'pt-24 sm:pt-32 pb-12 sm:pb-16'
    : compact
      ? 'py-10 sm:py-12'
      : 'py-12 sm:py-16';

  return (
    <section
      ref={containerRef}
      className={`relative overflow-hidden ${palette.bg} text-[#FFFFFF] border-b border-[#FFFFFF]/10 ${spacingClass}`}
    >
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { y: imageY }}
        initial={shouldReduceMotion ? false : { scale: 1.06, opacity: 0.85 }}
        animate={shouldReduceMotion ? undefined : { scale: 1.01, opacity: 1 }}
        transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 -top-8 -bottom-8 pointer-events-none"
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover object-center"
        />
      </motion.div>

      <div aria-hidden="true" className={`absolute inset-0 ${palette.primary}`} />
      <div aria-hidden="true" className={`absolute inset-0 ${palette.secondary}`} />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-2.5"
          >
            {eyebrow && (
              <p className={`text-xs font-bold uppercase tracking-[0.14em] ${palette.eyebrow}`}>
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.1] text-[#FFFFFF] text-balance">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm sm:text-base text-[#E2E8F0] leading-relaxed max-w-2xl">
                {subtitle}
              </p>
            )}
          </motion.div>

          {rightSlot && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="shrink-0"
            >
              {rightSlot}
            </motion.div>
          )}
        </div>

        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
};
