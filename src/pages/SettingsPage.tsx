import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Compass,
  Info,
  Laptop,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  PlusCircle,
  RotateCcw,
  Shield,
  SkipForward,
  Sparkles,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import settingsStudioBackdrop from '../assets/images/settings_studio_backdrop_1797077925366.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { LocationTriggerModal } from '../components/LocationTriggerModal.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useTheme, type ThemeMode } from '../hooks/useTheme.ts';
import { fetchPublicConfig } from '../lib/api.ts';
import {
  buildWhatsappDirectUrl,
  resolveXProfileUrl,
  sanitizeWhatsappDigits,
} from '../lib/socialChannels.ts';
import type { PublicConfigResponse } from '../shared/types.ts';

const KNOWLEDGE_HUB_ENTRY = '/knowledge/leadership-in-motion-sdgs';
const WHATSAPP_PREF_KEY = 'btc_user_whatsapp_v1';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    savedIds,
    clearPreferences,
    clearProfile,
    clearSaved,
    resetOnboarding,
    resetIntroSeen,
  } = useAppStorage();
  const { theme, resolvedTheme, systemPrefersDark, setTheme } = useTheme();
  const {
    config: seasonalConfig,
    christmasMusicEnabled,
    christmasMusicPlaying,
    currentChristmasTrack,
    christmasPlaylist,
    setChristmasMusicEnabled,
    nextChristmasTrack,
    selectChristmasTrack,
  } = useSeasonal();

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [userWhatsapp, setUserWhatsapp] = useState(() => {
    try {
      return window.localStorage.getItem(WHATSAPP_PREF_KEY) || '';
    } catch {
      return '';
    }
  });
  const [whatsappSaved, setWhatsappSaved] = useState(false);

  useEffect(() => {
    void fetchPublicConfig()
      .then(setPublicConfig)
      .catch(() => {});
  }, []);

  const handleSaveWhatsappPreference = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDigits = sanitizeWhatsappDigits(userWhatsapp);
    if (!cleanDigits) return;
    try {
      window.localStorage.setItem(WHATSAPP_PREF_KEY, cleanDigits);
    } catch {
      // Ignore storage restrictions
    }
    setUserWhatsapp(cleanDigits);
    setWhatsappSaved(true);
    window.setTimeout(() => setWhatsappSaved(false), 3200);
  };

  const activeLocationLabel =
    profile.institution ||
    [profile.city, profile.state, profile.country].filter(Boolean).join(', ') ||
    'Not set yet (tap to pick UNILAG or GPS)';

  const btcWaLink =
    publicConfig?.whatsappChannelUrl ||
    (publicConfig?.whatsappDigits
      ? buildWhatsappDirectUrl(
          publicConfig.whatsappDigits,
          `Hi BTC! Connect my WhatsApp${userWhatsapp ? ` (+${userWhatsapp})` : ''}${
            profile.institution ? ` for ${profile.institution}` : ''
          } opportunity updates.`
        )
      : '');
  const btcXLink = resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle);

  return (
    <AppShell pageTitle="Settings" savedCount={savedIds.length} transparentHero={true}>
      <PageHeroBanner
        withNavOffset
        compact
        scrimVariant="slate"
        imageSrc={settingsStudioBackdrop}
        imageAlt="Minimalist editorial desk studio bathed in warm daylight"
        eyebrow="Workspace Preferences & Pages"
        title="Settings, Appearance & Hub"
        subtitle="Customize theme mode, festive audio soundtrack, location radar, app installation, WhatsApp alerts, and access About or Articles & Knowledge Hub."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">

        {/* Dedicated Pages moved out of primary header into clean editorial cards */}
        <section aria-label="BTC Publications and Info" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            to={KNOWLEDGE_HUB_ENTRY}
            className="group rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#171A30] p-6 flex items-start justify-between gap-4 hover:border-[#0F766E] transition-colors"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                <BookOpen className="w-4 h-4" />
                <span>Articles &amp; Knowledge Hub</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4] transition-colors">
                Editorial stories, cinematic view &amp; PDF downloads
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                Read deep dives on student leadership, global fellowships, and download illustrated full articles.
              </p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
          </Link>

          <Link
            to="/about"
            className="group rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 flex items-start justify-between gap-4 hover:border-[#0F766E] transition-colors"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                <Info className="w-4 h-4" />
                <span>About Beyond the Classroom</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4] transition-colors">
                Mission, verification standards &amp; support
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                Learn how BTC verifies every scholarship, campus party, hackathon, and internship listing.
              </p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
          </Link>
        </section>

        {/* Appearance: System / Light / Dark */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
                Appearance &amp; Theme
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                Follows your device theme automatically unless you pick Light or Dark below. Currently{' '}
                <strong>
                  {theme === 'system'
                    ? `Automatic (${systemPrefersDark ? 'Dark' : 'Light'} via System)`
                    : resolvedTheme === 'dark'
                      ? 'Dark'
                      : 'Light'}
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'system' as ThemeMode,
                  label: 'Automatic (System)',
                  desc: `Matches OS (${systemPrefersDark ? 'Dark' : 'Light'})`,
                  icon: Laptop,
                },
                {
                  id: 'light' as ThemeMode,
                  label: 'Light Mode',
                  desc: 'Crisp editorial daylight',
                  icon: Sun,
                },
                {
                  id: 'dark' as ThemeMode,
                  label: 'Dark Mode',
                  desc: 'Deep nocturnal focus',
                  icon: Moon,
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  aria-pressed={active}
                  className={`p-4 rounded-2xl border text-left flex items-start justify-between gap-3 transition-colors ${
                    active
                      ? 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#0D382B]/70'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#18181B] dark:text-[#FFFFFF]">
                      <Icon className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                      <span>{opt.label}</span>
                    </div>
                    <p className="text-xs text-[#52525B] dark:text-[#94A3B8]">{opt.desc}</p>
                  </div>
                  {active && <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Sound & Festive Auto-Playlist */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                <Music2 className="w-4 h-4" />
                <span>Festive Soundscape &amp; Audio</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
                Auto-Rotating Sound ({christmasMusicEnabled ? 'On by default' : 'Muted'})
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                {seasonalConfig.december_mode_enabled
                  ? 'Decembizzy festive soundtrack starts automatically and transitions cleanly between tracks.'
                  : 'Seasonal soundtrack pauses automatically outside December unless enabled.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setChristmasMusicEnabled(!christmasMusicEnabled)}
                aria-pressed={christmasMusicEnabled}
                className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                  christmasMusicEnabled
                    ? 'bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59]'
                    : 'border border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF]'
                }`}
              >
                {christmasMusicEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>{christmasMusicPlaying ? 'Playing · Mute' : 'Sound Enabled'}</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Turn Sound On</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={nextChristmasTrack}
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E]"
              >
                <SkipForward className="w-4 h-4" />
                <span>Next Track</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {christmasPlaylist.map((track) => {
              const isCurrent = currentChristmasTrack.index === track.index;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => selectChristmasTrack(track.index)}
                  className={`p-3.5 rounded-2xl border text-left transition-colors ${
                    isCurrent && christmasMusicEnabled
                      ? 'border-[#C9A24D] bg-[#FFFBF2] dark:bg-[#1E2524]'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E]'
                  }`}
                >
                  <p className="font-mono text-[11px] text-[#0F766E] dark:text-[#5EEAD4]">
                    Track {track.index + 1} / {track.total}
                  </p>
                  <p className="text-xs font-bold text-[#18181B] dark:text-[#FFFFFF] truncate mt-0.5">
                    {track.title}
                  </p>
                  <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8] truncate">
                    {track.vibe}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* My Location & WhatsApp Connection */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              <MapPin className="w-4 h-4" />
              <span>My Location &amp; Campus Radar</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
              {activeLocationLabel}
            </h2>
            <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
              Trigger GPS or switch to UNILAG, UI, OAU, Abuja, or worldwide remote streams for instant local discovery.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4" />
                <span>Set GPS / Change Campus</span>
              </button>
              <Link
                to="/interests"
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Update Interests</span>
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-[#86EFAC]">
              <MessageCircle className="w-4 h-4" />
              <span>Link Your WhatsApp &amp; X Channels</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
              Instant WhatsApp Drops
            </h2>
            <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
              Connect directly with BTC&apos;s WhatsApp updates or save your WhatsApp number so opportunity alerts reach you fast.
            </p>

            <form onSubmit={handleSaveWhatsappPreference} className="flex gap-2">
              <input
                type="tel"
                value={userWhatsapp}
                onChange={(e) => setUserWhatsapp(e.target.value)}
                placeholder="WhatsApp number (e.g. 2348012345678)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-xs sm:text-sm focus:outline-none focus:border-[#0F766E]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-[#FFFFFF] text-xs font-bold whitespace-nowrap"
              >
                {whatsappSaved ? 'Saved!' : 'Save Number'}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {btcWaLink && (
                <a
                  href={btcWaLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#15803D] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Open BTC WhatsApp</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              {btcXLink && (
                <a
                  href={btcXLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Follow {publicConfig?.xHandle || 'BTC'} on X</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </section>
        </div>

        {/* Install PWA + Account + Other Workspace Tools */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
            <Shield className="w-4 h-4" />
            <span>Install App, Profile &amp; More</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              to="/profile"
              className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <User className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <div>
                  <p className="text-xs font-bold">Student Profile &amp; CV</p>
                  <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8]">Cloud sync &amp; AI CV parse</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-60" />
            </Link>

            <Link
              to="/saved"
              className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Bookmark className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <div>
                  <p className="text-xs font-bold">Saved &amp; Tracker</p>
                  <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8]">{savedIds.length} bookmarked</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-60" />
            </Link>

            <Link
              to="/contribute"
              className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <PlusCircle className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <div>
                  <p className="text-xs font-bold">Post Opportunity</p>
                  <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8]">Submit campus or open calls</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-60" />
            </Link>

            <Link
              to="/admin"
              className="p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E] flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <div>
                  <p className="text-xs font-bold">Admin Console</p>
                  <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8]">Scout, WhatsApp &amp; Queue</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-60" />
            </Link>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-center gap-3">
            <PWAInstallButton variant="primary" />
            <button
              type="button"
              onClick={() => clearPreferences()}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Interests</span>
            </button>
            <button
              type="button"
              onClick={() => clearProfile()}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold"
            >
              Clear Profile Data
            </button>
            <button
              type="button"
              onClick={() => clearSaved()}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold"
            >
              Clear Bookmarks
            </button>
            <button
              type="button"
              onClick={() => resetOnboarding()}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold"
            >
              Replay Onboarding
            </button>
            <button
              type="button"
              onClick={() => {
                resetIntroSeen();
                window.location.href = '/';
              }}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold"
            >
              Replay Intro Experience
            </button>
          </div>
        </section>
      </div>

      <LocationTriggerModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
      />
    </AppShell>
  );
};
