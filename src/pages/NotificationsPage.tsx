import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Clock, Sparkles, AlertCircle, Compass } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import type { Opportunity } from '../shared/types.ts';

export const NotificationsPage: React.FC = () => {
  const {
    preferences,
    savedIds,
    readUpdateIds,
    markUpdateRead,
    markAllUpdatesRead,
  } = useAppStorage();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const list = await fetchOpportunities({ includeClosed: true, sort: 'newest' });
        if (!cancelled) setOpportunities(list);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const updates = useMemo(
    () => deriveInAppUpdates(opportunities, savedIds, preferences),
    [opportunities, savedIds, preferences]
  );

  const unreadCount = useMemo(
    () => updates.filter((u) => !readUpdateIds.includes(u.id)).length,
    [updates, readUpdateIds]
  );

  const todayUpdates = updates.filter((u) => u.section === 'Today');
  const earlierUpdates = updates.filter((u) => u.section === 'Earlier');

  const renderIcon = (kind: string) => {
    if (kind === 'deadline') return Clock;
    if (kind === 'status') return AlertCircle;
    return Sparkles;
  };

  return (
    <AppShell
      pageTitle="Updates"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
              In-App Updates
            </h1>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Record-driven reminders for your saved opportunities and selected interests.
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllUpdatesRead(updates.map((u) => u.id))}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {/* Honest Roadmap Transparency Notice */}
        <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 text-xs text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
          These updates are generated directly from current listings, saved deadlines, and your local interests while you visit. Browser push notifications and automated 7:00 AM WAT web discovery are planned future-phase features and are not active.
        </div>

        {loading && (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && updates.length === 0 && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 sm:p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center mx-auto">
              <Bell className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              No matching updates yet
            </h2>
            <p className="mt-2 text-sm text-[#66746A] dark:text-[#A5B8AC] max-w-md mx-auto">
              Select interests or bookmark opportunities to see approaching deadlines and newly approved listings here.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/interests"
                className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] inline-flex items-center"
              >
                Choose interests
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[44px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Explore listings</span>
              </Link>
            </div>
          </div>
        )}

        {!loading && updates.length > 0 && (
          <div className="space-y-8">
            {[
              { label: 'Today', list: todayUpdates },
              { label: 'Earlier', list: earlierUpdates },
            ].map(({ label, list }) =>
              list.length > 0 ? (
                <section key={label} aria-labelledby={`updates-${label}`}>
                  <h2
                    id={`updates-${label}`}
                    className="text-xs font-semibold uppercase tracking-wider text-[#5E8066] dark:text-[#8FB89A] mb-3"
                  >
                    {label}
                  </h2>
                  <div className="divide-y divide-[#E3E7DB] dark:divide-[#233F32] rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] overflow-hidden">
                    {list.map((item) => {
                      const isRead = readUpdateIds.includes(item.id);
                      const Icon = renderIcon(item.kind);
                      return (
                        <Link
                          key={item.id}
                          to={`/opportunities/${item.slug}`}
                          onClick={() => markUpdateRead(item.id)}
                          className={`flex items-start gap-3.5 p-4 sm:p-5 transition-colors hover:bg-[#F8F6ED] dark:hover:bg-[#162E23] ${
                            isRead ? 'opacity-80' : 'bg-[#E8EFE3]/35 dark:bg-[#162E23]/60'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              item.kind === 'status'
                                ? 'bg-[#B84C45]/10 text-[#B84C45] dark:bg-[#E57D76]/15 dark:text-[#E57D76]'
                                : 'bg-[#E8EFE3] text-[#0F2F22] dark:bg-[#0A1711] dark:text-[#D4A94E]'
                            }`}
                          >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-sm leading-snug ${
                                  isRead
                                    ? 'font-medium text-[#17251D] dark:text-[#F4F1E6]'
                                    : 'font-semibold text-[#0F2F22] dark:text-[#F4F1E6]'
                                }`}
                              >
                                {item.title}
                              </p>
                              {!isRead && (
                                <span className="text-[11px] font-semibold text-[#0F2F22] dark:text-[#D4A94E] shrink-0">
                                  Unread
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                              {item.body}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ) : null
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
