import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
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
import { WaitlistSection } from '../components/WaitlistSection.tsx';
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
import { deriveInAppUpdates } from '../lib/updates.ts';
import {
  normalizeOpportunityCategory,
  type Opportunity,
  type PersonalizedDiscoveryBuckets,
  type PlatformAnnouncement,
} from '../shared/types.ts';

const SPOTLIGHT_CATEGORIES: {
  name: string;
  title: string;
  summary: string;
  to: string;
  surface: 'teal' | 'white' | 'lavender' | 'coral';
  span: string;
}[] = [
  {
    name: 'Scholarships & Grants',
    title: 'Scholarships & Grants',
    summary: 'Tuition support, academic bursaries, and research micro-grants.',
    to: '/opportunities?category=Scholarships%20%26%20Grants',
    surface: 'teal',
    span: 'md:col-span-7',
  },
  {
    name: 'Internships',
    title: 'Internships',
    summary: 'SIWES placements, summer internships, and early industry roles.',
    to: '/opportunities?category=Internships',
    surface: 'white',
    span: 'md:col-span-5',
  },
  {
    name: 'Fellowships',
    title: 'Fellowships',
    summary: 'Mentored policy, leadership, and research cohorts.',
    to: '/opportunities?category=Fellowships',
    surface: 'lavender',
    span: 'md:col-span-5',
  },
  {
    name: 'Hackathons',
    title: 'Hackathons & Competitions',
    summary: 'Inter-university build sprints and student innovation challenges.',
    to: '/opportunities?category=Hackathons',
    surface: 'coral',
    span: 'md:col-span-7',
  },
];

const QUICK_CATEGORY_LINKS = [
  { label: 'Career Development', to: '/opportunities?category=Career%20Development' },
  { label: 'Volunteering', to: '/opportunities?category=Volunteering' },
  { label: 'Workshops', to: '/opportunities?category=Workshops' },
  { label: 'Conferences & Events', to: '/opportunities?category=Conferences%20%26%20Events' },
  { label: 'Graduate Programmes', to: '/opportunities?category=Graduate%20Programmes' },
  { label: 'Entrepreneurship', to: '/opportunities?category=Entrepreneurship' },
  { label: 'Student Leadership', to: '/opportunities?category=Student%20Leadership' },
  { label: 'Training Programmes', to: '/opportunities?category=Training%20Programmes' },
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
      'Filter verified scholarships, internships, fellowships, and events by discipline, mode, and deadline without group-chat noise.',
    actionLabel: 'Browse opportunities',
    actionTo: '/opportunities',
    previewTitle: 'Curated Student Index',
    previewLine: 'Filter by Scholarships, Internships, Hackathons, Online or Physical.',
  },
  {
    step: '02',
    label: 'Understand',
    headline: 'See clear eligibility before investing effort.',
    description:
      'Every listing separates required skills, academic level, benefits, and verification dates so you know where you stand.',
    actionLabel: 'Explore listings',
    actionTo: '/opportunities',
    previewTitle: 'Clarity Before You Apply',
    previewLine: 'Eligibility · Benefits · Official verification in plain language.',
  },
  {
    step: '03',
    label: 'Prepare',
    headline: 'Learn from leaders and build clarity.',
    description:
      'Explore interactive stories inside our Knowledge Hub and read practical guides before submitting applications.',
    actionLabel: 'Open Knowledge Hub',
    actionTo: '/knowledge/leadership-in-motion-sdgs',
    previewTitle: 'Knowledge Hub & Guides',
    previewLine: 'Cinematic Stories · Multi-Voice Narration · Application Guides',
  },
  {
    step: '04',
    label: 'Apply',
    headline: 'Apply directly through official channels.',
    description:
      'Jump straight to the organiser’s verified portal and export closing dates directly into your calendar.',
    actionLabel: 'View calendar deadlines',
    actionTo: '/calendar',
    previewTitle: 'Direct Application Links',
    previewLine: 'WAT deadline countdowns · Verified links · One-click .ics export',
  },
  {
    step: '05',
    label: 'Grow',
    headline: 'Track progress and build momentum.',
    description:
      'Organise saved roles from Interested to Applied and carry each project or campus role into your next opportunity.',
    actionLabel: 'Open saved tracker',
    actionTo: '/saved',
    previewTitle: 'Continuous Momentum',
    previewLine: 'Interested · Preparing · Applied · Completed',
  },
];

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

  const [searchQuery, setSearchQuery] = useState('');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeJourneyIdx, setActiveJourneyIdx] = useState(0);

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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const opp of openOpportunities) {
      const canonical = normalizeOpportunityCategory(opp.category);
      counts[canonical] = (counts[canonical] || 0) + 1;
      counts[opp.category] = (counts[opp.category] || 0) + 1;
    }
    return counts;
  }, [openOpportunities]);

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
      {/* HERO — Natural Warm Sunlit Campus Photography Backdrop (No Heavy Blue Overlay) */}
      <section
        aria-labelledby="hero-headline"
        className="relative min-h-[590px] lg:min-h-[640px] flex items-center text-[#FFFFFF] pt-24 sm:pt-28 pb-14 sm:pb-20 overflow-hidden bg-[#18181B]"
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

        {/* Neutral Charcoal Directional Scrim so Sunlit Campus Colors Shine Through Naturally */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/82 via-[#0F172A]/48 to-[#0F172A]/18"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/60 via-transparent to-transparent"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#CCFBF1]">
                {getTimeGreeting()}, {greetingName}
              </p>

              <h1
                id="hero-headline"
                className="font-display text-[2.25rem] sm:text-[3.35rem] lg:text-[4rem] font-bold tracking-tight leading-[1.05] text-[#FFFFFF] text-balance max-w-2xl drop-shadow-sm"
              >
                There is more waiting beyond the classroom.
              </h1>

              <p className="text-base sm:text-lg text-[#F8FAFC] max-w-xl leading-relaxed drop-shadow-xs">
                Discover verified scholarships, internships, volunteering, and campus events—plus immersive stories inside our Knowledge Hub.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/opportunities"
                  className="min-h-[48px] px-6 rounded-xl bg-[#FFFFFF] text-[#18181B] hover:bg-[#F0FDFA] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <span>Explore opportunities</span>
                  <ArrowRight className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                </Link>

                <Link
                  to="/knowledge/leadership-in-motion-sdgs"
                  className="min-h-[48px] px-6 rounded-xl bg-[#06231B]/80 backdrop-blur-md border border-[#34D399]/45 text-[#FFFFFF] hover:bg-[#0B3429] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                  <span>Knowledge Hub</span>
                </Link>

                <a
                  href="#waitlist"
                  className="min-h-[48px] px-5 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-md whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Join the Waitlist</span>
                </a>
              </div>

              <form
                onSubmit={handleSearch}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-2"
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
                    placeholder="Search scholarships, internships, hackathons..."
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFFFFF] text-[#18181B] placeholder:text-[#52525B] text-sm border border-transparent focus:border-[#0F766E] shadow-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 rounded-xl bg-[#FF6B4A] text-[#FFFFFF] hover:bg-[#E85738] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  Search
                </button>
              </form>
            </motion.div>

            {/* Right Floating Bright Card */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.75, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl bg-[#FFFFFF]/95 dark:bg-[#1A1E36]/95 backdrop-blur-md text-[#18181B] dark:text-[#FFFFFF] p-6 sm:p-7 shadow-xl border border-[#FFFFFF]/80 dark:border-[#2E325C] space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-[#0F766E] dark:text-[#5EEAD4]">
                    Featured Spotlight
                  </span>
                  <span className="font-mono tabular-nums text-[#52525B] dark:text-[#B9BFE3]">
                    {openOpportunities.length > 0 ? `${openOpportunities.length} open now` : 'Open index'}
                  </span>
                </div>

                {loading ? (
                  <div className="space-y-3 py-4 animate-pulse">
                    <div className="h-4 w-2/3 bg-[#E2E8F0] dark:bg-[#2E325C] rounded" />
                    <div className="h-6 w-full bg-[#E2E8F0] dark:bg-[#2E325C] rounded" />
                    <div className="h-4 w-1/2 bg-[#E2E8F0] dark:bg-[#2E325C] rounded" />
                  </div>
                ) : leadFeatured ? (
                  <div className="space-y-3">
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      {leadFeatured.category} · {leadFeatured.mode} ·{' '}
                      {leadFeatured.is_sample ? 'Sample Demo' : 'Verified'}
                    </p>
                    <Link to={`/opportunities/${leadFeatured.slug}`} className="group block">
                      <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug text-[#18181B] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4] transition-colors">
                        {leadFeatured.title}
                      </h2>
                    </Link>
                    <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] line-clamp-2">
                      {leadFeatured.summary}
                    </p>
                    <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] truncate">
                        {leadFeatured.organiser}
                      </span>
                      <Link
                        to={`/opportunities/${leadFeatured.slug}`}
                        className="min-h-[40px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>View details</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    Verified student opportunities updated across campuses.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* DECEMBER SEASONAL SHOWCASE (TOGGLED VIA ADMIN SEASONAL CONTROLS) */}
      <DecemberShowcaseSection />

      {/* WAITLIST & EARLY ACCESS SIGNUP */}
      <WaitlistSection source="home_waitlist" />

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
                  className="min-h-[46px] px-5 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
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

          {/* Personalized Section Tabs */}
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

      {/* FEATURED OPPORTUNITIES */}
      <section
        id="featured-opportunities"
        aria-labelledby="featured-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          >
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold tracking-wide text-[#0F766E] dark:text-[#5EEAD4]">
                Curated Selection
              </p>
              <h2
                id="featured-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Featured opportunities
              </h2>
            </div>
            <Link
              to="/opportunities"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all opportunities</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </motion.div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-[380px] rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] animate-pulse" />
              <div className="lg:col-span-5 h-[380px] rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] animate-pulse" />
            </div>
          ) : !leadFeatured ? (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
              {/* Lead Opportunity */}
              <article className="lg:col-span-7 flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] overflow-hidden group shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                <Link to={`/opportunities/${leadFeatured.slug}`} className="block">
                  <ImageWithFallback
                    src={leadFeatured.banner_url}
                    alt={`${leadFeatured.title} — ${leadFeatured.organiser}`}
                    category={leadFeatured.category}
                    aspectClassName="aspect-[16/9]"
                    priority
                  />
                </Link>

                <div className="flex-1 p-5 sm:p-7 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]">
                        <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                          {leadFeatured.category}
                        </span>
                        {' · '}
                        <span>{leadFeatured.mode}</span>
                        {' · '}
                        <span>
                          {leadFeatured.is_sample
                            ? 'Sample Demo'
                            : leadFeatured.verified_at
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
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors shrink-0"
                      >
                        <Bookmark
                          className="w-5 h-5"
                          fill={savedIds.includes(leadFeatured.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <Link to={`/opportunities/${leadFeatured.slug}`} className="block group/title">
                      <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors">
                        {leadFeatured.title}
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm font-medium text-[#52525B] dark:text-[#B9BFE3]">
                      {leadFeatured.organiser} · {leadFeatured.institution}
                    </p>

                    <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed line-clamp-2">
                      {leadFeatured.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#52525B] dark:text-[#B9BFE3]">
                      <Clock className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                      {formatDeadlineSummary(leadFeatured.deadline_at, leadFeatured.status)}
                    </span>

                    <Link
                      to={`/opportunities/${leadFeatured.slug}`}
                      className="min-h-[44px] px-5 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>View details</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>

              {/* Supporting Stack */}
              <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] divide-y divide-[#E2E8F0] dark:divide-[#2E325C] flex flex-col">
                {supportingFeatured.map((opp) => {
                  const isSaved = savedIds.includes(opp.id);
                  const remaining = getVerifiedRemainingTime(opp.deadline_at, opp.status);
                  return (
                    <article
                      key={opp.id}
                      className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-2.5 hover:bg-[#F1F5F9] dark:hover:bg-[#23284A] transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]">
                            <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                              {opp.category}
                            </span>
                            {' · '}
                            <span>{opp.is_sample ? 'Sample Demo' : 'Verified'}</span>
                            {remaining?.urgent && (
                              <>
                                {' · '}
                                <span className="text-[#FF6B4A] font-semibold">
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
                            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4]"
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>

                        <Link to={`/opportunities/${opp.slug}`} className="block group/sub">
                          <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#18181B] dark:text-[#FFFFFF] group-hover/sub:text-[#0F766E] dark:group-hover/sub:text-[#5EEAD4] transition-colors line-clamp-2">
                            {opp.title}
                          </h3>
                        </Link>

                        <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] truncate">
                          {opp.organiser} · {opp.location}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] font-mono tabular-nums text-[#52525B] dark:text-[#B9BFE3]">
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
            </motion.div>
          )}
        </div>
      </section>

      {/* CLOSING-SOON OPPORTUNITIES — Clean Neutral Pearl Ledger */}
      <section
        aria-labelledby="closing-soon-heading"
        className="bg-[#F8FAFC] dark:bg-[#151930] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold tracking-wide text-[#FF6B4A]">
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
                  className="h-20 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] animate-pulse"
                />
              ))}
            </div>
          ) : closingSoonList.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] divide-y divide-[#E2E8F0] dark:divide-[#2E325C] overflow-hidden shadow-xs">
              {closingSoonList.map((opp, idx) => {
                const remaining = getVerifiedRemainingTime(opp.deadline_at, opp.status);
                return (
                  <motion.article
                    key={opp.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.38,
                      delay: idx * 0.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="group p-5 sm:px-7 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-4 md:items-center hover:bg-[#F8FAFC] dark:hover:bg-[#23284A] transition-colors"
                  >
                    <div className="md:col-span-3 space-y-0.5">
                      {remaining && (
                        <p
                          className={`font-mono tabular-nums text-sm sm:text-base font-semibold ${
                            remaining.urgent
                              ? 'text-[#FF6B4A]'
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
                        className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF] group-hover:bg-[#18181B] group-hover:text-[#FFFFFF] group-hover:border-[#18181B] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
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

      {/* OPPORTUNITY CATEGORIES — Varied Teal / White / Soft Lavender / Coral Blush Palette */}
      <section
        aria-labelledby="categories-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold tracking-wide text-[#0F766E] dark:text-[#5EEAD4]">
                Opportunity Tracks
              </p>
              <h2
                id="categories-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Explore by category
              </h2>
            </div>
            <Link
              to="/opportunities"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full catalog</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
            {SPOTLIGHT_CATEGORIES.map((tile, idx) => {
              const count = categoryCounts[tile.name] || 0;
              const surfaceClasses =
                tile.surface === 'teal'
                  ? 'bg-[#0F766E] text-[#FFFFFF] border-[#0F766E]'
                  : tile.surface === 'lavender'
                    ? 'bg-[#F5F3FF] dark:bg-[#221E42] text-[#18181B] dark:text-[#FFFFFF] border-[#DDD6FE] dark:border-[#3A357A]'
                    : tile.surface === 'coral'
                      ? 'bg-[#FFF4F0] dark:bg-[#2D1B1A] text-[#18181B] dark:text-[#FFFFFF] border-[#FED7C7] dark:border-[#5C312B]'
                      : 'bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#FFFFFF] border-[#E2E8F0] dark:border-[#2E325C]';
              const subTextClasses =
                tile.surface === 'teal'
                  ? 'text-[#CCFBF1]'
                  : 'text-[#52525B] dark:text-[#CBD5E1]';
              const countClasses =
                tile.surface === 'teal'
                  ? 'text-[#99F6E4]'
                  : tile.surface === 'coral'
                    ? 'text-[#C2410C] dark:text-[#FF8A70]'
                    : tile.surface === 'lavender'
                      ? 'text-[#5B21B6] dark:text-[#C4B5FD]'
                      : 'text-[#0F766E] dark:text-[#5EEAD4]';

              return (
                <motion.div
                  key={tile.name}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.06,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                  className={tile.span}
                >
                  <Link
                    to={tile.to}
                    className={`group relative rounded-2xl border p-6 sm:p-8 flex flex-col justify-between min-h-[180px] h-full transition-shadow duration-200 hover:shadow-md ${surfaceClasses}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className={`font-mono tabular-nums text-xs font-semibold ${countClasses}`}>
                        {count > 0 ? `${count} open right now` : 'Explore track'}
                      </span>
                      <ArrowUpRight
                        className="w-5 h-5 opacity-80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="space-y-1.5 pt-5">
                      <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                        {tile.title}
                      </h3>
                      <p className={`text-sm leading-relaxed max-w-md ${subTextClasses}`}>
                        {tile.summary}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {QUICK_CATEGORY_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="min-h-[40px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* HOW BEYOND THE CLASSROOM WORKS */}
      <section
        aria-labelledby="how-it-works-heading"
        className="bg-[#F8FAFC] dark:bg-[#151930] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20 border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-semibold tracking-wide text-[#0F766E] dark:text-[#5EEAD4]">
              The Student Path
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
                        ? 'bg-[#18181B] text-[#FFFFFF] border-[#18181B] dark:bg-[#0F766E] dark:border-[#0F766E] shadow-sm'
                        : 'bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3] border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E]'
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
              className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xs"
            >
              <div className="lg:col-span-7 space-y-4">
                <p className="font-mono tabular-nums text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Stage {activeJourney.step} / 05 · {activeJourney.label}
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
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] transition-colors"
                  >
                    Next: {JOURNEY_STEPS[(activeJourneyIdx + 1) % JOURNEY_STEPS.length].label} →
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 relative overflow-hidden rounded-2xl text-[#FFFFFF] p-6 sm:p-7 space-y-5 min-h-[240px] flex flex-col justify-between bg-[#18181B]">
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

      {/* ABOUT BEYOND THE CLASSROOM */}
      <section
        aria-labelledby="about-btc-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF] py-14 sm:py-20"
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
              <p className="text-xs font-semibold tracking-wide text-[#0F766E] dark:text-[#5EEAD4]">
                About Beyond the Classroom
              </p>
              <h2
                id="about-btc-heading"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Clearer access than forwarded links in group chats.
              </h2>
              <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                Beyond the Classroom brings scholarships, internships, fellowships, and competitions into one calm student workspace so you discover openings early and prepare stronger applications.
              </p>

              <ul className="space-y-2.5 text-sm text-[#18181B] dark:text-[#E2E8F0] pt-1">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Reviewed source listings clearly distinguished from starter demos.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" aria-hidden="true" />
                  <span>Mobile-first installable web app built for browsing and saving without friction.</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/about"
                  className="min-h-[46px] px-5 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Read mission &amp; standards</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/contribute"
                  className="min-h-[46px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] text-sm font-semibold inline-flex items-center transition-colors"
                >
                  Contribute an opportunity
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#2E325C] shadow-sm bg-[#F8FAFC] dark:bg-[#1A1E36]"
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
