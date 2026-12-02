import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Compass,
  FileText,
  Home,
  Info,
  Menu,
  Milestone,
  PlusCircle,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { BeyondAIFloatingTrigger } from './BeyondAIFloatingTrigger.tsx';
import { BrandMark } from './BrandMark.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

interface AppShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  unreadCount?: number;
  savedCount?: number;
  hideBottomNav?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  pageTitle,
  unreadCount = 0,
  savedCount = 0,
  hideBottomNav = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const { resetIntroSeen } = useAppStorage();

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#173D32] border-[#173D32] dark:text-[#D8C39E] dark:border-[#D8C39E]'
        : 'text-[#747C75] border-transparent hover:text-[#242A26] dark:text-[#A6B5AC] dark:hover:text-[#F4EFE7]'
    }`;

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex flex-col items-center justify-center min-h-[44px] py-1.5 text-[11px] font-medium tracking-tight transition-colors duration-200 ${
      isActive
        ? 'text-[#173D32] dark:text-[#D8C39E]'
        : 'text-[#747C75] dark:text-[#A6B5AC]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7EFE6] text-[#242A26] dark:bg-[#0B1A15] dark:text-[#F4EFE7] overflow-x-hidden transition-colors duration-200">
      {/* Desktop Top Header (Strict 3-Zone Contract) */}
      <header className="hidden md:block sticky top-0 z-30 border-b border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/95 dark:bg-[#11251E]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Mark */}
          <Link
            to="/home"
            className="whitespace-nowrap shrink-0 focus-visible:rounded-lg"
          >
            <BrandMark variant="lockup" tone="auto" size="sm" />
          </Link>

          {/* Zone 2: 5 concise single-line links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-5 lg:gap-7">
            <NavLink to="/home" className={desktopLinkClass}>
              Home
            </NavLink>
            <NavLink to="/opportunities" className={desktopLinkClass}>
              Explore
            </NavLink>
            <NavLink to="/calendar" className={desktopLinkClass}>
              Calendar
            </NavLink>
            <NavLink to="/resources" className={desktopLinkClass}>
              Resources
            </NavLink>
            <NavLink to="/saved" className={desktopLinkClass}>
              Saved{savedCount > 0 ? ` (${savedCount})` : ''}
            </NavLink>
          </nav>

          {/* Zone 3: Alerts + Profile + Theme + Contribute CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/notifications"
              aria-label={`Alerts${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              title="Alerts & Updates"
              className="relative min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128] transition-colors"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="ml-1 text-[11px] font-mono font-semibold text-[#173D32] dark:text-[#D8C39E]">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              to="/profile"
              aria-label="Profile and preferences"
              title="Profile & Settings"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128] transition-colors"
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </Link>
            <ThemeToggle className="!min-h-[40px] !min-w-[40px]" />
            <Link
              to="/contribute"
              className="inline-flex items-center gap-2 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] px-4 py-2 text-xs font-semibold text-[#F7EFE6] dark:text-[#102C25] hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contribute</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top Bar (<= 56px, scrolls cleanly) */}
      <header className="md:hidden border-b border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E]">
        <div className="px-4 h-14 flex items-center justify-between gap-2">
          <Link to="/home" className="min-w-0 flex items-center gap-2">
            <BrandMark variant="icon" tone="auto" size="sm" />
            <span className="font-display text-base font-semibold text-[#173D32] dark:text-[#F4EFE7] truncate">
              {pageTitle || 'Beyond the Classroom'}
            </span>
          </Link>
          <div className="flex items-center gap-1 shrink-0">
            <ThemeToggle className="!border-transparent !bg-transparent hover:!bg-[#DCE6DA]/50 dark:hover:!bg-[#173128]" />
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Offline Status Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#173D32] dark:bg-[#173128] text-[#F7EFE6] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-[#214036]"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#D8C39E]" aria-hidden="true" />
          <span>You are offline — showing previously loaded opportunities and saved items.</span>
        </div>
      )}

      {/* Main Viewport */}
      <main className={`flex-1 ${hideBottomNav ? 'pb-16 md:pb-12' : 'pb-24 md:pb-12'}`}>
        {children}
      </main>

      {/* Structured Footer */}
      <footer className="border-t border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] mt-auto pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-3">
              <BrandMark variant="lockup" tone="auto" size="sm" />
              <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] max-w-md leading-relaxed">
                A mobile-first student opportunity companion uniting internships, scholarships,
                events, volunteering, and fellowships across universities.
              </p>
              <div className="pt-1">
                <PWAInstallButton variant="subtle" />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-display font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                Discover &amp; Prepare
              </p>
              <ul className="space-y-2 text-[#747C75] dark:text-[#A6B5AC]">
                <li>
                  <Link to="/opportunities" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Explore Opportunities
                  </Link>
                </li>
                <li>
                  <Link to="/calendar" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Events Calendar
                  </Link>
                </li>
                <li>
                  <Link to="/resources" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Preparation Guides
                  </Link>
                </li>
                <li>
                  <Link to="/tracker" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Deadline Tracker
                  </Link>
                </li>
                <li>
                  <Link to="/assistant" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Beyond AI Assistant
                  </Link>
                </li>
                <li>
                  <Link to="/contribute" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Contribute an Opportunity
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-display font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                Platform &amp; Trust
              </p>
              <ul className="space-y-2 text-[#747C75] dark:text-[#A6B5AC]">
                <li>
                  <Link to="/about" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    About &amp; Support
                  </Link>
                </li>
                <li>
                  <Link to="/about#contact" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Contact Moderators
                  </Link>
                </li>
                <li>
                  <Link to="/legal#privacy" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/legal#terms" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Terms of Use
                  </Link>
                </li>
                <li>
                  <Link to="/future" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Roadmap &amp; Install Info
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[#173D32] dark:hover:text-[#F4EFE7]">
                    Moderator Console
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[#DFD7C8] dark:border-[#214036] flex flex-wrap items-center justify-between gap-4 text-xs text-[#747C75] dark:text-[#A6B5AC]">
            <span>Discover opportunities. Go further.</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  resetIntroSeen();
                  navigate('/');
                }}
                className="font-medium hover:text-[#103D2B] dark:hover:text-[#FFF8EA] transition-colors"
              >
                Replay intro
              </button>
              <span>WAT (UTC+1) · Installable Student PWA</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Subtle Floating Beyond AI Entry Point */}
      <BeyondAIFloatingTrigger />

      {/* Mobile Fixed 5-Tab Bottom Navigation (Home, Explore, Saved, Alerts, Profile) */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/95 dark:bg-[#11251E]/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            <NavLink to="/home" className={mobileTabClass}>
              {({ isActive }) => (
                <>
                  <Home
                    className="w-5 h-5"
                    strokeWidth={isActive ? 2.2 : 1.7}
                    aria-hidden="true"
                  />
                  <span className="mt-1">Home</span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-[#173D32] dark:bg-[#D8C39E]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink to="/opportunities" className={mobileTabClass}>
              {({ isActive }) => (
                <>
                  <Compass
                    className="w-5 h-5"
                    strokeWidth={isActive ? 2.2 : 1.7}
                    aria-hidden="true"
                  />
                  <span className="mt-1">Explore</span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-[#173D32] dark:bg-[#D8C39E]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink to="/saved" className={mobileTabClass}>
              {({ isActive }) => (
                <>
                  <Bookmark
                    className="w-5 h-5"
                    strokeWidth={isActive ? 2.2 : 1.7}
                    fill={isActive ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span className="mt-1">
                    Saved{savedCount > 0 ? ` (${savedCount})` : ''}
                  </span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-[#173D32] dark:bg-[#D8C39E]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink to="/notifications" className={mobileTabClass}>
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <Bell
                      className="w-5 h-5"
                      strokeWidth={isActive ? 2.2 : 1.7}
                      aria-hidden="true"
                    />
                    {unreadCount > 0 && (
                      <span className="sr-only">{unreadCount} unread alerts</span>
                    )}
                  </div>
                  <span className="mt-1">
                    Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-[#173D32] dark:bg-[#D8C39E]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink to="/profile" className={mobileTabClass}>
              {({ isActive }) => (
                <>
                  <User
                    className="w-5 h-5"
                    strokeWidth={isActive ? 2.2 : 1.7}
                    aria-hidden="true"
                  />
                  <span className="mt-1">Profile</span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-[#173D32] dark:bg-[#D8C39E]" />
                  )}
                </>
              )}
            </NavLink>
          </div>
        </nav>
      )}

      {/* Mobile Hamburger Menu Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-[#0B1A15]/70 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Secondary navigation"
              className="absolute right-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFBF5] dark:bg-[#11251E] border-l border-[#DFD7C8] dark:border-[#214036] p-5 flex flex-col justify-between overflow-y-auto shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#DFD7C8] dark:border-[#214036]">
                  <BrandMark variant="lockup" tone="auto" size="sm" />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#747C75] dark:text-[#A6B5AC] hover:text-[#242A26] dark:hover:text-[#F4EFE7]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-1">
                  {[
                    { to: '/assistant', label: 'Beyond AI Assistant', icon: Sparkles },
                    { to: '/tracker', label: 'Deadline Tracker', icon: CheckSquare },
                    { to: '/calendar', label: 'Events Calendar', icon: CalendarDays },
                    { to: '/resources', label: 'Preparation Guides', icon: BookOpen },
                    { to: '/interests', label: 'Edit Interests', icon: SlidersHorizontal },
                    { to: '/contribute', label: 'Contribute Opportunity', icon: PlusCircle },
                    { to: '/about', label: 'About & Support', icon: Info },
                    { to: '/legal', label: 'Privacy & Terms', icon: FileText },
                    { to: '/future', label: 'Roadmap & App Info', icon: Milestone },
                    { to: '/admin', label: 'Moderator Console', icon: ShieldCheck },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setDrawerOpen(false)}
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium min-h-[44px] transition-colors ${
                          active
                            ? 'bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#D8C39E]'
                            : 'text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#F7EFE6] dark:hover:bg-[#173128]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-5 pt-4 border-t border-[#DFD7C8] dark:border-[#214036] space-y-3">
                  <ThemeToggle showLabel className="w-full justify-start" />
                  <PWAInstallButton variant="primary" className="w-full" />
                </div>
              </div>

              <p className="mt-6 text-xs text-[#747C75] dark:text-[#A6B5AC] leading-relaxed border-t border-[#DFD7C8] dark:border-[#214036] pt-4">
                Beyond the Classroom · Built as your personal student opportunity companion.
              </p>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
