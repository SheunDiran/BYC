import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Compass,
  Home,
  Info,
  Menu,
  Milestone,
  PlusCircle,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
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

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#0F2F22] border-[#0F2F22] dark:text-[#F4F1E6] dark:border-[#D4A94E]'
        : 'text-[#66746A] border-transparent hover:text-[#17251D] dark:text-[#A5B8AC] dark:hover:text-[#F4F1E6]'
    }`;

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex flex-col items-center justify-center min-h-[44px] py-1.5 text-[11px] font-medium tracking-tight transition-colors duration-200 ${
      isActive
        ? 'text-[#0F2F22] dark:text-[#D4A94E]'
        : 'text-[#66746A] dark:text-[#A5B8AC]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6ED] text-[#17251D] dark:bg-[#0A1711] dark:text-[#F4F1E6] overflow-x-hidden transition-colors duration-200">
      {/* Desktop Top Header (Strict 3-Zone Contract) */}
      <header className="hidden md:block sticky top-0 z-30 border-b border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7]/95 dark:bg-[#11241B]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <Link
            to="/home"
            className="whitespace-nowrap shrink-0 focus-visible:rounded-lg"
          >
            <BrandMark variant="lockup" tone="auto" size="sm" />
          </Link>

          {/* Zone 2: Concise single-line text nav links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-5 lg:gap-7">
            <NavLink to="/home" className={desktopLinkClass}>
              Home
            </NavLink>
            <NavLink to="/opportunities" className={desktopLinkClass}>
              Explore
            </NavLink>
            <NavLink to="/saved" className={desktopLinkClass}>
              Saved{savedCount > 0 ? ` (${savedCount})` : ''}
            </NavLink>
            <NavLink to="/notifications" className={desktopLinkClass}>
              Updates{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </NavLink>
            <NavLink to="/post" className={desktopLinkClass}>
              Post
            </NavLink>
            <NavLink to="/future" className={desktopLinkClass}>
              Future
            </NavLink>
          </nav>

          {/* Zone 3: Theme toggle + Preferences action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] px-4 py-2 text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preferences</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Top Header (Scrolls naturally so fixed sticky stays <= 15% viewport height) */}
      <header className="md:hidden border-b border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B]">
        <div className="px-4 h-14 flex items-center justify-between gap-2">
          <Link to="/home" className="min-w-0 flex items-center gap-2">
            <BrandMark variant="icon" tone="auto" size="sm" />
            <span className="font-display text-base font-semibold text-[#0F2F22] dark:text-[#F4F1E6] truncate">
              {pageTitle || 'Beyond the Classroom'}
            </span>
          </Link>
          <div className="flex items-center gap-1 shrink-0">
            <ThemeToggle className="!border-transparent !bg-transparent hover:!bg-[#E8EFE3] dark:hover:!bg-[#162E23]" />
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu and settings"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#0F2F22] dark:bg-[#162E23] text-[#F8F6ED] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-[#233F32]"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#D4A94E]" aria-hidden="true" />
          <span>You are offline — showing previously loaded opportunities and saved items.</span>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${hideBottomNav ? 'pb-20 md:pb-12' : 'pb-24 md:pb-12'}`}>
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-6 text-xs text-[#66746A] dark:text-[#A5B8AC]">
          <div className="flex items-center gap-4">
            <BrandMark variant="lockup" tone="auto" size="sm" />
            <span aria-hidden="true">·</span>
            <span>Discover opportunities. Build experience.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/interests" className="hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors">
              Interests
            </Link>
            <Link to="/post" className="hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors">
              Post Opportunity
            </Link>
            <Link to="/about" className="hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors">
              About &amp; Data Integrity
            </Link>
            <Link to="/future" className="hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors">
              Future &amp; App Info
            </Link>
            <Link to="/admin" className="hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors">
              Moderator Console
            </Link>
            <PWAInstallButton variant="subtle" />
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation (4 core tabs, single sticky anchor <= 9% height) */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7]/95 dark:bg-[#11241B]/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-4 h-16 items-center">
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
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0F2F22] dark:bg-[#D4A94E]" />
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
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0F2F22] dark:bg-[#D4A94E]" />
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
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0F2F22] dark:bg-[#D4A94E]" />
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
                      <span className="sr-only">{unreadCount} unread updates</span>
                    )}
                  </div>
                  <span className="mt-1">
                    Updates{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </span>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0F2F22] dark:bg-[#D4A94E]" />
                  )}
                </>
              )}
            </NavLink>
          </div>
        </nav>
      )}

      {/* Mobile Secondary Menu Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-[#091E15]/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Secondary navigation"
              className="absolute right-0 top-0 bottom-0 w-80 max-w-[85vw] bg-[#FFFCF7] dark:bg-[#11241B] border-l border-[#E3E7DB] dark:border-[#233F32] p-5 flex flex-col justify-between shadow-xl"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#E3E7DB] dark:border-[#233F32]">
                  <BrandMark variant="lockup" tone="auto" size="sm" />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-1">
                  {[
                    { to: '/interests', label: 'Edit Interests', icon: SlidersHorizontal },
                    { to: '/post', label: 'Post Opportunity', icon: PlusCircle },
                    { to: '/settings', label: 'Preferences & Data', icon: Settings },
                    { to: '/about', label: 'About & Integrity', icon: Info },
                    { to: '/admin', label: 'Moderator Console', icon: ShieldCheck },
                    { to: '/future', label: 'Future & App Info', icon: Milestone },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setDrawerOpen(false)}
                        className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium min-h-[44px] transition-colors ${
                          active
                            ? 'bg-[#E8EFE3] text-[#0F2F22] dark:bg-[#162E23] dark:text-[#D4A94E]'
                            : 'text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#F8F6ED] dark:hover:bg-[#162E23]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[#5E8066] dark:text-[#8FB89A]" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-5 pt-4 border-t border-[#E3E7DB] dark:border-[#233F32] space-y-3">
                  <ThemeToggle showLabel className="w-full justify-start" />
                  <PWAInstallButton variant="primary" className="w-full" />
                </div>
              </div>

              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC] leading-relaxed border-t border-[#E3E7DB] dark:border-[#233F32] pt-4">
                Beyond the Classroom · Accountless local preferences on this browser.
              </p>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
