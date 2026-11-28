import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  HeartHandshake,
  LayoutGrid,
  PlusCircle,
  Search,
  SlidersHorizontal,
  Trophy,
  Wrench,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { daysUntil, getTimeGreeting } from '../lib/dates.ts';
import type { Opportunity, OpportunityCategory } from '../shared/types.ts';

type HomeCategoryTab = 'All' | OpportunityCategory;

const HOME_CATEGORY_TILES: {
  label: HomeCategoryTab;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { label: 'All', icon: LayoutGrid },
  { label: 'Events', icon: Calendar },
  { label: 'Volunteering', icon: HeartHandshake },
  { label: 'Internships', icon: Briefcase },
  { label: 'Scholarships', icon: Award },
  { label: 'Competitions', icon: Trophy },
  { label: 'Workshops', icon: Wrench },
];

export const HomePage: React.FC<{ unreadCount?: number }> = ({ unreadCount = 0 }) => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { preferences, savedIds, toggleSavedId } = useAppStorage();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<HomeCategoryTab>('All');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchOpportunities({ sort: 'closing_soon' });
      setOpportunities(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load opportunities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const greeting = getTimeGreeting();

  const hasPreferences =
    preferences.categories.length > 0 || preferences.tags.length > 0;

  const forYouList = useMemo(() => {
    if (!hasPreferences) return [];
    return opportunities
      .filter((opp) => {
        const catMatch = preferences.categories.includes(opp.category);
        const tagMatch = opp.interest_tags.some((t) => preferences.tags.includes(t));
        return catMatch || tagMatch;
      })
      .slice(0, 3);
  }, [hasPreferences, opportunities, preferences.categories, preferences.tags]);

  const featuredList = useMemo(() => {
    if (selectedCategory === 'All') {
      const communityPosts = opportunities
        .filter((o) => !o.is_sample)
        .sort(
          (a, b) =>
            Date.parse(b.published_at || b.created_at) -
            Date.parse(a.published_at || a.created_at)
        );
      const featuredSamples = opportunities.filter((o) => o.is_sample && o.featured);
      const combined = [...communityPosts, ...featuredSamples];
      return (combined.length > 0 ? combined : opportunities).slice(0, 6);
    }
    return opportunities.filter((o) => o.category === selectedCategory);
  }, [opportunities, selectedCategory]);

  const happeningSoonList = useMemo(() => {
    return opportunities
      .filter((o) => {
        const d = daysUntil(o.deadline_at || o.start_at);
        return d !== null && d >= 0 && d <= 14;
      })
      .slice(0, 3);
  }, [opportunities]);

  const recentlyAddedList = useMemo(() => {
    return [...opportunities]
      .sort(
        (a, b) =>
          Date.parse(b.published_at || b.created_at) -
          Date.parse(a.published_at || a.created_at)
      )
      .slice(0, 3);
  }, [opportunities]);

  const hasOnlySamples = useMemo(
    () => opportunities.length > 0 && opportunities.every((o) => o.is_sample),
    [opportunities]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set('q', trimmed);
    if (selectedCategory !== 'All') params.set('category', selectedCategory);
    const qs = params.toString();
    navigate(qs ? `/opportunities?${qs}` : '/opportunities');
  };

  return (
    <AppShell
      pageTitle="Home"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-8 sm:space-y-10">
        {/* Editorial Emerald Hero Banner (inspired by uploaded mockup) */}
        <section
          aria-labelledby="home-hero-heading"
          className="relative rounded-3xl overflow-hidden border border-[#E3E7DB] dark:border-[#233F32] bg-[#0F2F22] dark:bg-[#11241B] text-[#F8F6ED] shadow-sm"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Copy & CTAs */}
            <div className="relative z-10 lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-center">
              <p className="text-[11px] sm:text-xs font-medium text-[#D4A94E] tracking-wide">
                Your campus. More possibilities.
              </p>
              <h1
                id="home-hero-heading"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] text-[#F8F6ED] text-balance"
              >
                There is more{' '}
                <em className="italic font-normal text-[#D4A94E]">out there.</em>
                <br />
                Find your next step.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#E8EFE3]/90 leading-relaxed max-w-lg">
                Campus events, volunteering, internships and scholarships—organised in one thoughtful space.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/opportunities"
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#D4A94E] text-[#0A1711] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#E1BA66] transition-colors whitespace-nowrap"
                >
                  <span>Explore opportunities</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/interests"
                  className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#F8F6ED]/25 bg-[#0A1711]/45 text-[#F8F6ED] text-sm font-medium inline-flex items-center justify-center hover:bg-[#173E2E] transition-colors whitespace-nowrap"
                >
                  Choose interests
                </Link>
              </div>
            </div>

            {/* Right Feathered Campus Photography */}
            <div className="relative lg:col-span-5 min-h-[190px] sm:min-h-[240px] lg:min-h-full">
              <ImageWithFallback
                src="/src/assets/images/home_campus_hero_backdrop_1795782417421.jpg"
                alt="Students collaborating outdoors on campus at golden hour"
                aspectClassName="w-full h-full"
                className="w-full h-full object-cover object-center"
                priority
              />
              {/* Measured feather scrim seamlessly blending photo into deep emerald copy panel */}
              <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#0F2F22] via-[#0F2F22]/45 to-transparent dark:from-[#11241B] dark:via-[#11241B]/45" />
              <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#0F2F22] via-[#0F2F22]/35 to-transparent dark:from-[#11241B] dark:via-[#11241B]/35" />
            </div>
          </div>
        </section>

        {/* Greeting + Search Bar + Square Category Tiles */}
        <section aria-labelledby="home-greeting" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="home-greeting"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F2F22] dark:text-[#F4F1E6]"
              >
                {greeting}
              </h2>
              <p className="mt-0.5 text-sm text-[#66746A] dark:text-[#A5B8AC]">
                Explore opportunities at UNILAG and beyond.
              </p>
            </div>
            <Link
              to="/future"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline self-start sm:self-auto"
            >
              <span>App Info &amp; Future Vision</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* Search Bar + Category Dropdown + Full Filters */}
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row sm:items-center gap-2.5 max-w-4xl">
            <div className="relative flex-1 flex items-center min-w-0">
              <label htmlFor="home-search" className="sr-only">
                Search opportunities
              </label>
              <Search
                className="w-4 h-4 text-[#66746A] dark:text-[#A5B8AC] absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="home-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events, internships, scholarships..."
                className="w-full min-h-[48px] pl-11 pr-20 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC] focus:border-[#0F2F22] dark:focus:border-[#D4A94E] focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-semibold text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors"
              >
                Search
              </button>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex-1 sm:flex-initial">
                <label htmlFor="home-category-select" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="home-category-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as HomeCategoryTab)}
                  className="w-full sm:w-48 min-h-[48px] px-3.5 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] focus:border-[#0F2F22] dark:focus:border-[#D4A94E] focus:outline-none"
                >
                  {HOME_CATEGORY_TILES.map(({ label }) => (
                    <option key={label} value={label}>
                      {label === 'All' ? 'All Categories' : label}
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to={
                  selectedCategory === 'All'
                    ? '/opportunities'
                    : `/opportunities?category=${encodeURIComponent(selectedCategory)}`
                }
                aria-label="Open full explore filters"
                title="Open all filters"
                className="min-h-[48px] min-w-[48px] rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] hover:bg-[#dce6d5] dark:hover:bg-[#1e3c2e] flex items-center justify-center transition-colors shrink-0"
              >
                <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
              </Link>
            </div>
          </form>
        </section>

        {/* Honest Sample Data Disclosure Banner */}
        {!loading && hasOnlySamples && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] px-4 py-3.5 text-xs sm:text-sm text-[#66746A] dark:text-[#A5B8AC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="leading-relaxed">
              <strong className="font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                Sample / Demo Data:
              </strong>{' '}
              Starter cards are illustrative campus examples. Post a real source-backed listing or review entries in the Moderator Console.
            </p>
            <Link
              to="/post"
              className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline whitespace-nowrap shrink-0"
            >
              Post real listing →
            </Link>
          </div>
        )}

        {/* Loading / Error States */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-[#E8EFE3] dark:bg-[#162E23]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                  <div className="h-5 w-4/5 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                  <div className="h-4 w-full rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-[#B84C45]/30 dark:border-[#E57D76]/30 bg-[#FFFCF7] dark:bg-[#11241B] p-6 text-center">
            <p className="text-sm text-[#B84C45] dark:text-[#E57D76] font-medium">{error}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-3 min-h-[44px] px-4 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711]"
            >
              Try again
            </button>
          </div>
        )}

        {/* Opportunity Feeds */}
        {!loading && !error && (
          <div className="space-y-10">
            {/* Featured / Filtered Opportunities (Compact Row Feed on Mobile, 3-col Grid on Desktop) */}
            <section aria-labelledby="featured-heading">
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <h2
                  id="featured-heading"
                  className="font-display text-xl sm:text-2xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
                >
                  {selectedCategory === 'All'
                    ? 'Featured Opportunities'
                    : `${selectedCategory} Opportunities`}
                </h2>
                <Link
                  to={
                    selectedCategory === 'All'
                      ? '/opportunities'
                      : `/opportunities?category=${encodeURIComponent(selectedCategory)}`
                  }
                  className="text-xs sm:text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>See all</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {featuredList.length > 0 ? (
                <>
                  {/* Mobile scannable horizontal rows */}
                  <div className="md:hidden space-y-3">
                    {featuredList.map((opp, index) => (
                      <OpportunityCard
                        key={opp.id}
                        opportunity={opp}
                        isSaved={savedIds.includes(opp.id)}
                        onToggleSave={toggleSavedId}
                        layout="row"
                        priority={index < 2}
                      />
                    ))}
                  </div>

                  {/* Tablet / Desktop 3-column grid */}
                  <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {featuredList.map((opp, index) => (
                      <motion.div
                        key={opp.id}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.04 }}
                      >
                        <OpportunityCard
                          opportunity={opp}
                          isSaved={savedIds.includes(opp.id)}
                          onToggleSave={toggleSavedId}
                          priority={index < 3}
                        />
                      </motion.div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-6 text-center space-y-3">
                  <p className="text-sm text-[#66746A] dark:text-[#A5B8AC]">
                    No open {selectedCategory.toLowerCase()} listings at the moment.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711]"
                  >
                    Show all categories
                  </button>
                </div>
              )}
            </section>

            {/* For You (if preferences exist and viewing All) */}
            {selectedCategory === 'All' && hasPreferences && (
              <section aria-labelledby="for-you-heading">
                <div className="flex items-baseline justify-between gap-4 mb-4">
                  <div>
                    <h2
                      id="for-you-heading"
                      className="font-display text-xl sm:text-2xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
                    >
                      For You
                    </h2>
                    <p className="text-xs text-[#66746A] dark:text-[#A5B8AC] mt-0.5">
                      Matched to your interests ·{' '}
                      <Link
                        to="/interests"
                        className="text-[#0F2F22] dark:text-[#D4A94E] hover:underline"
                      >
                        Edit interests
                      </Link>
                    </p>
                  </div>
                  <Link
                    to="/opportunities"
                    className="text-xs sm:text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Browse all</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {forYouList.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {forYouList.map((opp, index) => (
                      <motion.div
                        key={opp.id}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                      >
                        <OpportunityCard
                          opportunity={opp}
                          isSaved={savedIds.includes(opp.id)}
                          onToggleSave={toggleSavedId}
                        />
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 text-sm text-[#66746A] dark:text-[#A5B8AC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      No open listings match your selected interests yet.
                    </span>
                    <Link
                      to="/opportunities"
                      className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline"
                    >
                      Explore all open opportunities →
                    </Link>
                  </div>
                )}
              </section>
            )}

            {/* Happening Soon */}
            {selectedCategory === 'All' && happeningSoonList.length > 0 && (
              <section aria-labelledby="soon-heading">
                <div className="flex items-baseline justify-between gap-4 mb-4">
                  <h2
                    id="soon-heading"
                    className="font-display text-xl sm:text-2xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
                  >
                    Happening Soon
                  </h2>
                  <Link
                    to="/opportunities?sort=closing_soon"
                    className="text-xs sm:text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Closing soon</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {happeningSoonList.map((opp) => (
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

            {/* Recently Added */}
            {selectedCategory === 'All' && recentlyAddedList.length > 0 && (
              <section aria-labelledby="recent-heading">
                <div className="flex items-baseline justify-between gap-4 mb-4">
                  <h2
                    id="recent-heading"
                    className="font-display text-xl sm:text-2xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
                  >
                    Recently Added
                  </h2>
                  <Link
                    to="/opportunities?sort=newest"
                    className="text-xs sm:text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>View newest</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {recentlyAddedList.map((opp) => (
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

            {/* Organiser Submission CTA */}
            <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#0F2F22] dark:bg-[#11241B] text-[#F8F6ED] dark:text-[#F4F1E6] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="max-w-xl">
                <h2 className="font-display text-xl sm:text-2xl font-semibold">
                  Hosting a student event, workshop, or fellowship?
                </h2>
                <p className="mt-2 text-sm text-[#E8EFE3]/85 dark:text-[#A5B8AC] leading-relaxed">
                  Share credible opportunities with official registration links. Posted events appear live on the site right away.
                </p>
              </div>
              <Link
                to="/post"
                className="min-h-[48px] px-5 py-3 rounded-xl bg-[#D4A94E] text-[#0F2F22] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#dfba6c] transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Post Opportunity</span>
              </Link>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
};
