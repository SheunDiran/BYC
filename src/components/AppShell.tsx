import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Menu, Music2, SkipForward, VolumeX, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { BrandMark } from './BrandMark.tsx';
import { ChristmasSnowfall } from './ChristmasSnowfall.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

const KNOWLEDGE_HUB_ENTRY = '/knowledge/leadership-in-motion-sdgs';
const CINEMATIC_KNOWLEDGE_ENTRY = '/knowledge/leadership-in-motion-sdgs?mode=cinematic';

interface AppShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  unreadCount?: number;
  savedCount?: number;
  hideBottomNav?: boolean;
  transparentHero?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  pageTitle,
  unreadCount = 0,
  savedCount = 0,
  hideBottomNav = false,
  transparentHero = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const { resetIntroSeen } = useAppStorage();
  const { studentUser } = useAuthSession();
  const {
    config: seasonalConfig,
    christmasMusicEnabled,
    christmasMusicPlaying,
    currentChristmasTrack,
    toggleChristmasMusic,
    nextChristmasTrack,
  } = useSeasonal();
  const isDecember = seasonalConfig.december_mode_enabled;
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const isOverlayHero = transparentHero && !scrolled;
  const isKnowledgeView = location.pathname.startsWith('/knowledge');

  const desktopHeaderSurface = isOverlayHero
    ? 'bg-[#FFFFFF]/90 dark:bg-[#111424]/88 backdrop-blur-md border-b border-[#E2E8F0]/70 dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF]'
    : 'bg-[#FFFFFF]/96 dark:bg-[#111424]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] shadow-[0_6px_24px_-16px_rgba(15,23,42,0.16)]';

  const getDesktopLinkClass = (active: boolean) =>
    `relative text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 ${
      active
        ? 'text-[#0F766E] dark:text-[#5EEAD4] font-semibold'
        : 'text-[#52525B] hover:text-[#18181B] dark:text-[#B9BFE3] dark:hover:text-[#FFFFFF]'
    }`;

  const getMobileTabClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center min-h-[44px] py-1 text-[11px] font-medium tracking-tight transition-colors duration-200 ${
      active
        ? 'text-[#0F766E] dark:text-[#5EEAD4] font-semibold'
        : 'text-[#52525B] dark:text-[#B9BFE3]'
    }`;

  const desktopNavItems = [
    { to: '/home', label: 'Discover', active: location.pathname === '/home' },
    {
      to: '/opportunities',
      label: 'Opportunities',
      active: location.pathname.startsWith('/opportunities'),
    },
    { to: KNOWLEDGE_HUB_ENTRY, label: 'Knowledge Hub', active: isKnowledgeView },
    { to: '/about', label: 'About', active: location.pathname === '/about' },
    { to: '/contribute', label: 'Post', active: location.pathname === '/contribute' },
  ];

  return (
    <div className="relative min-h-screen flex flex-col bg-[#FFFFFF] text-[#18181B] dark:bg-[#111424] dark:text-[#FFFFFF] overflow-x-hidden transition-colors duration-200">
      {isDecember && (
        <ChristmasSnowfall variant="ambient" className="fixed inset-0 z-10 pointer-events-none" />
      )}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="fixed top-0 left-0 right-0 h-[2.5px] z-50 origin-left bg-gradient-to-r from-[#0F766E] via-[#7C6AF2] to-[#FF6B4A] pointer-events-none"
        />
      )}

      {/* Desktop Header — Crisp Glass 3-Zone Top Bar (lg: 1024px+) */}
      <header
        className={`hidden lg:block ${
          transparentHero ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
        } z-40 transition-all duration-200 ${desktopHeaderSurface}`}
      >
        <div className="max-w-7xl mx-auto px-5 xl:px-6 h-[68px] flex items-center justify-between gap-4 xl:gap-8">
          <Link to="/home" className="whitespace-nowrap shrink-0 focus-visible:rounded-lg">
            <BrandMark variant="lockup" tone="auto" size="sm" />
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-5 xl:gap-7 min-w-0">
            {desktopNavItems.map((item) => (
              <Link key={item.to} to={item.to} className={getDesktopLinkClass(item.active)}>
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4] transition-transform duration-200 origin-left ${
                    item.active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 xl:gap-2.5 shrink-0">
            <Link
              to={studentUser ? '/profile' : '/profile?mode=login'}
              className="text-sm font-medium whitespace-nowrap shrink-0 px-2.5 py-2 text-[#18181B] dark:text-[#FFFFFF] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors"
            >
              {studentUser ? studentUser.full_name.split(' ')[0] : 'Sign in'}
            </Link>

            <Link
              to="/interests"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 xl:px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] bg-[#18181B] text-[#FFFFFF] hover:bg-[#0F766E] dark:bg-[#0F766E] dark:hover:bg-[#14B8A6] transition-colors"
            >
              <span>{studentUser ? 'Personalise' : 'Get started'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            {isDecember && (
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleChristmasMusic}
                  aria-pressed={christmasMusicEnabled}
                  aria-label={christmasMusicEnabled ? 'Mute Christmas background music' : 'Play Christmas background music'}
                  title={
                    christmasMusicEnabled
                      ? `${currentChristmasTrack.title} (${currentChristmasTrack.vibe}) — click to mute`
                      : 'Play Christmas background playlist'
                  }
                  className={`min-h-[38px] min-w-[38px] px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center transition-colors ${
                    christmasMusicEnabled
                      ? 'border-[#C9A24D]/75 bg-[#FFFBF2] dark:bg-[#1A2622] text-[#0E2F23] dark:text-[#FDE68A]'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3] hover:border-[#0F766E]'
                  }`}
                >
                  {christmasMusicEnabled ? (
                    <Music2
                      className={`w-4 h-4 text-[#DC2626] dark:text-[#FDE68A] shrink-0 ${
                        christmasMusicPlaying ? 'animate-pulse' : ''
                      }`}
                      aria-hidden="true"
                    />
                  ) : (
                    <VolumeX className="w-4 h-4 opacity-70" aria-hidden="true" />
                  )}
                </button>
                {christmasMusicEnabled && (
                  <button
                    type="button"
                    onClick={nextChristmasTrack}
                    aria-label="Next Christmas song"
                    title={`Next Christmas track: ${currentChristmasTrack.title} (${currentChristmasTrack.index + 1}/${currentChristmasTrack.total})`}
                    className="min-h-[38px] min-w-[34px] px-1.5 rounded-xl border border-[#C9A24D]/75 bg-[#FFFBF2] dark:bg-[#1A2622] text-[#0E2F23] dark:text-[#FDE68A] hover:border-[#0F766E] inline-flex items-center justify-center transition-colors"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <PWAInstallButton variant="header" />

            <ThemeToggle className="!min-h-[38px] !min-w-[38px]" />
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Compact Header (< 1024px) */}
      <header
        className={`lg:hidden ${
          transparentHero ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
        } z-40 transition-colors duration-200 bg-[#FFFFFF]/95 dark:bg-[#111424]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF]`}
      >
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <Link to="/home" className="min-w-0 flex items-center gap-2">
            <BrandMark variant="icon" tone="auto" size="sm" />
            <span className="font-display text-sm font-semibold tracking-tight truncate">
              {pageTitle && pageTitle !== 'Home' ? pageTitle : 'Beyond the Classroom'}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            {isDecember && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleChristmasMusic}
                  aria-pressed={christmasMusicEnabled}
                  aria-label={christmasMusicEnabled ? 'Mute Christmas music' : 'Play Christmas music'}
                  title={
                    christmasMusicEnabled
                      ? `${currentChristmasTrack.title} (${currentChristmasTrack.vibe})`
                      : 'Enable Christmas music'
                  }
                  className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors ${
                    christmasMusicEnabled
                      ? 'border-[#C9A24D]/65 bg-[#FFFBF2] dark:bg-[#1A2622] text-[#DC2626] dark:text-[#FDE68A]'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  {christmasMusicEnabled ? (
                    <Music2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4 opacity-70" aria-hidden="true" />
                  )}
                </button>
                {christmasMusicEnabled && (
                  <button
                    type="button"
                    onClick={nextChristmasTrack}
                    aria-label="Next Christmas song"
                    title="Skip to next Christmas track"
                    className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-xl border border-[#C9A24D]/65 bg-[#FFFBF2] dark:bg-[#1A2622] text-[#0E2F23] dark:text-[#FDE68A]"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
            <PWAInstallButton variant="header" />
            <ThemeToggle className="!min-h-[38px] !min-w-[38px]" />
            <Link
              to="/contribute"
              className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center whitespace-nowrap bg-[#18181B] text-[#FFFFFF] dark:bg-[#0F766E]"
            >
              Post
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#18181B] dark:text-[#FFFFFF] hover:bg-[#F1F5F9] dark:hover:bg-[#1A1E36] transition-colors"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Offline Status Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className={`bg-[#18181B] text-[#FFFFFF] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-[#27272A] ${
            transparentHero ? 'mt-14 lg:mt-[68px]' : ''
          }`}
        >
          <WifiOff className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
          <span>You are offline — showing previously loaded opportunities and saved items.</span>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${hideBottomNav ? 'pb-12 md:pb-0' : 'pb-20 md:pb-0'}`}>
        {children}
      </main>

      {/* Clean White/Slate Editorial Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#0E1020] text-[#18181B] dark:text-[#FFFFFF] mt-auto pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3.5">
              <BrandMark variant="lockup" tone="auto" size="sm" />
              <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] max-w-md leading-relaxed">
                Verified opportunities, events, volunteering, and Knowledge Hub stories in one calm student workspace.
              </p>
              <div className="pt-1">
                <PWAInstallButton variant="subtle" />
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <p className="font-display font-semibold tracking-tight text-sm text-[#0F766E] dark:text-[#5EEAD4]">
                Discover &amp; Participate
              </p>
              <ul className="space-y-2 text-[#52525B] dark:text-[#B9BFE3]">
                <li>
                  <Link to="/opportunities" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    All Opportunities
                  </Link>
                </li>
                <li>
                  <Link to={KNOWLEDGE_HUB_ENTRY} className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Knowledge Hub
                  </Link>
                </li>
                <li>
                  <Link to={CINEMATIC_KNOWLEDGE_ENTRY} className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Knowledge Hub · Cinematic
                  </Link>
                </li>
                <li>
                  <Link to="/calendar" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Events Calendar
                  </Link>
                </li>
                <li>
                  <Link
                    to="/opportunities?category=Volunteering"
                    className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]"
                  >
                    Volunteering Openings
                  </Link>
                </li>
                <li>
                  <Link to="/resources" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Preparation Guides
                  </Link>
                </li>
                <li>
                  <Link to="/saved" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Saved{savedCount > 0 ? ` (${savedCount})` : ''} &amp; Tracker
                  </Link>
                </li>
                <li>
                  <Link to="/notifications" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-display font-semibold tracking-tight text-sm text-[#0F766E] dark:text-[#5EEAD4]">
                Platform &amp; Standards
              </p>
              <ul className="space-y-2 text-[#52525B] dark:text-[#B9BFE3]">
                <li>
                  <Link to="/about" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    About Beyond the Classroom
                  </Link>
                </li>
                <li>
                  <Link to="/contribute" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Post an Opportunity
                  </Link>
                </li>
                <li>
                  <Link to="/knowledge" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Knowledge Hub Index
                  </Link>
                </li>
                <li>
                  <Link to="/profile" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Student Profile &amp; Settings
                  </Link>
                </li>
                <li>
                  <Link to="/legal#privacy" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Privacy Policy &amp; Terms
                  </Link>
                </li>
                <li>
                  <Link to="/future" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Roadmap &amp; App Info
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Moderator Console
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-center justify-between gap-4 text-xs text-[#52525B] dark:text-[#B9BFE3]">
            <span>Discover opportunities. Go further.</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  resetIntroSeen();
                  navigate('/');
                }}
                className="font-medium hover:text-[#0F766E] dark:hover:text-[#FFFFFF] transition-colors"
              >
                Replay intro
              </button>
              <span>WAT (UTC+1) · Installable Student PWA</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed 4-Tab Thumb Bar with prominent Know.Hub direct cinematic entry */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF]/95 dark:bg-[#111424]/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-4 h-16 items-center">
            <NavLink to="/home" className={({ isActive }) => getMobileTabClass(isActive)}>
              {({ isActive }) => (
                <>
                  <span>Discover</span>
                  {isActive && (
                    <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
                  )}
                </>
              )}
            </NavLink>
            <Link
              to="/opportunities"
              className={getMobileTabClass(location.pathname.startsWith('/opportunities'))}
            >
              <span>Explore</span>
              {location.pathname.startsWith('/opportunities') && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <Link to={KNOWLEDGE_HUB_ENTRY} className={getMobileTabClass(isKnowledgeView)}>
              <span>Know.Hub</span>
              {isKnowledgeView && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <NavLink to="/saved" className={({ isActive }) => getMobileTabClass(isActive)}>
              {({ isActive }) => (
                <>
                  <span>Saved{savedCount > 0 ? ` (${savedCount})` : ''}</span>
                  {isActive && (
                    <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
                  )}
                </>
              )}
            </NavLink>
          </div>
        </nav>
      )}

      {/* Bright Light-First Navigation Drawer (< 1024px) */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 lg:hidden bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] flex flex-col justify-between overflow-y-auto"
          >
            <div>
              <div className="px-5 h-16 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#2E325C]">
                <BrandMark variant="lockup" tone="auto" size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Mobile menu primary links" className="px-5 pt-6">
                <ul className="divide-y divide-[#E2E8F0] dark:divide-[#2E325C]">
                  {[
                    { num: '01', to: '/home', label: 'Discover', active: location.pathname === '/home' },
                    {
                      num: '02',
                      to: '/opportunities',
                      label: 'Opportunities',
                      active: location.pathname.startsWith('/opportunities'),
                    },
                    {
                      num: '03',
                      to: KNOWLEDGE_HUB_ENTRY,
                      label: 'Knowledge Hub',
                      active: isKnowledgeView,
                    },
                    {
                      num: '04',
                      to: '/about',
                      label: 'About',
                      active: location.pathname === '/about',
                    },
                    {
                      num: '05',
                      to: '/contribute',
                      label: 'Post an Opportunity',
                      active: location.pathname === '/contribute',
                    },
                  ].map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setDrawerOpen(false)}
                        className="group flex items-center justify-between py-4 min-h-[56px]"
                      >
                        <div className="flex items-baseline gap-4">
                          <span className="font-mono text-xs text-[#0F766E] tabular-nums">
                            {item.num}
                          </span>
                          <span
                            className={`font-display text-2xl font-bold tracking-tight transition-colors ${
                              item.active
                                ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                                : 'text-[#18181B] dark:text-[#FFFFFF]'
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                        <ArrowUpRight
                          className="w-5 h-5 text-[#52525B] dark:text-[#B9BFE3] group-hover:text-[#0F766E]"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="px-5 pt-6 grid grid-cols-2 gap-3">
                <Link
                  to={studentUser ? '/profile' : '/profile?mode=login'}
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[48px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-semibold flex items-center justify-center"
                >
                  {studentUser ? studentUser.full_name.split(' ')[0] : 'Sign in'}
                </Link>
                <Link
                  to="/interests"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[48px] rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>{studentUser ? 'Personalise' : 'Get started'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="px-5 pt-7">
                <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] pb-3 border-b border-[#E2E8F0] dark:border-[#2E325C]">
                  Student Workspace
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-3 text-sm">
                  {[
                    { to: '/knowledge', label: 'Knowledge Hub Index' },
                    { to: '/saved', label: `Saved (${savedCount})` },
                    { to: '/tracker', label: 'Deadline Tracker' },
                    { to: '/calendar', label: 'Deadline Calendar' },
                    { to: '/resources', label: 'Prep Guides' },
                    { to: '/notifications', label: `Alerts (${unreadCount})` },
                    { to: '/profile', label: 'Profile' },
                    { to: '/about', label: 'About BTC' },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className="min-h-[44px] flex items-center text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#FFFFFF] transition-colors"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-6 mt-6 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <ThemeToggle showLabel />
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    resetIntroSeen();
                    navigate('/');
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium text-[#18181B] dark:text-[#FFFFFF]"
                >
                  Replay intro
                </button>
              </div>
              <PWAInstallButton variant="primary" className="w-full" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
