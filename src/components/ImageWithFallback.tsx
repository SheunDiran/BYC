import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  Compass,
  HeartHandshake,
  Trophy,
  Wrench,
} from 'lucide-react';
import type { OpportunityCategory } from '../shared/types.ts';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  category?: OpportunityCategory;
  className?: string;
  aspectClassName?: string;
  priority?: boolean;
}

const categoryIconMap: Record<OpportunityCategory, React.ComponentType<{ className?: string }>> = {
  Events: Calendar,
  Volunteering: HeartHandshake,
  Internships: Briefcase,
  Scholarships: Award,
  Competitions: Trophy,
  Workshops: Wrench,
};

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  category,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  priority = false,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const Icon = category ? categoryIconMap[category] : Compass;

  useEffect(() => {
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${aspectClassName} w-full bg-gradient-to-br from-[#E8EFE3] via-[#F8F6ED] to-[#DDE7D5] dark:from-[#162E23] dark:via-[#11241B] dark:to-[#0A1711] flex flex-col items-center justify-center p-4 text-[#0F2F22] dark:text-[#F4F1E6] ${className}`}
      >
        <Icon className="w-8 h-8 opacity-75" />
        <span className="mt-2 text-xs font-medium tracking-wide text-[#5E8066] dark:text-[#A5B8AC]">
          {category || 'Beyond the Classroom'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#E8EFE3] dark:bg-[#162E23] ${className}`}>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-[transform,opacity] duration-200 ease-out group-hover:scale-[1.02] ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
