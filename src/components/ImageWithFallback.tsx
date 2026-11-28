import React, { useState } from 'react';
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
}) => {
  const [failed, setFailed] = useState(false);
  const Icon = category ? categoryIconMap[category] : Compass;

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
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
    </div>
  );
};
