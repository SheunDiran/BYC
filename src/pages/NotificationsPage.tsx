import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  Mail,
  Megaphone,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchAnnouncements, fetchOpportunities } from '../lib/api.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import type { Opportunity, PlatformAnnouncement } from '../shared/types.ts';

export const NotificationsPage: React.FC = () => {
  const {
    preferences,
    savePreferences,
    savedIds,
    readUpdateIds,
    markUpdateRead,
    markAllUpdatesRead,
  } = useAppStorage();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [filterKind, setFilterKind] = useState<string>('all');
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetchOpportunities({ includeClosed: true }), fetchAnnouncements()])
      .then(([opps, anns]) => {
        if (!active) return;
        setOpportunities(opps);
        setAnnouncements(anns);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updates = useMemo(
    () => deriveInAppUpdates(opportunities, savedIds, preferences, announcements),
    [opportunities, savedIds, preferences, announcements]
  );

  const unreadIds = useMemo(
    () => updates.filter((u) => !readUpdateIds.includes(u.id)).map((u) => u.id),
    [updates, readUpdateIds]
  );

  const filteredUpdates = useMemo(() => {
    if (filterKind === 'all') return updates;
    return updates.filter((u) => u.kind === filterKind);
  }, [updates, filterKind]);

  const handleTogglePush = async () => {
    setPushMessage(null);
    if (preferences.pushRemindersEnabled) {
      savePreferences({ pushRemindersEnabled: false });
      setPushMessage('Browser push reminders paused.');
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushMessage('This browser does not support Web Push notifications.');
      return;
    }
    const perm = await window.Notification.requestPermission();
    if (perm === 'granted') {
      savePreferences({ pushRemindersEnabled: true });
      setPushMessage('Browser notification permission granted on this device.');
    } else {
      savePreferences({ pushRemindersEnabled: false });
      setPushMessage(
        'Notification permission was not granted. In-app alerts and email digests still work.'
      );
    }
  };

  const getKindIcon = (kind: string) => {
    switch (kind) {
      case 'deadline':
        return Clock;
      case 'match':
        return Sparkles;
      case 'announcement':
        return Megaphone;
      case 'new':
        return Calendar;
      default:
        return Bell;
    }
  };

  return (
    <AppShell
      pageTitle="Alerts"
      unreadCount={unreadIds.length}
      savedCount={savedIds.length}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
              Alerts &amp; Updates
            </h1>
            <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-1">
              Closing deadlines for saved items, interest matches, upcoming events, and platform notices.
            </p>
          </div>

          {unreadIds.length > 0 && (
            <button
              type="button"
              onClick={() => markAllUpdatesRead(unreadIds)}
              className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] inline-flex items-center gap-2 self-start"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark all read ({unreadIds.length})</span>
            </button>
          )}
        </div>

        {/* Separate Notification Channels (Email Digest vs Browser Push) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Email Digest Alerts
                </h2>
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                  {preferences.emailDigestEnabled
                    ? 'Active via your newsletter subscription.'
                    : 'Subscribe on Home or Profile to receive weekly curated emails.'}
                </p>
              </div>
            </div>
            <Link
              to="/profile"
              className="min-h-[38px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] inline-flex items-center shrink-0"
            >
              Manage
            </Link>
          </div>

          <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Device Browser Push
                </h2>
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                  {preferences.pushRemindersEnabled
                    ? 'Permission enabled for this browser.'
                    : 'Optional local reminder permission (never requested automatically).'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleTogglePush()}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                preferences.pushRemindersEnabled
                  ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'border border-[#DFD7C8] dark:border-[#214036] text-[#242A26] dark:text-[#F4EFE7]'
              }`}
            >
              {preferences.pushRemindersEnabled ? 'Enabled' : 'Enable'}
            </button>
          </div>
        </section>

        {pushMessage && (
          <p className="text-xs font-medium text-[#173D32] dark:text-[#D8C39E]">
            {pushMessage}
          </p>
        )}

        {/* Alert Category Filter */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All alerts' },
            { id: 'deadline', label: 'Deadline reminders' },
            { id: 'match', label: 'Interest matches' },
            { id: 'new', label: 'Upcoming events' },
            { id: 'announcement', label: 'Platform announcements' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                filterKind === tab.id
                  ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Updates List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredUpdates.length === 0 ? (
          <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-10 text-center space-y-3">
            <Bell className="w-8 h-8 mx-auto text-[#173D32] dark:text-[#D8C39E] opacity-75" />
            <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              You are all caught up
            </h2>
            <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] max-w-md mx-auto">
              Save opportunities or select interest categories to receive tailored deadline reminders and new opportunity alerts here.
            </p>
            <div className="flex justify-center gap-3 pt-1">
              <Link
                to="/interests"
                className="min-h-[42px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center"
              >
                Pick Interests
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center"
              >
                Explore Directory
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredUpdates.map((item) => {
              const Icon = getKindIcon(item.kind);
              const isRead = readUpdateIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => markUpdateRead(item.id)}
                  className={`rounded-2xl border p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                    isRead
                      ? 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/75 dark:bg-[#11251E]/75'
                      : 'border-[#173D32]/50 dark:border-[#D8C39E]/50 bg-[#FFFBF5] dark:bg-[#11251E]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#DCE6DA]/70 dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                        <span>{item.section}</span>
                        {!isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#173D32] dark:text-[#D8C39E]">Unread</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </div>

                  {item.slug && (
                    <Link
                      to={`/opportunities/${item.slug}`}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center shrink-0"
                    >
                      Open
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
