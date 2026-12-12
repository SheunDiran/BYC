import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Compass,
  MapPin,
  Menu,
  MessageCircle,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { fetchPublicConfig } from '../lib/api.ts';
import { buildWhatsappDirectUrl, resolveXProfileUrl } from '../lib/socialChannels.ts';
import type { PublicConfigResponse } from '../shared/types.ts';
import { BrandMark } from './BrandMark.tsx';
import { ChristmasSnowfall } from './ChristmasSnowfall.tsx';
import { LocationTriggerModal } from './LocationTriggerModal.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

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
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [publicChannels, setPublicChannels] = useState<PublicConfigResponse | null>(null);
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, resetIntroSeen } = useAppStorage();

  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchPublicConfig()
        .then((cfg) => {
          if (active) setPublicChannels(cfg);
        })
        .catch(() => {});
    };
    load();
    window.addEventListener('btc:channels-updated', load);
    return () => {
      active = false;
      window.removeEventListener('btc:channels-updated', load);
    };
  }, []);

  const { config: seasonalConfig } = useSeasonal();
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

  const queryCategory = (new URLSearchParams(location.search).get('category') || '').toLowerCase();
  const isExploreRoute = location.pathname.startsWith('/opportunities');
  const isEventsActive =
    isExploreRoute &&
    (queryCategory === 'student events' ||
      queryCategory === 'events' ||
      location.pathname.includes('events-experiences'));
  const isHackathonsActive =
    isExploreRoute &&
    (queryCategory === 'hackathons' ||
      queryCategory === 'competitions' ||
      location.pathname.includes('technology-competitions'));
  const isInternshipsActive = isExploreRoute && queryCategory === 'internships';
  const isOpportunitiesActive =
    isExploreRoute && !isEventsActive && !isHackathonsActive && !isInternshipsActive;
  const isSettingsActive =
    location.pathname === '/settings' || location.pathname === '/profile';

  const isOverlayHero = transparentHero && !scrolled;

  const desktopHeaderSurface = isOverlayHero
    ? 'bg-[#FFFFFF]/90 dark:bg-[#0D111E]/88 backdrop-blur-md border-b border-[#E2E8F0]/70 dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF]'
    : 'bg-[#FFFFFF]/96 dark:bg-[#0D111E]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] shadow-[0_6px_24px_-16px_rgba(15,23,42,0.16)]';

  const getDesktopLinkClass = (active: boolean) =>
    `relative text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 ${
      active
        ? 'text-[#0F766E] dark:text-[#5EEAD4] font-semibold'
        : 'text-[#52525B] hover:text-[#18181B] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]'
    }`;

  const getMobileTabClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center min-h-[44px] py-1 text-[11px] font-medium tracking-tight transition-colors duration-200 ${
      active
        ? 'text-[#0F766E] dark:text-[#5EEAD4] font-semibold'
        : 'text-[#52525B] dark:text-[#CBD5E1]'
    }`;

  const shortLocationBadge = (() => {
    if (profile.institution) {
      const lower = profile.institution.toLowerCase();
      if (lower.includes('lagos') && !lower.includes('state')) return 'UNILAG';
      if (lower.includes('ibadan')) return 'UI Ibadan';
      if (lower.includes('awolowo')) return 'OAU Ife';
      if (lower.includes('nsukka')) return 'UNN';
      return profile.institution.split(' ').slice(0, 2).join(' ');
    }
    if (profile.city) return profile.city;
    if (profile.country) return profile.country;
    return 'My Location';
  })();

  const desktopNavItems = [
    {
      to: '/opportunities?category=Student+Events',
      label: isDecember ? 'Events & Parties' : 'Events',
      active: isEventsActive,
    },
    {
      to: '/opportunities?category=Hackathons',
      label: 'Hackathons',
      active: isHackathonsActive,
    },
    {
      to: '/opportunities',
      label: 'Opportunities',
      active: isOpportunitiesActive,
    },
    {
      to: '/opportunities?category=Internships',
      label: 'Internships',
      active: isInternshipsActive,
    },
    {
      to: '/settings',
      label: 'Settings',
      active: isSettingsActive,
    },
  ];

  return (
    <div className="relative min-h-dvh flex flex-col bg-[#FFFFFF] text-[#18181B] dark:bg-[#111424] dark:text-[#FFFFFF] overflow-x-hidden transition-colors duration-200">
      {isDecember && (
        <ChristmasSnowfall variant="ambient" className="fixed inset-0 z-10 pointer-events-none" />
      )}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="fixed top-0 left-0 right-0 h-[2.5px] z-50 origin-left bg-gradient-to-r from-[#0F766E] via-[#C9A24D] to-[#DC2626] pointer-events-none"
        />
      )}

      {/* Desktop Header — Clean 3-Zone Top Bar (Brand · 5 Core Links · My Location CTA) */}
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

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 min-h-[40px] bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] transition-colors shadow-xs"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{shortLocationBadge}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Compact Header (< 1024px) */}
      <header
        className={`lg:hidden pt-safe ${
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
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap bg-[#0F766E] text-[#FFFFFF]"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[96px] truncate">{shortLocationBadge}</span>
            </button>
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

      {/* Clean Editorial Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#0E1020] text-[#18181B] dark:text-[#FFFFFF] mt-auto pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3.5">
              <BrandMark variant="lockup" tone="auto" size="sm" />
              <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] max-w-md leading-relaxed">
                Verified opportunities, campus festivals, hackathons, internships, and Knowledge Hub articles starting from UNILAG and across global campuses.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <PWAInstallButton variant="subtle" />
                {(publicChannels?.whatsappChannelUrl || publicChannels?.whatsappDigits) && (
                  <a
                    href={
                      publicChannels.whatsappChannelUrl ||
                      buildWhatsappDirectUrl(
                        publicChannels.whatsappDigits || '',
                        'Hi BTC! Please add me to WhatsApp student opportunity updates.'
                      )
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[34px] px-3 rounded-lg border border-[#15803D]/35 bg-[#F0FDF4] dark:bg-[#0D2318] text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp Updates</span>
                  </a>
                )}
                {resolveXProfileUrl(publicChannels?.xUrl, publicChannels?.xHandle) && (
                  <a
                    href={resolveXProfileUrl(publicChannels?.xUrl, publicChannels?.xHandle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[34px] px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] inline-flex items-center gap-1.5"
                  >
                    <span>Follow {publicChannels?.xHandle || 'BTC'} on X</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <p className="font-display font-semibold tracking-tight text-sm text-[#0F766E] dark:text-[#5EEAD4]">
                Discover Streams
              </p>
              <ul className="space-y-2 text-[#52525B] dark:text-[#B9BFE3]">
                <li>
                  <Link
                    to="/opportunities?category=Student+Events"
                    className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]"
                  >
                    Events &amp; Parties
                  </Link>
                </li>
                <li>
                  <Link
                    to="/opportunities?category=Hackathons"
                    className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]"
                  >
                    Hackathons &amp; Competitions
                  </Link>
                </li>
                <li>
                  <Link to="/opportunities" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Scholarships &amp; Opportunities
                  </Link>
                </li>
                <li>
                  <Link
                    to="/opportunities?category=Internships"
                    className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]"
                  >
                    Internships &amp; SIWES
                  </Link>
                </li>
                <li>
                  <Link to={KNOWLEDGE_HUB_ENTRY} className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Articles &amp; Knowledge Hub
                  </Link>
                </li>
                <li>
                  <Link to={CINEMATIC_KNOWLEDGE_ENTRY} className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Knowledge Hub · Cinematic
                  </Link>
                </li>
                <li>
                  <Link to="/saved" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Saved{savedCount > 0 ? ` (${savedCount})` : ''} &amp; Tracker
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-display font-semibold tracking-tight text-sm text-[#0F766E] dark:text-[#5EEAD4]">
                Settings &amp; Platform
              </p>
              <ul className="space-y-2 text-[#52525B] dark:text-[#B9BFE3]">
                <li>
                  <Link to="/settings" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Settings (Theme, Sound &amp; WhatsApp)
                  </Link>
                </li>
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
                  <Link to="/notifications" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Link>
                </li>
                <li>
                  <Link to="/profile" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Student Profile &amp; CV Lab
                  </Link>
                </li>
                <li>
                  <Link to="/legal#privacy" className="hover:text-[#0F766E] dark:hover:text-[#FFFFFF]">
                    Privacy Policy &amp; Terms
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

      {/* Mobile Fixed Thumb Bar (Events · Hackathons · Explore · Internships · Settings) */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF]/95 dark:bg-[#111424]/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            <Link to="/opportunities?category=Student+Events" className={getMobileTabClass(isEventsActive)}>
              <span>Events</span>
              {isEventsActive && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <Link to="/opportunities?category=Hackathons" className={getMobileTabClass(isHackathonsActive)}>
              <span>Hackathons</span>
              {isHackathonsActive && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <Link to="/opportunities" className={getMobileTabClass(isOpportunitiesActive)}>
              <span>Explore</span>
              {isOpportunitiesActive && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <Link to="/opportunities?category=Internships" className={getMobileTabClass(isInternshipsActive)}>
              <span>Internships</span>
              {isInternshipsActive && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
            <Link to="/settings" className={getMobileTabClass(isSettingsActive)}>
              <span>Settings</span>
              {isSettingsActive && (
                <span className="mt-1 w-5 h-[2px] rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]" />
              )}
            </Link>
          </div>
        </nav>
      )}

      {/* Mobile Toggle Drawer (< 1024px) */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 lg:hidden pt-safe pb-safe bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] flex flex-col justify-between overflow-y-auto"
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

              <nav aria-label="Mobile menu primary links" className="px-5 pt-4">
                <ul className="divide-y divide-[#E2E8F0] dark:divide-[#2E325C]">
                  {[
                    {
                      num: '01',
                      to: '/opportunities?category=Student+Events',
                      label: 'Events & Parties',
                      active: isEventsActive,
                    },
                    {
                      num: '02',
                      to: '/opportunities?category=Hackathons',
                      label: 'Hackathons',
                      active: isHackathonsActive,
                    },
                    {
                      num: '03',
                      to: '/opportunities',
                      label: 'Opportunities',
                      active: isOpportunitiesActive,
                    },
                    {
                      num: '04',
                      to: '/opportunities?category=Internships',
                      label: 'Internships',
                      active: isInternshipsActive,
                    },
                    {
                      num: '05',
                      to: '/settings',
                      label: 'Settings (About · Articles · Sound)',
                      active: isSettingsActive,
                    },
                  ].map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setDrawerOpen(false)}
                        className="group flex items-center justify-between py-4 min-h-[54px]"
                      >
                        <div className="flex items-baseline gap-3.5 min-w-0">
                          <span className="font-mono text-xs text-[#0F766E] tabular-nums shrink-0">
                            {item.num}
                          </span>
                          <span
                            className={`font-display text-xl sm:text-2xl font-bold tracking-tight truncate transition-colors ${
                              item.active
                                ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                                : 'text-[#18181B] dark:text-[#FFFFFF]'
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                        <ArrowUpRight
                          className="w-5 h-5 text-[#52525B] dark:text-[#B9BFE3] group-hover:text-[#0F766E] shrink-0"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="px-5 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setLocationModalOpen(true);
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-[#0F766E] text-[#FFFFFF] text-sm font-bold flex items-center justify-center gap-2"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>My Location · {shortLocationBadge}</span>
                </button>
              </div>

              <div className="px-5 pt-6">
                <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] pb-2.5 border-b border-[#E2E8F0] dark:border-[#2E325C]">
                  Pages &amp; Student Tools
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-2.5 text-sm">
                  {[
                    { to: KNOWLEDGE_HUB_ENTRY, label: 'Articles & Knowledge Hub' },
                    { to: '/about', label: 'About BTC' },
                    { to: '/saved', label: `Saved (${savedCount})` },
                    { to: '/calendar', label: 'Calendar' },
                    { to: '/profile', label: 'Student Profile' },
                    { to: '/contribute', label: 'Post Opportunity' },
                    { to: '/notifications', label: `Alerts (${unreadCount})` },
                    { to: '/settings', label: 'Theme & Sound' },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className="min-h-[42px] flex items-center text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#FFFFFF] transition-colors"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-5 mt-5 border-t border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-between gap-3">
              <Link
                to="/settings"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-2"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Appearance &amp; Audio in Settings</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  resetIntroSeen();
                  navigate('/');
                }}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium"
              >
                Replay intro
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <LocationTriggerModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
      />
    </div>
  );
};
