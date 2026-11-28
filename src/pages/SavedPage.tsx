import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Compass, Info, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { daysUntil } from '../lib/dates.ts';
import type { Opportunity } from '../shared/types.ts';

export const SavedPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const { savedIds, toggleSavedId, clearSaved, prepMap, toggleApplied } =
    useAppStorage();
  const [allItems, setAllItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const list = await fetchOpportunities({ includeClosed: true, sort: 'closing_soon' });
        if (!cancelled) setAllItems(list);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const savedOpportunities = useMemo(() => {
    const byId = new Map(allItems.map((o) => [o.id, o]));
    return savedIds
      .map((id) => byId.get(id))
      .filter((item): item is Opportunity => Boolean(item));
  }, [allItems, savedIds]);

  const missingCount = useMemo(() => {
    if (loading) return 0;
    const foundIds = new Set(savedOpportunities.map((o) => o.id));
    return savedIds.filter((id) => !foundIds.has(id)).length;
  }, [loading, savedIds, savedOpportunities]);

  const closingThisWeekCount = useMemo(() => {
    return savedOpportunities.filter((o) => {
      if (o.status !== 'published') return false;
      const days = daysUntil(o.deadline_at);
      return days !== null && days >= 0 && days <= 7;
    }).length;
  }, [savedOpportunities]);

  const appliedCount = useMemo(() => {
    return savedOpportunities.filter((o) => prepMap[o.id]?.applied).length;
  }, [savedOpportunities, prepMap]);

  return (
    <AppShell
      pageTitle="Saved"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
              Saved Opportunities
            </h1>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Keep track of listings you want to review before applying.
            </p>
          </div>

          {savedIds.length > 0 && (
            <button
              type="button"
              onClick={clearSaved}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#B84C45] dark:hover:text-[#E57D76] inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear all saved</span>
            </button>
          )}
        </div>

        {/* Authentic Summary Counts when saved items exist */}
        {!loading && savedOpportunities.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
            <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4">
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">Saved</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6] tabular-nums">
                {savedOpportunities.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4">
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">Closing in 7d</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0F2F22] dark:text-[#D4A94E] tabular-nums">
                {closingThisWeekCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4">
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">Marked Applied</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#2D8050] dark:text-[#6BCB95] tabular-nums">
                {appliedCount}
              </p>
            </div>
          </div>
        )}

        {/* Honest Saved != Applied & Local Storage Note */}
        <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#66746A] dark:text-[#A5B8AC]">
          <Info className="w-4 h-4 text-[#5E8066] dark:text-[#8FB89A] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Saved is not Applied.
            </strong>{' '}
            You still need to complete registration on each organiser&apos;s official site before its deadline. Bookmarks and checklists are stored locally on this browser; cross-device sync is not yet available.
          </p>
        </div>

        {missingCount > 0 && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#E8EFE3]/60 dark:bg-[#162E23] px-4 py-3 text-xs text-[#17251D] dark:text-[#F4F1E6]">
            {missingCount} previously bookmarked item{missingCount === 1 ? ' is' : 's are'} no longer available in public listings.
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] h-72 animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && savedOpportunities.length === 0 && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 sm:p-10 text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center mx-auto">
              <Bookmark className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              No saved opportunities yet
            </h2>
            <p className="mt-2 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Tap the bookmark icon on any event, internship, volunteering role, or scholarship to keep it handy here.
            </p>
            <Link
              to="/opportunities"
              className="mt-6 min-h-[44px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center gap-2 hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Explore Opportunities</span>
            </Link>
          </div>
        )}

        {!loading && savedOpportunities.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {savedOpportunities.map((opp) => {
              const isApplied = Boolean(prepMap[opp.id]?.applied);
              const note = prepMap[opp.id]?.note;
              return (
                <div key={opp.id} className="flex flex-col gap-2">
                  <OpportunityCard
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                  />
                  <div className="px-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      aria-pressed={isApplied}
                      onClick={() => toggleApplied(opp.id)}
                      className={`min-h-[40px] px-3 rounded-lg border font-medium inline-flex items-center gap-1.5 transition-colors ${
                        isApplied
                          ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#D4A94E]'
                          : 'bg-[#FFFCF7] border-[#E3E7DB] text-[#66746A] hover:text-[#17251D] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#A5B8AC] dark:hover:text-[#F4F1E6]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isApplied ? 'Marked Applied' : 'Mark as Applied'}</span>
                    </button>
                    {note && (
                      <span
                        className="text-[#66746A] dark:text-[#A5B8AC] truncate max-w-[180px]"
                        title={note}
                      >
                        {note}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
