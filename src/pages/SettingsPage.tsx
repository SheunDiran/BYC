import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Info,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const SettingsPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const navigate = useNavigate();
  const {
    preferences,
    savedIds,
    clearPreferences,
    clearSaved,
    resetOnboarding,
  } = useAppStorage();
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleReplayOnboarding = () => {
    try {
      window.sessionStorage.removeItem('btc_splash_played');
    } catch {
      // Ignore
    }
    resetOnboarding();
    navigate('/');
  };

  return (
    <AppShell
      pageTitle="Preferences"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
            Preferences &amp; Local Data
          </h1>
          <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
            Manage your theme, interests, saved bookmarks, and browser-only settings. No student account required.
          </p>
        </div>

        {feedback && (
          <p
            role="status"
            className="rounded-xl border border-[#2D8050]/40 dark:border-[#6BCB95]/40 bg-[#FFFCF7] dark:bg-[#11241B] px-4 py-3 text-xs font-medium text-[#2D8050] dark:text-[#6BCB95]"
          >
            {feedback}
          </p>
        )}

        {/* Appearance */}
        <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Appearance
            </h2>
            <p className="mt-1 text-xs text-[#66746A] dark:text-[#A5B8AC]">
              Switch between light cream and dark forest mode. Saved locally on this device.
            </p>
          </div>
          <ThemeToggle showLabel className="self-start sm:self-auto" />
        </section>

        {/* Current Interests */}
        <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                Your Selected Interests
              </h2>
              <p className="mt-1 text-xs text-[#66746A] dark:text-[#A5B8AC]">
                Used locally to tailor your For You section and In-App Updates.
              </p>
            </div>
            <Link
              to="/interests"
              className="min-h-[44px] px-4 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center gap-2 shrink-0 self-start sm:self-auto"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Interests</span>
            </Link>
          </div>

          <div className="text-sm text-[#17251D] dark:text-[#F4F1E6] space-y-1.5 border-t border-[#E3E7DB] dark:border-[#233F32] pt-3">
            <p>
              <span className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                Categories:{' '}
              </span>
              {preferences.categories.length > 0
                ? preferences.categories.join(' · ')
                : 'None selected (showing all)'}
            </p>
            <p>
              <span className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                Topics:{' '}
              </span>
              {preferences.tags.length > 0
                ? preferences.tags.join(' · ')
                : 'None selected'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                clearPreferences();
                setFeedback('Interest preferences cleared.');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6] inline-flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear interests</span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearSaved();
                setFeedback('All locally saved bookmarks cleared.');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#B84C45] dark:hover:text-[#E57D76] inline-flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear saved ({savedIds.length})</span>
            </button>

            <button
              type="button"
              onClick={handleReplayOnboarding}
              className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] inline-flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replay welcome intro</span>
            </button>
          </div>
        </section>

        {/* Quick Links & Install */}
        <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] divide-y divide-[#E3E7DB] dark:divide-[#233F32] overflow-hidden">
          <Link
            to="/post"
            className="flex items-center justify-between gap-3 p-4 sm:p-5 hover:bg-[#F8F6ED] dark:hover:bg-[#162E23] transition-colors min-h-[56px]"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-[#17251D] dark:text-[#F4F1E6]">
              <PlusCircle className="w-4 h-4 text-[#5E8066] dark:text-[#8FB89A] shrink-0" aria-hidden="true" />
              <span>Post an Opportunity</span>
            </span>
            <span className="text-xs text-[#66746A] dark:text-[#A5B8AC] shrink-0">
              Organisers &amp; Students →
            </span>
          </Link>

          <Link
            to="/about"
            className="flex items-center justify-between gap-3 p-4 sm:p-5 hover:bg-[#F8F6ED] dark:hover:bg-[#162E23] transition-colors min-h-[56px]"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-[#17251D] dark:text-[#F4F1E6]">
              <Info className="w-4 h-4 text-[#5E8066] dark:text-[#8FB89A] shrink-0" aria-hidden="true" />
              <span>About &amp; Data Integrity</span>
            </span>
            <span className="text-xs text-[#66746A] dark:text-[#A5B8AC] shrink-0">Read →</span>
          </Link>

          <Link
            to="/admin"
            className="flex items-center justify-between gap-3 p-4 sm:p-5 hover:bg-[#F8F6ED] dark:hover:bg-[#162E23] transition-colors min-h-[56px]"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-[#17251D] dark:text-[#F4F1E6]">
              <ShieldCheck className="w-4 h-4 text-[#5E8066] dark:text-[#8FB89A] shrink-0" aria-hidden="true" />
              <span>Moderator Console</span>
            </span>
            <span className="text-xs text-[#66746A] dark:text-[#A5B8AC] shrink-0">
              Admin sign-in →
            </span>
          </Link>
        </section>

        <PWAInstallButton variant="primary" />
      </div>
    </AppShell>
  );
};
