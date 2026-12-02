import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { NewsletterCard } from '../components/NewsletterCard.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { PWAInstallCard } from '../components/PWAInstallCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchAnnouncements,
  fetchCategories,
  fetchOpportunities,
} from '../lib/api.ts';
import { getCategoryIcon } from '../lib/categoryIcons.ts';
import { getTimeGreeting } from '../lib/dates.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import type {
  CategoryEntry,
  Opportunity,
  PlatformAnnouncement,
} from '../shared/types.ts';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    preferences,
    profile,
    savedIds,
    toggleSavedId,
    readUpdateIds,
  } = useAppStorage();

  const [searchQuery, setSearchQuery] = useState('');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([
        fetchOpportunities({ sort: 'closing_soon' }),
        fetchCategories(),
        fetchAnnouncements(),
      ])
        .then(([opps, cats, anns]) => {
          if (!active) return;
          setOpportunities(opps);
          if (cats.length > 0) setCategories(cats);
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

  const unreadCount = useMemo(() => {
    const items = deriveInAppUpdates(opportunities, savedIds, preferences, announcements);
    return items.filter((item) => !readUpdateIds.includes(item.id)).length;
  }, [opportunities, savedIds, preferences, announcements, readUpdateIds]);

  const featured = useMemo(() => {
    const picks = opportunities.filter((o) => o.featured);
    return (picks.length > 0 ? picks : opportunities).slice(0, 3);
  }, [opportunities]);

  const recommended = useMemo(() => {
    const hasInterests =
      preferences.categories.length > 0 || preferences.tags.length > 0;
    if (!hasInterests) return [];
    return opportunities
      .filter(
        (o) =>
          preferences.categories.includes(o.category) ||
          o.interest_tags.some((t) => preferences.tags.includes(t))
      )
      .slice(0, 3);
  }, [opportunities, preferences]);

  const upcomingDeadlines = useMemo(() => {
    return [...opportunities]
      .filter((o) => o.deadline_at)
      .sort(
        (a, b) =>
          Date.parse(a.deadline_at || '') - Date.parse(b.deadline_at || '')
      )
      .slice(0, 4);
  }, [opportunities]);

  const recentlyAdded = useMemo(() => {
    return [...opportunities]
      .sort(
        (a, b) =>
          Date.parse(b.published_at || b.created_at) -
          Date.parse(a.published_at || a.created_at)
      )
      .slice(0, 3);
  }, [opportunities]);

  const eventsAndActivities = useMemo(() => {
    const eventCats = new Set([
      'Conferences & Events',
      'Hackathons',
      'Workshops',
      'Student Leadership',
    ]);
    return opportunities.filter((o) => eventCats.has(o.category)).slice(0, 3);
  }, [opportunities]);

  const greetingName = profile.name?.trim()
    ? profile.name.trim().split(' ')[0]
    : 'Student';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/opportunities?q=${encodeURIComponent(q)}` : '/opportunities');
  };

  return (
    <AppShell
      pageTitle="Home"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10 sm:space-y-12">
        {/* Editorial Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-[#103D2B] dark:border-[#214036] bg-[#103D2B] text-[#FFF8EA]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-6 sm:p-9 lg:p-11 flex flex-col justify-between gap-6 relative z-10 bg-gradient-to-br from-[#09291F] via-[#103D2B] to-[#103D2B]">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B66A]">
                  {getTimeGreeting()}, {greetingName}
                </p>
                <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight leading-[1.12] text-[#FFF8EA]">
                  There&apos;s more waiting beyond the classroom.
                </h1>
                <p className="text-sm sm:text-base text-[#B7CDB9] max-w-xl leading-relaxed">
                  Discover opportunities, build experience and take your next step.
                </p>
              </div>

              {/* Prominent Search Bar */}
              <form onSubmit={handleSearch} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[#5C6D63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <label htmlFor="home-search-input" className="sr-only">
                      Search opportunities by title, skill, institution, or category
                    </label>
                    <input
                      id="home-search-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search internships, scholarships, hackathons, universities..."
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFF8EA] text-[#16221C] placeholder:text-[#5C6D63] text-sm border border-transparent focus:border-[#20A66A]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[48px] px-6 rounded-xl bg-[#20A66A] text-[#09291F] hover:bg-[#FFF8EA] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#B7CDB9] pt-1">
                  <Link
                    to="/interests"
                    className="inline-flex items-center gap-1.5 hover:text-[#FFF8EA] transition-colors py-1"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#20A66A]" aria-hidden="true" />
                    <span>Personalise interests</span>
                  </Link>
                  <Link
                    to="/calendar"
                    className="inline-flex items-center gap-1.5 hover:text-[#FFF8EA] transition-colors py-1"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-[#20A66A]" aria-hidden="true" />
                    <span>Events calendar</span>
                  </Link>
                  <Link
                    to="/resources"
                    className="inline-flex items-center gap-1.5 hover:text-[#FFF8EA] transition-colors py-1"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#20A66A]" aria-hidden="true" />
                    <span>Preparation guides</span>
                  </Link>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5 relative min-h-[210px] sm:min-h-[260px] lg:min-h-full">
              <img
                src="/src/assets/images/home_campus_hero_backdrop_1795782417421.jpg"
                alt="University students collaborating outdoors"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-l from-transparent via-[#103D2B]/35 to-[#103D2B]" />
            </div>
          </div>
        </section>

        {/* Beyond AI — Opportunity Intelligence Entry */}
        <section
          aria-labelledby="home-beyond-ai-heading"
          className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-2xl bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                Beyond AI · Opportunity Assistant
              </p>
              <h2
                id="home-beyond-ai-heading"
                className="font-display text-base sm:text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7] mt-0.5"
              >
                Check whether an opportunity fits your degree, skills &amp; experience
              </h2>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-1 max-w-2xl">
                Get honest eligibility breakdowns, identify missing documents, and build stronger applications using your optional, consent-based student profile.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/assistant"
              className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors"
            >
              <span>Open Beyond AI</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/profile"
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] inline-flex items-center hover:border-[#173D32] dark:hover:border-[#D8C39E]"
            >
              Manage AI Profile
            </Link>
          </div>
        </section>

        {/* Explore by Category Shortcuts */}
        <section aria-labelledby="home-categories-heading" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="home-categories-heading"
                className="font-display text-xl sm:text-2xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
              >
                Explore by category
              </h2>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                Jump straight into the opportunity track that fits your goals right now.
              </p>
            </div>
            <Link
              to="/opportunities"
              className="text-xs sm:text-sm font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline whitespace-nowrap"
            >
              All categories →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {categories.slice(0, 10).map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              return (
                <Link
                  key={cat.id}
                  to={`/opportunities?category=${encodeURIComponent(cat.name)}`}
                  className="group flex items-center gap-3 p-3.5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] hover:border-[#173D32] dark:hover:border-[#D8C39E] transition-colors min-h-[56px]"
                >
                  <span className="w-8 h-8 rounded-xl bg-[#DCE6DA]/70 dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-[#242A26] dark:text-[#F4EFE7] group-hover:text-[#173D32] dark:group-hover:text-[#D8C39E] leading-tight line-clamp-2">
                    {cat.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Featured Opportunities */}
        <section aria-labelledby="home-featured-heading" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="home-featured-heading"
                className="font-display text-xl sm:text-2xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
              >
                Featured opportunities
              </h2>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                Notable multi-university openings, grants, and programmes (demo entries clearly labelled).
              </p>
            </div>
            <Link
              to="/opportunities"
              className="text-xs sm:text-sm font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline whitespace-nowrap"
            >
              See all →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-80 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {featured.map((opp, idx) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                  priority={idx === 0}
                />
              ))}
            </div>
          )}
        </section>

        {/* Recommended Opportunities (or gentle prompt to pick interests) */}
        <section aria-labelledby="home-recommended-heading" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="home-recommended-heading"
                className="font-display text-xl sm:text-2xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
              >
                Recommended for you
              </h2>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                Matched to your selected categories and interest areas.
              </p>
            </div>
            <Link
              to="/interests"
              className="text-xs sm:text-sm font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline whitespace-nowrap"
            >
              Edit interests →
            </Link>
          </div>

          {recommended.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {recommended.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-xl bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    Tailor this section to your degree and goals
                  </h3>
                  <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                    Pick categories like Internships, Scholarships, or Hackathons—no account needed.
                  </p>
                </div>
              </div>
              <Link
                to="/interests"
                className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs sm:text-sm font-semibold inline-flex items-center justify-center whitespace-nowrap shrink-0"
              >
                Choose interests
              </Link>
            </div>
          )}
        </section>

        {/* Two-column editorial strip: Upcoming Deadlines + Recently Added */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section
            aria-labelledby="home-deadlines-heading"
            className="lg:col-span-6 space-y-4"
          >
            <div className="flex items-end justify-between gap-3">
              <h2
                id="home-deadlines-heading"
                className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
              >
                Upcoming deadlines
              </h2>
              <Link
                to="/opportunities?sort=closing_soon"
                className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline"
              >
                Closing soon →
              </Link>
            </div>
            <div className="space-y-3">
              {upcomingDeadlines.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                  layout="row"
                />
              ))}
            </div>
          </section>

          <section
            aria-labelledby="home-recent-heading"
            className="lg:col-span-6 space-y-4"
          >
            <div className="flex items-end justify-between gap-3">
              <h2
                id="home-recent-heading"
                className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
              >
                Recently added
              </h2>
              <Link
                to="/opportunities?sort=newest"
                className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline"
              >
                View newest →
              </Link>
            </div>
            <div className="space-y-3">
              {recentlyAdded.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                  layout="row"
                />
              ))}
            </div>
          </section>
        </div>

        {/* Events & Activities */}
        {eventsAndActivities.length > 0 && (
          <section aria-labelledby="home-events-heading" className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2
                  id="home-events-heading"
                  className="font-display text-xl sm:text-2xl font-semibold text-[#242A26] dark:text-[#F4EFE7]"
                >
                  Events &amp; campus activities
                </h2>
                <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                  Conferences, workshops, hackathons, and student leadership gatherings.
                </p>
              </div>
              <Link
                to="/calendar"
                className="text-xs sm:text-sm font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline whitespace-nowrap"
              >
                Open calendar →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {eventsAndActivities.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={savedIds.includes(opp.id)}
                  onToggleSave={toggleSavedId}
                  compact
                />
              ))}
            </div>
          </section>
        )}

        {/* Newsletter Subscription (Screen 13) */}
        <NewsletterCard />

        {/* PWA Installation Card (Screen 14) */}
        <PWAInstallCard />
      </div>
    </AppShell>
  );
};
