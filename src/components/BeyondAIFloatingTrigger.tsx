import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

const HIDDEN_PREFIXES = ['/assistant', '/admin', '/contribute', '/post', '/submit', '/interests'];

export const BeyondAIFloatingTrigger: React.FC = () => {
  const location = useLocation();
  const path = location.pathname;
  const search = location.search;

  if (
    path === '/' ||
    HIDDEN_PREFIXES.some((prefix) => path.startsWith(prefix)) ||
    (path.startsWith('/knowledge/') &&
      (search.includes('mode=listen') || search.includes('mode=cinematic')))
  ) {
    return null;
  }

  const slugMatch = path.match(/^\/opportunities\/([^/]+)$/);
  const target = slugMatch
    ? `/assistant?opportunity=${encodeURIComponent(slugMatch[1])}`
    : '/assistant';

  return (
    <Link
      to={target}
      aria-label="Open Beyond AI Opportunity Assistant"
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-30 min-h-[44px] px-4 rounded-2xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] border border-[#27272A] dark:border-[#14B8A6] shadow-lg hover:-translate-y-0.5 hover:bg-[#0F766E] transition-all duration-200 inline-flex items-center gap-2 text-xs font-semibold"
    >
      <Sparkles className="w-4 h-4 text-[#FF6B4A] dark:text-[#FFFFFF] shrink-0" aria-hidden="true" />
      <span>Beyond AI</span>
    </Link>
  );
};
