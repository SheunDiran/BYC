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
        className={`${aspectClassName} w-full bg-gradient-to-br from-[#DCE6DA] via-[#F7EFE6] to-[#E9DDCB] dark:from-[#173128] dark:via-[#11251E] dark:to-[#0B1A15] flex flex-col items-center justify-center p-4 text-[#173D32] dark:text-[#F4EFE7] ${className}`}
      >
        <Icon className="w-8 h-8 opacity-75" />
        <span className="mt-2 text-xs font-medium tracking-wide text-[#747C75] dark:text-[#A6B5AC]">
          {category || 'Beyond the Classroom'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#DCE6DA]/60 dark:bg-[#173128] ${className}`}>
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
