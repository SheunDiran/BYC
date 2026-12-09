import React, { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import { getCategoryIcon } from '../lib/categoryIcons.ts';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  category?: string;
  organiser?: string;
  sourceUrl?: string;
  className?: string;
  aspectClassName?: string;
  priority?: boolean;
}

function getDisplayHost(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  category,
  organiser,
  sourceUrl,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  priority = false,
}) => {
  const isLegacyLocalAi = Boolean(src && src.startsWith('/src/assets/images/'));
  const resolvedSrc = src && !isLegacyLocalAi ? src : undefined;
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const Icon = getCategoryIcon(category);
  const sourceHost = getDisplayHost(sourceUrl);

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
        className={`${aspectClassName} w-full relative overflow-hidden bg-gradient-to-br from-[#F2ECE0] via-[#FBF9F5] to-[#ECFDF5] dark:from-[#0B221B] dark:via-[#111424] dark:to-[#1A1E36] flex flex-col items-center justify-center p-5 text-center text-[#0F766E] dark:text-[#5EEAD4] ${className}`}
      >
        <span className="w-11 h-11 rounded-2xl border border-[#0F766E]/20 dark:border-[#5EEAD4]/20 bg-[#FFFFFF]/80 dark:bg-[#171A30]/80 flex items-center justify-center shadow-xs">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <span className="mt-2.5 text-xs font-semibold tracking-tight text-[#18181B] dark:text-[#FFFFFF] line-clamp-1 max-w-[90%]">
          {organiser || category || 'Beyond the Classroom'}
        </span>
        {sourceHost ? (
          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-[#52525B] dark:text-[#B9BFE3] truncate max-w-[90%]">
            <Globe className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
            <span>{sourceHost}</span>
          </span>
        ) : (
          category && (
            <span className="mt-1 text-[11px] font-medium text-[#52525B] dark:text-[#B9BFE3]">
              {category}
            </span>
          )
        )}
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
