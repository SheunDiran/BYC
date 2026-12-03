import React, { useEffect, useRef, useState } from 'react';
import { getCategoryIcon } from '../lib/categoryIcons.ts';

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
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${aspectClassName} w-full bg-gradient-to-br from-[#DCEBFF] via-[#FFFFFF] to-[#F0ECFE] dark:from-[#242854] dark:via-[#1D1F3D] dark:to-[#14152B] flex flex-col items-center justify-center p-4 text-[#3948D8] dark:text-[#A99AF7] ${className}`}
      >
        <Icon className="w-8 h-8 opacity-80" />
        <span className="mt-2 text-xs font-medium tracking-wide text-[#52557A] dark:text-[#B9BFE3]">
          {category || 'Beyond the Classroom'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#DCEBFF]/70 dark:bg-[#1D1F3D] ${className}`}>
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
