import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

const HIDDEN_PREFIXES = ['/assistant', '/admin', '/contribute', '/post', '/submit', '/interests'];

export const BeyondAIFloatingTrigger: React.FC = () => {
  const location = useLocation();
  const path = location.pathname;

  if (path === '/' || HIDDEN_PREFIXES.some((prefix) => path.startsWith(prefix))) {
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
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-30 min-h-[44px] px-4 rounded-2xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] border border-[#256D4E]/30 dark:border-[#E9DDCB] shadow-lg hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors inline-flex items-center gap-2 text-xs font-semibold"
    >
      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Beyond AI</span>
    </Link>
  );
};
