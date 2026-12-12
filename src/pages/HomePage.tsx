import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  Compass,
  Film,
  Flame,
  Globe,
  Headphones,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import aboutLibraryImg from '../assets/images/about_editorial_library_1796260771870.jpg';
import homeCampusImg from '../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { DecemberShowcaseSection } from '../components/DecemberShowcaseSection.tsx';
import { DiscoveryTransparencyPanel } from '../components/DiscoveryTransparencyPanel.tsx';
import { KNOWLEDGE_MEDIA_MAP } from '../components/knowledge/knowledgeMedia.ts';
import { LocationTriggerModal } from '../components/LocationTriggerModal.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useWaitlistModal } from '../context/WaitlistContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  fetchAnnouncements,
  fetchOpportunities,
  fetchPersonalizedDiscovery,
  fetchPublicConfig,
  type PersonalizedFeedResponse,
} from '../lib/api.ts';
import { formatDeadlineSummary, formatWatDate, getTimeGreeting } from '../lib/dates.ts';
import {
  buildWhatsappDirectUrl,
  buildWhatsappShareUrl,
  formatOpportunityShareText,
  resolveXProfileUrl,
} from '../lib/socialChannels.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import {
  isEventOrExperienceOpportunity,
  normalizeOpportunityCategory,
  type Opportunity,
  type PlatformAnnouncement,
  type PublicConfigResponse,
} from '../shared/types.ts';

type SocialFeedTab =
  | 'trending'
  | 'events'
  | 'nearby'
  | 'hackathons'
  | 'internships'
  | 'scholarships';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { config: seasonalConfig } = useSeasonal();
  const isDecember = seasonalConfig.december_mode_enabled;

  const {
    preferences,
    profile,
    savedIds,
    toggleSavedId,
    readUpdateIds,
  } = useAppStorage();

  const { studentToken, studentUser } = useAuthSession();
  const { openWaitlistModal } = useWaitlistModal();

  const [searchQuery, setSearchQuery] = useState('');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [socialTab, setSocialTab] = useState<SocialFeedTab>('trending');
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [personalizedFeed, setPersonalizedFeed] = useState<PersonalizedFeedResponse | null>(
    null
  );
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([
        fetchOpportunities({ sort: 'closing_soon' }),
        fetchAnnouncements(),
        fetchPublicConfig().catch(() => null),
      ])
        .then(([opps, anns, cfg]) => {
          if (!active) return;
          setOpportunities(opps);
          setAnnouncements(anns);
          if (cfg) setPublicConfig(cfg);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    window.addEventListener('btc:opportunities-updated', load);
    window.addEventListener('btc:channels-updated', load);
    return () => {
      active = false;
      window.removeEventListener('btc:opportunities-updated', load);
      window.removeEventListener('btc:channels-updated', load);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const activeInterests =
      preferences.interests && preferences.interests.length > 0
        ? preferences.interests
        : preferences.tags || [];
    const activeCustom = preferences.customInterests || [];

    fetchPersonalizedDiscovery({
      token: studentToken,
      interests: activeInterests,
      customInterests: activeCustom,
      institution: studentUser?.profile.institution || profile.institution,
      country: studentUser?.profile.location_country || profile.country,
      state: studentUser?.profile.location_state || profile.state,
      city: studentUser?.profile.location_city || profile.city,
      lat: geoCoords?.lat ?? null,
      lng: geoCoords?.lng ?? null,
    })
      .then((res) => {
        if (active) setPersonalizedFeed(res);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    studentToken,
    studentUser,
    preferences.interests,
    preferences.customInterests,
    preferences.tags,
    profile.institution,
    profile.country,
    profile.state,
    profile.city,
    geoCoords,
    opportunities.length,
  ]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      window.setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [location.hash]);

  const unreadCount = useMemo(() => {
    const items = deriveInAppUpdates(opportunities, savedIds, preferences, announcements);
    return items.filter((item) => !readUpdateIds.includes(item.id)).length;
  }, [opportunities, savedIds, preferences, announcements, readUpdateIds]);

  const openOpportunities = useMemo(
    () =>
      opportunities.filter(
        (o) =>
          o.status !== 'expired' &&
          o.status !== 'cancelled' &&
          o.status !== 'archived'
      ),
    [opportunities]
  );

  const leadFeatured = useMemo(() => {
    if (isDecember) {
      const decEvent = openOpportunities.find(
        (o) =>
          o.featured &&
          (isEventOrExperienceOpportunity(o) ||
            o.title.toLowerCase().includes('decembizzy') ||
            o.title.toLowerCase().includes('unilag'))
      );
      if (decEvent) return decEvent;
    }
    return openOpportunities.find((o) => o.featured) || openOpportunities[0] || null;
  }, [openOpportunities, isDecember]);

  const greetingName = profile.name?.trim()
    ? profile.name.trim().split(' ')[0]
    : 'Student';

  const savedWhatsapp = useMemo(() => {
    try {
      return window.localStorage.getItem('btc_user_whatsapp_v1') || '';
    } catch {
      return '';
    }
  }, []);

  const btcWhatsappUrl = useMemo(() => {
    if (publicConfig?.whatsappChannelUrl) return publicConfig.whatsappChannelUrl;
    if (publicConfig?.whatsappDigits) {
      return buildWhatsappDirectUrl(
        publicConfig.whatsappDigits,
        `Hi BTC! Connect my WhatsApp${savedWhatsapp ? ` (+${savedWhatsapp})` : ''}${
          profile.institution ? ` for ${profile.institution}` : ''
        } opportunity updates.`
      );
    }
    return '';
  }, [publicConfig, savedWhatsapp, profile.institution]);

  const btcXUrl = resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(
      q ? `/opportunities?q=${encodeURIComponent(q)}&live=1` : '/opportunities'
    );
  };

  const handleFindNearby = () => {
    if (!('geolocation' in navigator)) {
      setLocationModalOpen(true);
      return;
    }
    setGeoBusy(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
        setSocialTab('nearby');
        setGeoBusy(false);
      },
      (err) => {
        setGeoBusy(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location access declined — tap Set Campus to choose UNILAG or your city.'
            : 'Unable to detect GPS right now — tap Set Campus to pick your area.'
        );
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 180000 }
    );
  };

  const socialFeedItems = useMemo(() => {
    const scoredRecommended = personalizedFeed?.buckets.recommendedForYou || [];
    const nearbyMatches = personalizedFeed?.buckets.nearby || [];

    if (socialTab === 'nearby') {
      if (nearbyMatches.length > 0) {
        return nearbyMatches.slice(0, 6).map((item) => ({
          opp: item.opportunity,
          reasons: item.reasons,
          distanceKm: item.distanceKm,
        }));
      }
      const campusQuery = (profile.city || profile.institution || 'UNILAG').toLowerCase();
      return openOpportunities
        .filter((o) =>
          `${o.location} ${o.institution} ${o.title}`.toLowerCase().includes(campusQuery)
        )
        .slice(0, 6)
        .map((opp) => ({ opp, reasons: ['Campus / City match'], distanceKm: null }));
    }

    if (socialTab === 'events') {
      return openOpportunities
        .filter((o) => isEventOrExperienceOpportunity(o) || Boolean(o.start_at))
        .slice(0, 6)
        .map((opp) => ({ opp, reasons: undefined, distanceKm: null }));
    }

    if (socialTab === 'hackathons') {
      return openOpportunities
        .filter((o) => {
          const cat = normalizeOpportunityCategory(o.category);
          return cat === 'Hackathons' || cat === 'Competitions';
        })
        .slice(0, 6)
        .map((opp) => ({ opp, reasons: undefined, distanceKm: null }));
    }

    if (socialTab === 'internships') {
      return openOpportunities
        .filter((o) => {
          const cat = normalizeOpportunityCategory(o.category);
          return cat === 'Internships' || cat === 'Graduate Trainee Programmes';
        })
        .slice(0, 6)
        .map((opp) => ({ opp, reasons: undefined, distanceKm: null }));
    }

    if (socialTab === 'scholarships') {
      return openOpportunities
        .filter((o) => {
          const cat = normalizeOpportunityCategory(o.category);
          return (
            cat === 'Scholarships' ||
            cat === 'Grants' ||
            cat === 'Fellowships'
          );
        })
        .slice(0, 6)
        .map((opp) => ({ opp, reasons: undefined, distanceKm: null }));
    }

    // Default 'trending' combines personalized matches + flagship featured & campus events
    const seen = new Set<string>();
    const combined: { opp: Opportunity; reasons?: string[]; distanceKm?: number | null }[] = [];
    for (const m of scoredRecommended) {
      if (!seen.has(m.opportunity.id)) {
        seen.add(m.opportunity.id);
        combined.push({ opp: m.opportunity, reasons: m.reasons, distanceKm: m.distanceKm });
      }
      if (combined.length >= 3) break;
    }
    for (const opp of openOpportunities) {
      if (!seen.has(opp.id)) {
        seen.add(opp.id);
        combined.push({ opp, reasons: undefined, distanceKm: null });
      }
      if (combined.length >= 6) break;
    }
    return combined;
  }, [socialTab, personalizedFeed, openOpportunities, profile.city, profile.institution]);

  const activeCampusLabel =
    profile.institution ||
    [profile.city, profile.state, profile.country].filter(Boolean).join(', ') ||
    'UNILAG · Lagos & Global';

  return (
    <AppShell
      pageTitle="Beyond the Classroom"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
      transparentHero={true}
    >
      {/* DECEMBIZZY HERO — Kinetic Festive Composition + Google-Like Everywhere Search */}
      <section
        aria-labelledby="hero-headline"
        className={`relative min-h-[610px] lg:min-h-[660px] flex flex-col justify-end text-[#FFFFFF] pt-24 sm:pt-28 pb-10 sm:pb-12 overflow-hidden ${
          isDecember ? 'bg-[#071D15]' : 'bg-[#111424]'
        }`}
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.07, opacity: 0.8 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 1 }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src={homeCampusImg}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center"
          />
        </motion.div>

        {/* Decembizzy ambient gold/ruby/emerald glow + contrast-protecting scrims */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            isDecember
              ? 'bg-gradient-to-r from-[#061A13]/92 via-[#09241B]/72 to-[#1D0B12]/48'
              : 'bg-gradient-to-r from-[#0B1020]/90 via-[#0B1020]/62 to-[#0B1020]/28'
          }`}
        />
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            isDecember
              ? 'bg-gradient-to-t from-[#061A13]/95 via-transparent to-[#071D15]/45'
              : 'bg-gradient-to-t from-[#0B1020]/88 via-transparent to-transparent'
          }`}
        />
        {isDecember && !shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            animate={{ opacity: [0.22, 0.38, 0.22], scale: [1, 1.05, 1] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-radial from-[#C9A24D]/35 via-[#991B1B]/20 to-transparent blur-3xl pointer-events-none"
          />
        )}

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-5"
            >
              <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-semibold tracking-wide text-[#FDE68A]">
                <span className="inline-flex items-center gap-1.5 text-[#5EEAD4]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{getTimeGreeting()}, {greetingName}</span>
                </span>
                <span aria-hidden="true" className="text-[#FFFFFF]/40">·</span>
                <span className={isDecember ? 'text-[#FDE68A]' : 'text-[#99F6E4]'}>
                  {isDecember
                    ? 'Decembizzy Season · Parties, Hackathons & Campus Drops'
                    : 'Verified Student Opportunities · UNILAG & Global'}
                </span>
              </div>

              <h1
                id="hero-headline"
                className="font-display text-[2.25rem] sm:text-[3.35rem] lg:text-[4rem] font-bold tracking-tight leading-[1.03] text-[#FFFFFF] text-balance max-w-2xl"
              >
                {isDecember
                  ? 'Decembizzy drops, campus parties & every opportunity beyond class.'
                  : 'Every opportunity worth finding beyond the classroom.'}
              </h1>

              <p className="text-sm sm:text-lg text-[#E2E8F0] max-w-xl leading-relaxed">
                Search UNILAG, Lagos, and the open web like Google—discover verified parties, hackathons, scholarships, internships, and stories even before departments post them.
              </p>

              {/* Google-Like Everywhere Search Bar */}
              <div className="space-y-2.5 max-w-xl">
                <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <label htmlFor="hero-search-input" className="sr-only">
                      Search UNILAG and global opportunities
                    </label>
                    <input
                      id="hero-search-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search UNILAG events, Detty December, SIWES, scholarships..."
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFFFFF] text-[#18181B] placeholder:text-[#52525B] text-sm border border-transparent focus:border-[#C9A24D] shadow-md"
                    />
                  </div>
                  <button
                    type="submit"
                    className={`min-h-[48px] px-5 rounded-xl text-sm font-bold transition-all whitespace-nowrap shrink-0 shadow-md inline-flex items-center justify-center gap-1.5 ${
                      isDecember
                        ? 'bg-[#C9A24D] hover:bg-[#DFBC6C] text-[#082218]'
                        : 'bg-[#0F766E] hover:bg-[#0D9488] text-[#FFFFFF]'
                    }`}
                  >
                    <Globe className="w-4 h-4" aria-hidden="true" />
                    <span>Search Everywhere</span>
                  </button>
                </form>
              </div>

              {/* Clean Hero Action Row including Articles CTA + WhatsApp Connect */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  to="/opportunities?category=Student+Events"
                  className="min-h-[46px] px-5 rounded-xl bg-[#FFFFFF] text-[#111424] hover:bg-[#CCFBF1] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>{isDecember ? 'Events & Parties' : 'Explore Events'}</span>
                </Link>

                <Link
                  to="/knowledge/leadership-in-motion-sdgs"
                  className="min-h-[46px] px-4 rounded-xl bg-[#0F766E]/90 hover:bg-[#0D9488] border border-[#5EEAD4]/35 text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-[#99F6E4]" aria-hidden="true" />
                  <span>Articles &amp; Knowledge Hub</span>
                </Link>

                {btcWhatsappUrl ? (
                  <a
                    href={btcWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Link WhatsApp</span>
                  </a>
                ) : (
                  <Link
                    to="/settings"
                    className="min-h-[46px] px-4 rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/22 border border-[#FFFFFF]/25 text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#86EFAC]" aria-hidden="true" />
                    <span>Link WhatsApp</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => openWaitlistModal('home_hero')}
                  className="min-h-[46px] px-4 rounded-xl border border-[#FFFFFF]/25 hover:border-[#C9A24D] bg-[#0B1020]/50 backdrop-blur-md text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                  <span>Email Alerts</span>
                </button>
              </div>
            </motion.div>

            {/* Right Kinetic Drop Card */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div
                className={`rounded-3xl p-6 sm:p-7 shadow-2xl border space-y-4 ${
                  isDecember
                    ? 'bg-[#FFFDF7] dark:bg-[#13221D]/96 text-[#18181B] dark:text-[#FFFFFF] border-[#C9A24D]/45'
                    : 'bg-[#FBF9F5] dark:bg-[#171A30]/96 text-[#1C1917] dark:text-[#FFFFFF] border-[#E5E0D5] dark:border-[#2E325C]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] text-[#991B1B] dark:text-[#FDE68A]">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isDecember ? 'Hot Decembizzy Drop' : 'Featured Live Drop'}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#57534E] dark:text-[#B9BFE3]">
                    {leadFeatured ? leadFeatured.mode : 'Verified'}
                  </span>
                </div>

                {loading ? (
                  <div className="space-y-3 py-4 animate-pulse">
                    <div className="h-4 w-2/3 bg-[#E5E0D5] dark:bg-[#2E325C] rounded" />
                    <div className="h-6 w-full bg-[#E5E0D5] dark:bg-[#2E325C] rounded" />
                    <div className="h-4 w-1/2 bg-[#E5E0D5] dark:bg-[#2E325C] rounded" />
                  </div>
                ) : leadFeatured ? (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-[#57534E] dark:text-[#B9BFE3]">
                      {leadFeatured.category} ·{' '}
                      {leadFeatured.verified_at
                        ? `Verified ${formatWatDate(leadFeatured.verified_at)}`
                        : 'Editorial Check'}
                    </p>
                    <Link to={`/opportunities/${leadFeatured.slug}`} className="group block">
                      <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug text-[#1C1917] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4] transition-colors">
                        {leadFeatured.title}
                      </h2>
                    </Link>
                    <p className="text-sm text-[#57534E] dark:text-[#B9BFE3] line-clamp-2 leading-relaxed">
                      {leadFeatured.summary}
                    </p>
                    <div className="pt-3 border-t border-[#E5E0D5] dark:border-[#2E325C] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FFFFFF] truncate">
                          {leadFeatured.organiser}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#57534E] dark:text-[#94A3B8] truncate">
                          {formatDeadlineSummary(leadFeatured.deadline_at, leadFeatured.status)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={buildWhatsappShareUrl(
                            formatOpportunityShareText(leadFeatured, window.location.origin).whatsappText
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Share on WhatsApp"
                          className="min-h-[38px] min-w-[38px] rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] dark:bg-[#0D2A1F] text-[#15803D] dark:text-[#86EFAC] inline-flex items-center justify-center hover:bg-[#15803D] hover:text-[#FFFFFF] transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        <Link
                          to={`/opportunities/${leadFeatured.slug}`}
                          className="min-h-[38px] px-4 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F766E] transition-colors whitespace-nowrap"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#57534E] dark:text-[#B9BFE3]">
                    Verified student opportunities updated across campuses.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* DECEMBER SEASONAL SHOWCASE (Countdown · Santa's Picks · December Events) */}
      <DecemberShowcaseSection />

      {/* SOCIAL-STYLE LIVE OPPORTUNITY STREAM */}
      <section
        id="personalized"
        aria-labelledby="social-stream-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-12 sm:py-16 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Live Social Opportunity Stream</span>
              </p>
              <h2
                id="social-stream-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
              >
                Scroll the feed: UNILAG, campus &amp; global picks
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                Active radar: <strong>{activeCampusLabel}</strong>. Switch streams below or open the infinite scroll feed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={geoBusy}
                onClick={handleFindNearby}
                className="min-h-[42px] px-4 rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] dark:bg-[#132625] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5 hover:border-[#0F766E] transition-colors disabled:opacity-60"
              >
                {geoBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{geoCoords ? 'GPS Active' : 'Detect GPS'}</span>
              </button>

              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] inline-flex items-center gap-1.5 transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
                <span>Set Campus</span>
              </button>

              <Link
                to="/opportunities"
                className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Open Full Feed</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {geoError && (
            <p className="text-xs text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#231D12] border border-[#FDE68A] dark:border-[#4D3B19] rounded-xl px-4 py-2.5">
              {geoError}
            </p>
          )}

          {/* Sleek Stream Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {(
              [
                { id: 'trending', label: 'For You & Trending' },
                { id: 'events', label: isDecember ? 'Events & Parties' : 'Student Events' },
                { id: 'nearby', label: 'Near My Location' },
                { id: 'hackathons', label: 'Hackathons' },
                { id: 'internships', label: 'Internships & SIWES' },
                { id: 'scholarships', label: 'Scholarships & Grants' },
              ] as const
            ).map((tab) => {
              const active = socialTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSocialTab(tab.id)}
                  className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] shadow-xs'
                      : 'border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#171A30] text-[#52525B] dark:text-[#CBD5E1] hover:border-[#0F766E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-80 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#171A30] animate-pulse"
                  />
                ))}
              </div>
            ) : socialFeedItems.length === 0 ? (
              <motion.div
                key={`empty-${socialTab}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#171A30] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-display text-lg font-semibold">
                    No local listings pinned for this exact filter yet
                  </p>
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    Run a live Google-style web search inside Explore to scout fresh UNILAG &amp; global openings immediately.
                  </p>
                </div>
                <Link
                  to={`/opportunities?q=${encodeURIComponent(profile.institution || profile.city || 'UNILAG')}&live=1`}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-2 shrink-0"
                >
                  <Globe className="w-4 h-4" />
                  <span>Search Live Web</span>
                </Link>
              </motion.div>
            ) : (
              <motion.div
                key={socialTab}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {socialFeedItems.map((item, idx) => (
                  <motion.div
                    key={item.opp.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.08 }}
                    transition={{
                      duration: 0.32,
                      delay: Math.min(idx * 0.04, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <OpportunityCard
                      opportunity={item.opp}
                      isSaved={savedIds.includes(item.opp.id)}
                      onToggleSave={toggleSavedId}
                      reasons={item.reasons}
                      distanceKm={item.distanceKm}
                    />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* WhatsApp + Infinite Scroll Prompt */}
          <div className="rounded-2xl border border-[#D8E2DC] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#171A30] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>WhatsApp &amp; X Instant Campus Alerts</span>
              </p>
              <p className="text-sm sm:text-base font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                Want UNILAG &amp; global drops sent to your WhatsApp automatically?
              </p>
              <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                {savedWhatsapp
                  ? `Connected WhatsApp (+${savedWhatsapp}). Update anytime inside Settings.`
                  : 'Connect your WhatsApp number or join the live channel inside Settings.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {btcWhatsappUrl && (
                <a
                  href={btcWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Open WhatsApp</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              {btcXUrl && (
                <a
                  href={btcXUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Follow {publicConfig?.xHandle || 'BTC'} on X</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              <Link
                to="/settings"
                className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E]"
              >
                <span>{savedWhatsapp ? 'Manage WhatsApp' : 'Link WhatsApp'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[42px] px-4 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>Keep Scrolling Feed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KNOWLEDGE HUB FEATURE — Standalone Editorial & PDF Download */}
      <section
        aria-labelledby="knowledge-spotlight-heading"
        className="bg-[#06231B] text-[#FFFFFF] py-12 sm:py-16 border-b border-[#0D3B2E]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl border border-[#34D399]/25 bg-[#082E24] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-lg">
            <div className="lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tracking-wide text-[#5EEAD4]">
                  <span>Articles &amp; Knowledge Hub</span>
                  <span aria-hidden="true">·</span>
                  <span>Read · Listen · Documentary · PDF</span>
                </div>
                <h2
                  id="knowledge-spotlight-heading"
                  className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-[1.12] text-[#FFFFFF] text-balance"
                >
                  Leadership in Motion: Turning the Sustainable Development Goals into Reality
                </h2>
                <p className="text-sm sm:text-base text-[#D1FAE5]/90 leading-relaxed max-w-2xl">
                  Read the full editorial feature, listen with multi-voice narration, watch the cinematic documentary, or export a beautifully illustrated PDF copy.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/knowledge/leadership-in-motion-sdgs?mode=cinematic"
                  className="min-h-[46px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] border border-[#5EEAD4]/40 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
                >
                  <Film className="w-4 h-4" aria-hidden="true" />
                  <span>Watch Cinematic Story</span>
                </Link>
                <Link
                  to="/knowledge/leadership-in-motion-sdgs?mode=listen"
                  className="min-h-[46px] px-4 rounded-xl bg-[#0D3D30] border border-[#34D399]/35 hover:border-[#5EEAD4] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Headphones className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                  <span>Listen</span>
                </Link>
                <Link
                  to="/knowledge"
                  className="min-h-[46px] px-4 rounded-xl border border-[#FFFFFF]/20 hover:border-[#FFFFFF]/45 text-[#ECFDF5] text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-[#A7F3D0]" aria-hidden="true" />
                  <span>All articles &amp; PDF</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full overflow-hidden">
              <img
                src={KNOWLEDGE_MEDIA_MAP['sustainable-future'].src}
                alt={KNOWLEDGE_MEDIA_MAP['sustainable-future'].alt}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#082E24]/90 via-[#082E24]/30 to-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CLEAN EDITORIAL FINALE */}
      <section
        aria-labelledby="about-btc-heading"
        className="bg-[#F8FAFC] dark:bg-[#0D101D] text-[#18181B] dark:text-[#FFFFFF] py-12 sm:py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
                About Beyond the Classroom
              </p>
              <h2
                id="about-btc-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-[1.14] text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Real campus &amp; global opportunities—even before faculty boards post them.
              </h2>
              <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                From UNILAG and Nigerian universities to worldwide internships, hackathons, scholarships, and creative festivals, every listing carries verified links and clear timelines.
              </p>

              <ul className="space-y-2 text-sm text-[#18181B] dark:text-[#E2E8F0]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Direct official sources, WhatsApp group sharing, and live web search.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Automatic light/dark system appearance and sound settings inside Settings.</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/about"
                  className="min-h-[44px] px-5 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>About &amp; Standards</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/contribute"
                  className="min-h-[44px] px-5 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] text-xs sm:text-sm font-semibold inline-flex items-center transition-colors"
                >
                  Post Opportunity
                </Link>
                <button
                  type="button"
                  onClick={() => openWaitlistModal('home_footer_cta')}
                  className="min-h-[44px] px-5 rounded-xl border border-[#0F766E]/45 text-[#0F766E] dark:text-[#5EEAD4] hover:bg-[#F0FDFA] dark:hover:bg-[#132625] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Join Waitlist</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#2E325C] shadow-sm bg-[#FFFFFF] dark:bg-[#1A1E36]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <img
                  src={aboutLibraryImg}
                  alt="Students studying and preparing opportunity applications together"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>
          </div>

          <DiscoveryTransparencyPanel compact />
        </div>
      </section>

      <LocationTriggerModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
      />
    </AppShell>
  );
};
