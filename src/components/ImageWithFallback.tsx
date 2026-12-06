import React, { useEffect, useRef, useState } from 'react';
import aboutEditorialLibraryImg from '../assets/images/about_editorial_library_1796260771870.jpg';
import careerHubEditorialImg from '../assets/images/career_hub_editorial_1796265433568.jpg';
import futureVisionImg from '../assets/images/future_vision_hero_backdrop_1795782416188.jpg';
import heroCareerInternshipImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import heroCommunityVolunteerImg from '../assets/images/hero_community_volunteer_1795779549098.jpg';
import heroEditorialCorridorImg from '../assets/images/hero_editorial_corridor_1796260770170.jpg';
import heroScholarshipStudyImg from '../assets/images/hero_scholarship_study_1795779550715.jpg';
import heroTechSummitImg from '../assets/images/hero_tech_summit_1795779547798.jpg';
import homeCampusHeroImg from '../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import welcomeStudentsWorkshopImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { getCategoryIcon } from '../lib/categoryIcons.ts';

const LOCAL_ASSET_MAP: Record<string, string> = {
  '/src/assets/images/about_editorial_library_1796260771870.jpg': aboutEditorialLibraryImg,
  '/src/assets/images/career_hub_editorial_1796265433568.jpg': careerHubEditorialImg,
  '/src/assets/images/future_vision_hero_backdrop_1795782416188.jpg': futureVisionImg,
  '/src/assets/images/hero_career_internship_1795779548836.jpg': heroCareerInternshipImg,
  '/src/assets/images/hero_community_volunteer_1795779549098.jpg': heroCommunityVolunteerImg,
  '/src/assets/images/hero_editorial_corridor_1796260770170.jpg': heroEditorialCorridorImg,
  '/src/assets/images/hero_scholarship_study_1795779550715.jpg': heroScholarshipStudyImg,
  '/src/assets/images/hero_tech_summit_1795779547798.jpg': heroTechSummitImg,
  '/src/assets/images/home_campus_hero_backdrop_1795782417421.jpg': homeCampusHeroImg,
  '/src/assets/images/welcome_students_workshop_1795779547728.jpg': welcomeStudentsWorkshopImg,
};

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
  aspectClassName?: string;
  priority?: boolean;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  category,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  priority = false,
}) => {
  const resolvedSrc = src ? LOCAL_ASSET_MAP[src] || src : undefined;
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const Icon = getCategoryIcon(category);

  useEffect(() => {
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${aspectClassName} w-full bg-gradient-to-br from-[#F2ECE0] via-[#FBF9F5] to-[#ECFDF5] dark:from-[#0B221B] dark:via-[#111424] dark:to-[#1A1E36] flex flex-col items-center justify-center p-4 text-[#0F766E] dark:text-[#5EEAD4] ${className}`}
      >
        <Icon className="w-8 h-8 opacity-80" />
        <span className="mt-2 text-xs font-medium tracking-wide text-[#52525B] dark:text-[#B9BFE3]">
          {category || 'Beyond the Classroom'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#F2ECE0] dark:bg-[#171A30] ${className}`}>
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.02] ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
