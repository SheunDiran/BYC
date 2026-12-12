import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.ts';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  showLabel = false,
}) => {
  const { theme, resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const modeHint = theme === 'system' ? 'Auto (System)' : isDark ? 'Dark mode' : 'Light mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={`${modeHint} — tap to switch`}
      className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F4F6FF] hover:bg-[#F8FAFC] dark:hover:bg-[#252A4A] transition-colors ${
        showLabel ? 'px-3.5 text-xs font-medium' : ''
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{modeHint}</span>}
    </button>
  );
};
