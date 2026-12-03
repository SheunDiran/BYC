import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

interface PageHeroBannerProps {
  imageSrc: string;
  imageAlt: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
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
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);

  return (
    <section
      ref={containerRef}
      className={`relative overflow-hidden bg-[#0B221B] text-[#FFFFFF] border-b border-[#143D31]/40 ${
        compact ? 'py-10 sm:py-12' : 'py-12 sm:py-16'
      }`}
    >
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { y: imageY }}
        initial={shouldReduceMotion ? false : { scale: 1.06, opacity: 0.88 }}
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

      {/* Crisp deep-emerald to charcoal editorial contrast scrim (>= 4.5:1 white text readability) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#071D17]/92 via-[#0A2920]/84 to-[#14171F]/76"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#071D17]/80 via-transparent to-[#071D17]/35"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-3"
          >
            {eyebrow && (
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5EEAD4]">
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-[#FFFFFF]">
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
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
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
