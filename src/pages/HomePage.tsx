import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Film,
  Headphones,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import aboutLibraryImg from '../assets/images/about_editorial_library_1796260771870.jpg';
import homeCampusImg from '../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import workshopImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { DecemberShowcaseSection } from '../components/DecemberShowcaseSection.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { KNOWLEDGE_MEDIA_MAP } from '../components/knowledge/knowledgeMedia.ts';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useWaitlistModal } from '../context/WaitlistContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  fetchAnnouncements,
  fetchOpportunities,
  fetchPersonalizedDiscovery,
  type PersonalizedFeedResponse,
} from '../lib/api.ts';
import {
  formatDeadlineSummary,
  formatWatDate,
  getTimeGreeting,
  getVerifiedRemainingTime,
} from '../lib/dates.ts';
import { computeCategoryAndPillarCounts } from '../lib/opportunityIntelligence.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import {
  CATEGORY_PILLARS,
  isEventOrExperienceOpportunity,
  type CategoryPillarAccentTone,
  type Opportunity,
  type PersonalizedDiscoveryBuckets,
  type PlatformAnnouncement,
} from '../shared/types.ts';

function getPillarSurfaceClasses(tone: CategoryPillarAccentTone): {
  card: string;
  eyebrow: string;
  count: string;
  body: string;
  tagLink: string;
} {
  switch (tone) {
    case 'emerald':
      return {
        card: 'bg-[#0C2F27] text-[#FBF9F5] border-[#1A4D41] hover:border-[#5EEAD4]/60',
        eyebrow: 'text-[#5EEAD4]',
        count: 'text-[#99F6E4]',
        body: 'text-[#D1FAE5]/85',
        tagLink: 'text-[#A7F3D0] hover:text-[#FFFFFF]',
      };
    case 'indigo':
      return {
        card: 'bg-[#1D2766] text-[#F8FAFC] border-[#2E3C94] hover:border-[#A5B4FC]/70',
        eyebrow: 'text-[#A5B4FC]',
        count: 'text-[#C7D2FE]',
        body: 'text-[#E0E7FF]/85',
        tagLink: 'text-[#C7D2FE] hover:text-[#FFFFFF]',
      };
    case 'teal':
      return {
        card: 'bg-[#161822] text-[#FBF9F5] border-[#2C3042] hover:border-[#5EEAD4]/60',
        eyebrow: 'text-[#5EEAD4]',
        count: 'text-[#CBD5E1]',
        body: 'text-[#CBD5E1]',
        tagLink: 'text-[#94A3B8] hover:text-[#FFFFFF]',
      };
    case 'violet':
      return {
        card: 'bg-[#F5F2FA] dark:bg-[#221D3D] text-[#18181B] dark:text-[#FFFFFF] border-[#DDD3EE] dark:border-[#393066] hover:border-[#6D28D9]',
        eyebrow: 'text-[#5B21B6] dark:text-[#C4B5FD]',
        count: 'text-[#5B21B6] dark:text-[#DDD6FE]',
        body: 'text-[#4C455C] dark:text-[#CBD5E1]',
        tagLink: 'text-[#5B21B6] dark:text-[#C4B5FD] hover:underline',
      };
    case 'amber':
      return {
        card: 'bg-[#FBF6EC] dark:bg-[#231F18] text-[#1C1917] dark:text-[#FBF9F5] border-[#E6DAC2] dark:border-[#473D2B] hover:border-[#B45309]',
        eyebrow: 'text-[#9A3412] dark:text-[#FBBF24]',
        count: 'text-[#9A3412] dark:text-[#FCD34D]',
        body: 'text-[#57534E] dark:text-[#D6D3D1]',
        tagLink: 'text-[#7C2D12] dark:text-[#FDE68A] hover:underline',
      };
    case 'vermilion':
      return {
        card: 'bg-[#FAF5F3] dark:bg-[#26191B] text-[#18181B] dark:text-[#FFFFFF] border-[#EBDAD4] dark:border-[#4D2E33] hover:border-[#BE123C]',
        eyebrow: 'text-[#9F1239] dark:text-[#FDA4AF]',
        count: 'text-[#9F1239] dark:text-[#FECDD3]',
        body: 'text-[#52525B] dark:text-[#CBD5E1]',
        tagLink: 'text-[#9F1239] dark:text-[#FDA4AF] hover:underline',
      };
    case 'slate':
    default:
      return {
        card: 'bg-[#F1F5F9] dark:bg-[#191E34] text-[#18181B] dark:text-[#FFFFFF] border-[#CBD5E1] dark:border-[#2E345C] hover:border-[#0F766E]',
        eyebrow: 'text-[#0F766E] dark:text-[#5EEAD4]',
        count: 'text-[#0F766E] dark:text-[#5EEAD4]',
        body: 'text-[#475569] dark:text-[#CBD5E1]',
        tagLink: 'text-[#0F766E] dark:text-[#5EEAD4] hover:underline',
      };
  }
}

const PILLAR_GRID_SPANS: string[] = [
  'md:col-span-7',
  'md:col-span-5',
  'md:col-span-4',
  'md:col-span-4',
  'md:col-span-4',
  'md:col-span-6',
  'md:col-span-6',
];

const JOURNEY_STEPS: {
  step: string;
  label: string;
  headline: string;
  description: string;
  actionLabel: string;
  actionTo: string;
  previewTitle: string;
  previewLine: string;
}[] = [
  {
    step: '01',
    label: 'Discover',
    headline: 'Find opportunities aligned with your goals.',
    description:
      'Filter verified scholarships, internships, fellowships, and campus experiences by track, mode, and deadline without group-chat noise.',
    actionLabel: 'Browse opportunities',
    actionTo: '/opportunities',
    previewTitle: 'Curated Student Index',
    previewLine: '7 Permanent Tracks · Scholarships · Internships · Events · Online or Physical',
  },
  {
    step: '02',
    label: 'Personalise',
    headline: 'Separate campus proximity from global eligibility.',
    description:
      'Set your academic focus, institution, and city once to surface nearby campus programmes alongside open remote fellowships.',
    actionLabel: 'Configure preferences',
    actionTo: '/interests',
    previewTitle: 'Tailored Student Feed',
    previewLine: 'Institution-aware · Location-smart · Real matching signals',
  },
  {
    step: '03',
    label: 'Prepare',
    headline: 'Learn from leaders and build clarity.',
    description:
      'Step inside interactive stories in our Knowledge Hub and read eligibility breakdowns before committing effort to an application.',
    actionLabel: 'Open Knowledge Hub',
    actionTo: '/knowledge/leadership-in-motion-sdgs',
    previewTitle: 'Knowledge Hub & Guides',
    previewLine: 'Cinematic Stories · Multi-Voice Narration · Application Readiness',
  },
  {
    step: '04',
    label: 'Participate',
    headline: 'Apply directly through verified official links.',
    description:
      'Jump straight to the organiser’s verified portal, check event schedules separately from deadlines, and export dates to your calendar.',
    actionLabel: 'Open schedule calendar',
    actionTo: '/calendar',
    previewTitle: 'Direct Verification & Schedule',
    previewLine: 'Event Schedules · WAT Deadlines · One-click .ics export',
  },
  {
    step: '05',
    label: 'Grow',
    headline: 'Track momentum across every semester.',
    description:
      'Organise saved roles from Interested to Applied and carry every workshop, internship, or campus role into your next milestone.',
    actionLabel: 'Open saved tracker',
    actionTo: '/saved',
    previewTitle: 'Continuous Momentum',
    previewLine: 'Interested · Preparing · Applied · Completed',
  },
];

type EventFilterTab = 'all' | 'week' | 'physical' | 'online';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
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
  const [loading, setLoading] = useState(true);
  const [activeJourneyIdx, setActiveJourneyIdx] = useState(0);
  const [eventFilterTab, setEventFilterTab] = useState<EventFilterTab>('all');

  const [personalizedFeed, setPersonalizedFeed] = useState<PersonalizedFeedResponse | null>(
    null
  );
  const [personalizedTab, setPersonalizedTab] =
    useState<keyof PersonalizedDiscoveryBuckets>('recommendedForYou');
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([
        fetchOpportunities({ sort: 'closing_soon' }),
        fetchAnnouncements(),
      ])
        .then(([opps, anns]) => {
          if (!active) return;
          setOpportunities(opps);
          setAnnouncements(anns);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    window.addEventListener('btc:opportunities-updated', load);
    return () => {
      active = false;
      window.removeEventListener('btc:opportunities-updated', load);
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

  const { pillarCounts } = useMemo(
    () => computeCategoryAndPillarCounts(openOpportunities),
    [openOpportunities]
  );

  const featuredList = useMemo(() => {
    const picks = openOpportunities.filter((o) => o.featured);
    const pool = picks.length >= 4 ? picks : [...picks, ...openOpportunities.filter((o) => !o.featured)];
    return pool.slice(0, 4);
  }, [openOpportunities]);

  const leadFeatured = featuredList[0] || null;
  const supportingFeatured = featuredList.slice(1, 4);

  const closingSoonList = useMemo(() => {
    const nowMs = Date.now();
    return openOpportunities
      .filter((o) => {
        if (!o.deadline_at) return false;
        const ms = Date.parse(o.deadline_at);
        return !Number.isNaN(ms) && ms > nowMs;
      })
      .sort(
        (a, b) =>
          Date.parse(a.deadline_at || '') - Date.parse(b.deadline_at || '')
      )
      .slice(0, 5);
  }, [openOpportunities]);

  const latestVerifiedList = useMemo(() => {
    return [...openOpportunities]
      .sort(
        (a, b) =>
          Date.parse(b.published_at || b.created_at) -
          Date.parse(a.published_at || a.created_at)
      )
      .slice(0, 3);
  }, [openOpportunities]);

  const upcomingEventsPool = useMemo(() => {
    const nowMs = Date.now();
    return openOpportunities
      .filter((o) => isEventOrExperienceOpportunity(o) || Boolean(o.start_at))
      .filter((o) => {
        const refIso = o.start_at || o.deadline_at;
        if (!refIso) return true;
        const ms = Date.parse(refIso);
        return Number.isNaN(ms) || ms >= nowMs - 12 * 60 * 60 * 1000;
      })
      .sort((a, b) => {
        const aMs = a.start_at
          ? Date.parse(a.start_at)
          : a.deadline_at
            ? Date.parse(a.deadline_at)
            : Number.MAX_SAFE_INTEGER;
        const bMs = b.start_at
          ? Date.parse(b.start_at)
          : b.deadline_at
            ? Date.parse(b.deadline_at)
            : Number.MAX_SAFE_INTEGER;
        return aMs - bMs;
      });
  }, [openOpportunities]);

  const filteredEvents = useMemo(() => {
    const nowMs = Date.now();
    return upcomingEventsPool
      .filter((ev) => {
        if (eventFilterTab === 'week') {
          const refIso = ev.start_at || ev.deadline_at;
          if (!refIso) return false;
          const diffDays = (Date.parse(refIso) - nowMs) / (24 * 60 * 60 * 1000);
          return diffDays >= -0.35 && diffDays <= 7;
        }
        if (eventFilterTab === 'physical') {
          return ev.mode === 'Physical' || ev.mode === 'Hybrid';
        }
        if (eventFilterTab === 'online') {
          return ev.mode === 'Online' || ev.mode === 'Hybrid';
        }
        return true;
      })
      .slice(0, 3);
  }, [upcomingEventsPool, eventFilterTab]);

  const liveStats = useMemo(() => {
    const countries = new Set<string>();
    const institutions = new Set<string>();
    for (const o of openOpportunities) {
      for (const c of o.eligible_countries || []) {
        if (c && c.trim()) countries.add(c.trim());
      }
      if (o.opportunity_location?.country) countries.add(o.opportunity_location.country);
      if (o.institution && o.institution !== 'Multi-institution / Open') {
        institutions.add(o.institution);
      }
    }
    return {
      openCount: openOpportunities.length,
      eventsCount: upcomingEventsPool.length,
      regionsCount: Math.max(countries.size, 1),
      tracksCount: CATEGORY_PILLARS.length,
    };
  }, [openOpportunities, upcomingEventsPool.length]);

  const greetingName = profile.name?.trim()
    ? profile.name.trim().split(' ')[0]
    : 'Student';

  const activeJourney = JOURNEY_STEPS[activeJourneyIdx] || JOURNEY_STEPS[0];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/opportunities?q=${encodeURIComponent(q)}` : '/opportunities');
  };

  const handleFindNearby = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('Device location is unavailable here. Set your city and state in Onboarding or Profile.');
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
        setPersonalizedTab('nearby');
        setGeoBusy(false);
      },
      (err) => {
        setGeoBusy(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was declined. Set your state or city in Profile instead.'
            : 'Unable to detect device location right now.'
        );
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 180000 }
    );
  };

  const personalizedBuckets = personalizedFeed?.buckets;
  const activePersonalizedList = personalizedBuckets
    ? personalizedBuckets[personalizedTab] || []
    : [];
  const hasPersonalContext = Boolean(
    (personalizedFeed?.activeContext.interestsCount || 0) > 0 ||
      personalizedFeed?.activeContext.institution ||
      personalizedFeed?.activeContext.city ||
      personalizedFeed?.activeContext.state ||
      personalizedFeed?.activeContext.country ||
      geoCoords
  );

  return (
    <AppShell
      pageTitle="Beyond the Classroom"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
      transparentHero={true}
    >
      {/* HERO — Asymmetric Editorial Composition + Live Index Strip */}
      <section
        aria-labelledby="hero-headline"
        className="relative min-h-[620px] lg:min-h-[680px] flex flex-col justify-end text-[#FFFFFF] pt-24 sm:pt-28 pb-10 sm:pb-12 overflow-hidden bg-[#111424]"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.07, opacity: 0.85 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 1 }}
          transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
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

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1020]/88 via-[#0B1020]/58 to-[#0B1020]/24"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/85 via-transparent to-transparent"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-semibold tracking-wide text-[#99F6E4]">
                <span>{getTimeGreeting()}, {greetingName}</span>
                <span aria-hidden="true">·</span>
                <span>Student Opportunity &amp; Experience Intelligence</span>
              </div>

              <h1
                id="hero-headline"
                className="font-display text-[2.35rem] sm:text-[3.5rem] lg:text-[4.25rem] font-bold tracking-tight leading-[1.03] text-[#FFFFFF] text-balance max-w-2xl"
              >
                There is more to discover beyond the classroom.
              </h1>

              <p className="text-base sm:text-lg text-[#E2E8F0] max-w-xl leading-relaxed">
                Verified scholarships, internships, fellowships, hackathons, volunteering, and live campus experiences—structured clearly across disciplines, campuses, and countries.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/opportunities"
                  className="min-h-[48px] px-6 rounded-xl bg-[#FFFFFF] text-[#111424] hover:bg-[#CCFBF1] text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <span>Discover Opportunities</span>
                  <ArrowRight className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                </Link>

                <Link
                  to="/opportunities/category/events-experiences"
                  className="min-h-[48px] px-5 rounded-xl bg-[#1D2766]/90 backdrop-blur-md border border-[#A5B4FC]/40 text-[#FFFFFF] hover:bg-[#273486] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#A5B4FC]" aria-hidden="true" />
                  <span>Campus Events</span>
                </Link>

                <button
                  type="button"
                  onClick={() => openWaitlistModal('home_hero')}
                  className="min-h-[48px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Join Alert Waitlist</span>
                </button>
              </div>

              <form
                onSubmit={handleSearch}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1"
              >
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="hero-search-input" className="sr-only">
                    Search opportunities
                  </label>
                  <input
                    id="hero-search-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search scholarships, SIWES, DevFest, AI grants..."
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFFFFF] text-[#18181B] placeholder:text-[#52525B] text-sm border border-transparent focus:border-[#0F766E] shadow-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 rounded-xl bg-[#111424] border border-[#FFFFFF]/25 text-[#FFFFFF] hover:bg-[#0F766E] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  Search Index
                </button>
              </form>
            </motion.div>

            {/* Right Editorial Lead Dispatch Panel */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.75, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl bg-[#FBF9F5] dark:bg-[#171A30]/96 text-[#1C1917] dark:text-[#FFFFFF] p-6 sm:p-7 shadow-2xl border border-[#E5E0D5] dark:border-[#2E325C] space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="uppercase tracking-[0.12em] text-[#0F766E] dark:text-[#5EEAD4]">
                    Opportunity of the Week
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
                    <div className="pt-3 border-t border-[#E5E0D5] dark:border-[#2E325C] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FFFFFF] truncate">
                          {leadFeatured.organiser}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#57534E] dark:text-[#94A3B8] truncate">
                          {formatDeadlineSummary(leadFeatured.deadline_at, leadFeatured.status)}
                        </p>
                      </div>
                      <Link
                        to={`/opportunities/${leadFeatured.slug}`}
                        className="min-h-[40px] px-4 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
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

          {/* Live Index Bar — Grounded strictly in actual catalog records */}
          <div className="border-t border-[#FFFFFF]/15 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
            <div>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#FFFFFF]">
                {loading ? '—' : liveStats.openCount}
              </p>
              <p className="text-xs text-[#CBD5E1]">Open verified listings</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#99F6E4]">
                {loading ? '—' : liveStats.eventsCount}
              </p>
              <p className="text-xs text-[#CBD5E1]">Events, hackathons &amp; mixers</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#A5B4FC]">
                {liveStats.tracksCount}
              </p>
              <p className="text-xs text-[#CBD5E1]">Permanent opportunity pillars</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#FFFFFF]">
                {loading ? '—' : `${liveStats.regionsCount}+`}
              </p>
              <p className="text-xs text-[#CBD5E1]">Eligible countries &amp; global tracks</p>
            </div>
          </div>
        </div>
      </section>

      {/* DECEMBER SEASONAL SHOWCASE (TOGGLED VIA ADMIN SEASONAL CONTROLS) */}
      <DecemberShowcaseSection />

      {/* 7 PERMANENT CATEGORY PILLARS — Art-Directed Asymmetric Index */}
      <section
        aria-labelledby="pillars-heading"
        className="bg-[#FFFFFF] dark:bg-[#0D101D] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E5E0D5] dark:border-[#222742]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
                Structured Opportunity Architecture
              </p>
              <h2
                id="pillars-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Seven pillars covering academic, career &amp; campus life
              </h2>
            </div>
            <Link
              to="/opportunities"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Browse full index</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
            {CATEGORY_PILLARS.map((pillar, idx) => {
              const count = pillarCounts[pillar.slug] || 0;
              const tone = getPillarSurfaceClasses(pillar.accentTone);
              const span = PILLAR_GRID_SPANS[idx] || 'md:col-span-4';

              return (
                <motion.article
                  key={pillar.slug}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: 0.42,
                    delay: idx * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`${span} rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors ${tone.card}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className={`font-mono text-xs font-bold uppercase tracking-[0.12em] ${tone.eyebrow}`}>
                        {pillar.code} · {pillar.shortTitle}
                      </span>
                      <span className={`font-mono tabular-nums text-xs font-semibold ${tone.count}`}>
                        {count > 0 ? `${count} open` : 'Open archive'}
                      </span>
                    </div>

                    <Link
                      to={`/opportunities/category/${pillar.slug}`}
                      className="group block"
                    >
                      <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-snug group-hover:underline">
                        {pillar.title}
                      </h3>
                    </Link>

                    <p className={`text-sm leading-relaxed ${tone.body}`}>
                      {pillar.tagline}
                    </p>

                    <p className={`text-xs leading-relaxed ${tone.body}`}>
                      {pillar.categories.join(' · ')}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-current/12 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
                      {pillar.featuredTags.slice(0, 3).map((tag) => (
                        <Link
                          key={tag}
                          to={`/opportunities?pillar=${encodeURIComponent(pillar.slug)}&tag=${encodeURIComponent(tag)}`}
                          className={tone.tagLink}
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>

                    <Link
                      to={`/opportunities/category/${pillar.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Open track</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* THIS WEEK ON CAMPUS & STUDENT EVENTS — Youth Culture Editorial Band */}
      <section
        aria-labelledby="campus-events-heading"
        className="bg-[#111424] text-[#F8FAFC] py-14 sm:py-20 border-b border-[#24294A]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A5B4FC]">
                Events, Concerts, Hackathons &amp; Mixers
              </p>
              <h2
                id="campus-events-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#FFFFFF] text-balance"
              >
                This week on campus &amp; upcoming student experiences
              </h2>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                Separate event dates and physical venues from application deadlines—from campus acoustic nights and DevFests to online build weeks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'All Upcoming' },
                  { id: 'week', label: 'This Week' },
                  { id: 'physical', label: 'Campus / In-Person' },
                  { id: 'online', label: 'Online / Hybrid' },
                ] as const
              ).map((tab) => {
                const active = eventFilterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEventFilterTab(tab.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#A5B4FC] bg-[#3948D8] text-[#FFFFFF]'
                        : 'border-[#2E325C] bg-[#181C32] text-[#CBD5E1] hover:border-[#A5B4FC]/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-80 rounded-2xl border border-[#24294A] bg-[#171A30] animate-pulse"
                />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-[#2E325C] bg-[#181C32] p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display text-lg font-semibold text-[#FFFFFF]">
                  No events matched this quick filter
                </p>
                <p className="text-sm text-[#CBD5E1]">
                  Switch back to All Upcoming or view the full student event schedule on the calendar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEventFilterTab('all')}
                className="min-h-[42px] px-4 rounded-xl bg-[#3948D8] text-[#FFFFFF] text-xs font-semibold shrink-0"
              >
                Show all upcoming events
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEvents.map((ev) => (
                <OpportunityCard
                  key={ev.id}
                  opportunity={ev}
                  isSaved={savedIds.includes(ev.id)}
                  onToggleSave={toggleSavedId}
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#24294A]">
            <p className="text-xs text-[#94A3B8]">
              Organising a campus concert, society meetup, workshop, or conference?{' '}
              <Link to="/contribute" className="text-[#5EEAD4] font-semibold hover:underline">
                Submit it for moderation review
              </Link>
              .
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/calendar"
                className="text-xs sm:text-sm font-semibold text-[#A5B4FC] hover:underline inline-flex items-center gap-1"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>Open Events &amp; Deadline Calendar</span>
              </Link>
              <Link
                to="/opportunities/category/events-experiences"
                className="text-xs sm:text-sm font-semibold text-[#5EEAD4] hover:underline inline-flex items-center gap-1"
              >
                <span>All Events &amp; Experiences</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KNOWLEDGE HUB CINEMATIC SPOTLIGHT */}
      <section
        aria-labelledby="knowledge-spotlight-heading"
        className="bg-[#06231B] text-[#FFFFFF] py-12 sm:py-16 border-b border-[#0D3B2E]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl border border-[#34D399]/25 bg-[#082E24] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-lg">
            <div className="lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tracking-wide text-[#5EEAD4]">
                  <span>Knowledge Hub Feature</span>
                  <span aria-hidden="true">·</span>
                  <span>Read · Listen · Documentary</span>
                </div>
                <h2
                  id="knowledge-spotlight-heading"
                  className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-[1.12] text-[#FFFFFF] text-balance"
                >
                  Leadership in Motion: Turning the Sustainable Development Goals into Reality
                </h2>
                <p className="text-sm sm:text-base text-[#D1FAE5]/90 leading-relaxed max-w-2xl">
                  Experience our flagship interactive story: step inside a scroll-driven cinematic documentary, listen with multi-voice narration, or read the full editorial feature.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/knowledge/leadership-in-motion-sdgs?mode=cinematic"
                  className="min-h-[46px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] border border-[#5EEAD4]/40 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
                >
                  <Film className="w-4 h-4" aria-hidden="true" />
                  <span>Watch Cinematic Opening</span>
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
                  <span>All stories</span>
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

      {/* PERSONALIZED DISCOVERY DASHBOARD */}
      <section
        id="personalized"
        aria-labelledby="personalized-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-12 sm:py-16 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#0F766E] dark:text-[#5EEAD4]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tailored Discovery Feed</span>
              </p>
              <h2
                id="personalized-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
              >
                {hasPersonalContext
                  ? 'Opportunities curated for you'
                  : 'Personalise your discovery feed'}
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                {hasPersonalContext
                  ? `Showing matches grounded in ${[
                      personalizedFeed?.activeContext.interestsCount
                        ? `${personalizedFeed.activeContext.interestsCount} interests`
                        : '',
                      personalizedFeed?.activeContext.institution || '',
                      [
                        personalizedFeed?.activeContext.city,
                        personalizedFeed?.activeContext.state,
                        personalizedFeed?.activeContext.country,
                      ]
                        .filter(Boolean)
                        .join(', '),
                    ]
                      .filter(Boolean)
                      .join(' · ')}.`
                  : 'Add your interests, institution, and location to separate local events near you from remote fellowships open from anywhere.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={geoBusy}
                onClick={handleFindNearby}
                className="min-h-[42px] px-4 rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] dark:bg-[#132625] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5 hover:border-[#0F766E] transition-colors disabled:opacity-60"
              >
                {geoBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                <span>{geoCoords ? 'Nearby GPS Active' : 'Use Current Location'}</span>
              </button>

              <Link
                to="/interests"
                className="min-h-[42px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F766E] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{hasPersonalContext ? 'Edit Preferences' : 'Start 5-Step Setup'}</span>
              </Link>
            </div>
          </div>

          {geoError && (
            <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
              {geoError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  key: 'recommendedForYou',
                  label: 'Recommended for You',
                  count: personalizedBuckets?.recommendedForYou.length || 0,
                },
                {
                  key: 'byInterests',
                  label: 'Based on Your Interests',
                  count: personalizedBuckets?.byInterests.length || 0,
                },
                {
                  key: 'nearby',
                  label: 'Opportunities Near You',
                  count: personalizedBuckets?.nearby.length || 0,
                },
                {
                  key: 'forInstitution',
                  label: 'For Your Institution',
                  count: personalizedBuckets?.forInstitution.length || 0,
                },
                {
                  key: 'remote',
                  label: 'Remote Opportunities',
                  count: personalizedBuckets?.remote.length || 0,
                },
              ] as const
            ).map((bucketTab) => {
              const active = personalizedTab === bucketTab.key;
              return (
                <button
                  key={bucketTab.key}
                  type="button"
                  onClick={() => setPersonalizedTab(bucketTab.key)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3] hover:border-[#0F766E]/60'
                  }`}
                >
                  <span>{bucketTab.label}</span>
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                      active
                        ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111424] text-[#0F766E] dark:text-[#5EEAD4]'
                    }`}
                  >
                    {bucketTab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activePersonalizedList.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="font-display text-base font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                  {personalizedTab === 'nearby'
                    ? 'No physical listings verified near your city yet'
                    : personalizedTab === 'forInstitution'
                      ? 'No school-exclusive listings matched right now'
                      : personalizedTab === 'byInterests'
                        ? 'Select interests to populate this track'
                        : 'Complete quick onboarding to unlock stronger matches'}
                </p>
                <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                  {personalizedTab === 'nearby'
                    ? 'Set your state/city or enable current location—and check Remote Opportunities for fellowships open regardless of campus.'
                    : 'Update your interests, institution, and location in under a minute to refine these results.'}
                </p>
              </div>
              <Link
                to="/interests"
                className="min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Update Preferences</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activePersonalizedList.slice(0, 6).map((item) => (
                <OpportunityCard
                  key={item.opportunity.id}
                  opportunity={item.opportunity}
                  isSaved={savedIds.includes(item.opportunity.id)}
                  onToggleSave={toggleSavedId}
                  reasons={item.reasons}
                  distanceKm={item.distanceKm}
                  compact
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FEATURED EDITORIAL SELECTION */}
      <section
        id="featured-opportunities"
        aria-labelledby="featured-heading"
        className="bg-[#FBF9F5] dark:bg-[#14182B] text-[#1C1917] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E5E0D5] dark:border-[#24294A]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
                Editor&apos;s Brief
              </p>
              <h2
                id="featured-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#FFFFFF] text-balance"
              >
                Featured opportunities &amp; flagship cohorts
              </h2>
            </div>
            <Link
              to="/opportunities"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all opportunities</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-[380px] rounded-2xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] animate-pulse" />
              <div className="lg:col-span-5 h-[380px] rounded-2xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] animate-pulse" />
            </div>
          ) : !leadFeatured ? (
            <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                  No featured opportunities available right now
                </h3>
                <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                  Browse the full catalog or submit an opportunity for review.
                </p>
              </div>
              <Link
                to="/opportunities"
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center"
              >
                Open catalog
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <article className="lg:col-span-7 flex flex-col rounded-3xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] overflow-hidden group shadow-xs hover:border-[#0F766E]/60 transition-colors">
                <Link to={`/opportunities/${leadFeatured.slug}`} className="block">
                  <ImageWithFallback
                    src={leadFeatured.banner_url}
                    alt={`${leadFeatured.title} — ${leadFeatured.organiser}`}
                    category={leadFeatured.category}
                    organiser={leadFeatured.organiser}
                    sourceUrl={leadFeatured.official_website || leadFeatured.source_url}
                    aspectClassName="aspect-[16/9]"
                    priority
                  />
                </Link>

                <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-medium text-[#57534E] dark:text-[#B9BFE3]">
                        <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                          {leadFeatured.category}
                        </span>
                        {' · '}
                        <span>{leadFeatured.mode}</span>
                        {' · '}
                        <span>
                          {leadFeatured.verified_at
                            ? `Verified ${formatWatDate(leadFeatured.verified_at)}`
                            : 'Reviewed'}
                        </span>
                      </p>

                      <button
                        type="button"
                        onClick={() => toggleSavedId(leadFeatured.id)}
                        aria-label={
                          savedIds.includes(leadFeatured.id)
                            ? `Remove ${leadFeatured.title} from saved`
                            : `Save ${leadFeatured.title}`
                        }
                        aria-pressed={savedIds.includes(leadFeatured.id)}
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors shrink-0"
                      >
                        <Bookmark
                          className="w-5 h-5"
                          fill={savedIds.includes(leadFeatured.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <Link to={`/opportunities/${leadFeatured.slug}`} className="block group/title">
                      <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#FFFFFF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors">
                        {leadFeatured.title}
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm font-medium text-[#57534E] dark:text-[#B9BFE3]">
                      {leadFeatured.organiser} · {leadFeatured.institution}
                    </p>

                    <p className="text-sm text-[#57534E] dark:text-[#CBD5E1] leading-relaxed line-clamp-2">
                      {leadFeatured.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#2E325C] flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#57534E] dark:text-[#B9BFE3]">
                      <Clock className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                      {formatDeadlineSummary(leadFeatured.deadline_at, leadFeatured.status)}
                    </span>

                    <Link
                      to={`/opportunities/${leadFeatured.slug}`}
                      className="min-h-[44px] px-5 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>View details</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>

              <div className="lg:col-span-5 rounded-3xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] divide-y divide-[#E5E0D5] dark:divide-[#2E325C] flex flex-col overflow-hidden">
                {supportingFeatured.map((opp) => {
                  const isSaved = savedIds.includes(opp.id);
                  const remaining = getVerifiedRemainingTime(opp.deadline_at, opp.status);
                  return (
                    <article
                      key={opp.id}
                      className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-2.5 hover:bg-[#F5F2EB] dark:hover:bg-[#23284A] transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-[#57534E] dark:text-[#B9BFE3]">
                            <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                              {opp.category}
                            </span>
                            {' · '}
                            <span>{opp.mode}</span>
                            {remaining?.urgent && (
                              <>
                                {' · '}
                                <span className="text-[#C2410C] dark:text-[#FDBA74] font-semibold">
                                  {remaining.label}
                                </span>
                              </>
                            )}
                          </p>

                          <button
                            type="button"
                            onClick={() => toggleSavedId(opp.id)}
                            aria-label={
                              isSaved
                                ? `Remove ${opp.title} from saved`
                                : `Save ${opp.title}`
                            }
                            aria-pressed={isSaved}
                            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4]"
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>

                        <Link to={`/opportunities/${opp.slug}`} className="block group/sub">
                          <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#1C1917] dark:text-[#FFFFFF] group-hover/sub:text-[#0F766E] dark:group-hover/sub:text-[#5EEAD4] transition-colors line-clamp-2">
                            {opp.title}
                          </h3>
                        </Link>

                        <p className="text-xs text-[#57534E] dark:text-[#B9BFE3] truncate">
                          {opp.organiser} · {opp.location}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] font-mono tabular-nums text-[#57534E] dark:text-[#B9BFE3]">
                          {formatDeadlineSummary(opp.deadline_at, opp.status)}
                        </span>
                        <Link
                          to={`/opportunities/${opp.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0 py-1"
                        >
                          <span>View</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CLOSING-SOON DEADLINE LEDGER */}
      <section
        aria-labelledby="closing-soon-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B45309] dark:text-[#FBBF24]">
                Upcoming Deadlines · WAT (UTC+1)
              </p>
              <h2
                id="closing-soon-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Closing-soon opportunities
              </h2>
            </div>

            <Link
              to="/opportunities?sort=closing_soon"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0"
            >
              <span>All deadlines</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-20 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] animate-pulse"
                />
              ))}
            </div>
          ) : closingSoonList.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                No fixed deadlines are closing shortly. Browse rolling opportunities instead.
              </p>
              <Link
                to="/opportunities"
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center shrink-0"
              >
                Explore catalog
              </Link>
            </div>
          ) : (
            <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] divide-y divide-[#E2E8F0] dark:divide-[#2E325C] overflow-hidden">
              {closingSoonList.map((opp, idx) => {
                const remaining = getVerifiedRemainingTime(opp.deadline_at, opp.status);
                return (
                  <motion.article
                    key={opp.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.35,
                      delay: idx * 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="group p-5 sm:px-7 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-4 md:items-center hover:bg-[#FFFFFF] dark:hover:bg-[#23284A] transition-colors"
                  >
                    <div className="md:col-span-3 space-y-0.5">
                      {remaining && (
                        <p
                          className={`font-mono tabular-nums text-sm sm:text-base font-semibold ${
                            remaining.urgent
                              ? 'text-[#B45309] dark:text-[#FDBA74]'
                              : 'text-[#0F766E] dark:text-[#5EEAD4]'
                          }`}
                        >
                          {remaining.label}
                        </p>
                      )}
                      <p className="font-mono tabular-nums text-xs text-[#52525B] dark:text-[#B9BFE3]">
                        {formatWatDate(opp.deadline_at)}
                      </p>
                    </div>

                    <div className="md:col-span-6 space-y-0.5 min-w-0">
                      <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                        {opp.category} · {opp.organiser}
                      </p>
                      <Link to={`/opportunities/${opp.slug}`} className="block">
                        <h3 className="font-display text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4] transition-colors">
                          {opp.title}
                        </h3>
                      </Link>
                    </div>

                    <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#52525B] dark:text-[#B9BFE3] md:hidden">
                        <MapPin className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                        <span>{opp.mode}</span>
                      </span>

                      <Link
                        to={`/opportunities/${opp.slug}`}
                        className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF] group-hover:bg-[#111424] group-hover:text-[#FFFFFF] group-hover:border-[#111424] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>View</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* LATEST VERIFIED ADDITIONS */}
      {latestVerifiedList.length > 0 && (
        <section
          aria-labelledby="latest-verified-heading"
          className="bg-[#F8FAFC] dark:bg-[#151930] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-16 border-b border-[#E2E8F0] dark:border-[#2E325C]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3948D8] dark:text-[#A5B4FC]">
                  Freshly Reviewed &amp; Published
                </p>
                <h2
                  id="latest-verified-heading"
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
                >
                  Latest verified opportunities
                </h2>
              </div>

              <Link
                to="/opportunities?sort=recently_added"
                className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap"
              >
                <span>See newest additions</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {latestVerifiedList.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* HOW BEYOND THE CLASSROOM WORKS */}
      <section
        aria-labelledby="how-it-works-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
              Discover → Personalise → Explore → Participate → Grow
            </p>
            <h2
              id="how-it-works-heading"
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
            >
              How Beyond the Classroom works
            </h2>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="hidden md:block absolute left-0 right-0 top-[22px] h-[2px] bg-[#E2E8F0] dark:bg-[#2E325C]"
            >
              <motion.div
                className="h-full bg-[#0F766E] dark:bg-[#5EEAD4] origin-left"
                animate={{
                  scaleX: (activeJourneyIdx + 1) / JOURNEY_STEPS.length,
                }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <div
              role="tablist"
              aria-label="How Beyond the Classroom works stages"
              className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-4"
            >
              {JOURNEY_STEPS.map((item, idx) => {
                const isSelected = idx === activeJourneyIdx;
                return (
                  <button
                    key={item.step}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveJourneyIdx(idx)}
                    className={`relative min-h-[48px] text-left rounded-xl p-3 sm:p-3.5 border transition-colors ${
                      isSelected
                        ? 'bg-[#111424] text-[#FFFFFF] border-[#111424] dark:bg-[#0F766E] dark:border-[#0F766E] shadow-sm'
                        : 'bg-[#F8FAFC] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3] border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E]'
                    }`}
                  >
                    <span
                      className={`block font-mono tabular-nums text-[11px] font-semibold ${
                        isSelected
                          ? 'text-[#99F6E4]'
                          : 'text-[#0F766E] dark:text-[#5EEAD4]'
                      }`}
                    >
                      {item.step}
                    </span>
                    <span
                      className={`mt-0.5 block font-display text-sm sm:text-base font-bold ${
                        isSelected ? 'text-[#FFFFFF]' : 'text-[#18181B] dark:text-[#FFFFFF]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeJourney.step}
              role="tabpanel"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#1A1E36] p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-7 space-y-4">
                <p className="font-mono tabular-nums text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Stage {activeJourney.step} of 05 · {activeJourney.label}
                </p>
                <h3 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance">
                  {activeJourney.headline}
                </h3>
                <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed max-w-xl">
                  {activeJourney.description}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to={activeJourney.actionTo}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D5F59] transition-colors"
                  >
                    <span>{activeJourney.actionLabel}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveJourneyIdx((prev) => (prev + 1) % JOURNEY_STEPS.length)
                    }
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] transition-colors"
                  >
                    Next: {JOURNEY_STEPS[(activeJourneyIdx + 1) % JOURNEY_STEPS.length].label} →
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 relative overflow-hidden rounded-2xl text-[#FFFFFF] p-6 sm:p-7 space-y-5 min-h-[240px] flex flex-col justify-between bg-[#111424]">
                <img
                  src={workshopImg}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-65"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111827]/90 via-[#111827]/45 to-transparent"
                />
                <div className="relative z-10 flex items-center justify-between text-xs font-mono text-[#E2E8F0] pb-3 border-b border-[#FFFFFF]/20">
                  <span>Workflow</span>
                  <span className="text-[#99F6E4] font-semibold tabular-nums">
                    {activeJourney.step}
                  </span>
                </div>
                <div className="relative z-10 space-y-1.5">
                  <p className="font-display text-lg sm:text-xl font-bold text-[#FFFFFF]">
                    {activeJourney.previewTitle}
                  </p>
                  <p className="text-sm text-[#F8FAFC] leading-relaxed">
                    {activeJourney.previewLine}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ABOUT & WAITLIST FINALE */}
      <section
        aria-labelledby="about-btc-heading"
        className="bg-[#F8FAFC] dark:bg-[#0D101D] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
                About Beyond the Classroom
              </p>
              <h2
                id="about-btc-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Clearer access than forwarded links in group chats.
              </h2>
              <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                Beyond the Classroom brings scholarships, internships, fellowships, hackathons, and campus experiences into one trustworthy workspace so students discover openings early and prepare stronger applications.
              </p>

              <ul className="space-y-2.5 text-sm text-[#18181B] dark:text-[#E2E8F0] pt-1">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Verified source links, honest missing-field notices, and moderation checks.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Email digests and instant waitlist alerts for new opportunities in your tracks.</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/about"
                  className="min-h-[46px] px-5 rounded-xl bg-[#111424] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Read mission &amp; standards</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/contribute"
                  className="min-h-[46px] px-5 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] text-sm font-semibold inline-flex items-center transition-colors"
                >
                  Contribute an opportunity
                </Link>
                <button
                  type="button"
                  onClick={() => openWaitlistModal('home_footer_cta')}
                  className="min-h-[46px] px-5 rounded-xl border border-[#0F766E]/45 text-[#0F766E] dark:text-[#5EEAD4] hover:bg-[#F0FDFA] dark:hover:bg-[#132625] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Join waitlist</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#2E325C] shadow-sm bg-[#FFFFFF] dark:bg-[#1A1E36]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <img
                  src={aboutLibraryImg}
                  alt="Students studying and preparing opportunity applications together in a bright timber studio library"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </AppShell>
  );
};
