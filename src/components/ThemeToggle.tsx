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
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors ${
        showLabel ? 'px-3.5 text-xs font-medium' : ''
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#D4A94E] shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#0F2F22] shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </button>
  );
};
