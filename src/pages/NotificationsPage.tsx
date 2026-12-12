import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  ExternalLink,
  Mail,
  Megaphone,
  MessageCircle,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import communityVolunteerImg from '../assets/images/hero_community_volunteer_1795779549098.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { NewsletterCard } from '../components/NewsletterCard.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchAnnouncements,
  fetchOpportunities,
  fetchPublicConfig,
} from '../lib/api.ts';
import {
  buildWhatsappDirectUrl,
  resolveXProfileUrl,
} from '../lib/socialChannels.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import type {
  Opportunity,
  PlatformAnnouncement,
  PublicConfigResponse,
  ReminderWindowDays,
} from '../shared/types.ts';

const REMINDER_WINDOWS: { days: ReminderWindowDays; label: string }[] = [
  { days: 7, label: '7 days before' },
  { days: 3, label: '3 days before' },
  { days: 1, label: '1 day before' },
];

export const NotificationsPage: React.FC = () => {
  const {
    preferences,
    savePreferences,
    toggleReminderInterval,
    savedIds,
    readUpdateIds,
    markUpdateRead,
    markAllUpdatesRead,
  } = useAppStorage();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [filterKind, setFilterKind] = useState<string>('all');
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOpportunities({ includeClosed: true, limit: 200 }),
      fetchAnnouncements(),
      fetchPublicConfig(),
    ])
      .then(([opps, anns, cfg]) => {
        if (!active) return;
        setOpportunities(opps);
        setAnnouncements(anns);
        setPublicConfig(cfg);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    const onChannelsUpdated = () => {
      void fetchPublicConfig().then((cfg) => {
        if (active) setPublicConfig(cfg);
      });
    };
    window.addEventListener('btc:channels-updated', onChannelsUpdated);
    return () => {
      active = false;
      window.removeEventListener('btc:channels-updated', onChannelsUpdated);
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
      transparentHero={true}
    >
      <PageHeroBanner
        withNavOffset
        scrimVariant="emerald"
        imageSrc={communityVolunteerImg}
        imageAlt="Student leaders engaging on campus updates and community projects"
        eyebrow="Deadline Intelligence & Digests"
        title="Alerts & Updates"
        subtitle="Closing deadlines for saved items, interest matches, upcoming events, and platform notices."
        compact
        rightSlot={
          unreadIds.length > 0 ? (
            <button
              type="button"
              onClick={() => markAllUpdatesRead(unreadIds)}
              className="min-h-[42px] px-4 rounded-xl bg-[#FFFFFF] text-[#0B221B] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#F0FDFA] transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark all read ({unreadIds.length})</span>
            </button>
          ) : undefined
        }
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <ScrollReveal>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Email Digest Alerts
                  </h2>
                  <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] mt-0.5">
                    {preferences.emailDigestEnabled
                      ? 'Active. Edit your category focus & frequency below.'
                      : 'Subscribe below to receive curated opportunity emails.'}
                  </p>
                </div>
              </div>
              <a
                href="#newsletter-card-section"
                className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center shrink-0 hover:border-[#0F766E]"
              >
                Preferences
              </a>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Device Browser Push
                  </h2>
                  <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] mt-0.5">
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
                    ? 'bg-[#0F766E] text-[#FFFFFF]'
                    : 'border border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#F4F6FF]'
                }`}
              >
                {preferences.pushRemindersEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
          </section>
        </ScrollReveal>

        <ScrollReveal delay={0.04}>
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Deadline Reminder Windows
              </h2>
              <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] mt-0.5">
                Choose when saved open opportunities trigger reminders (expired items are excluded).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {REMINDER_WINDOWS.map((win) => {
                const active = preferences.reminderIntervals.includes(win.days);
                return (
                  <button
                    key={win.days}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleReminderInterval(win.days)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    {win.label}
                  </button>
                );
              })}
            </div>
          </section>
        </ScrollReveal>

        <ScrollReveal delay={0.05}>
          {(() => {
            const waChannel = publicConfig?.whatsappChannelUrl || '';
            const waDirect = publicConfig?.whatsappDigits
              ? buildWhatsappDirectUrl(
                  publicConfig.whatsappDigits,
                  'Hi Beyond the Classroom! Please add me to WhatsApp student opportunity & deadline alerts.'
                )
              : '';
            const xUrl = resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle);
            const hasAnySocial = Boolean(waChannel || waDirect || xUrl);
            return (
              <section className="rounded-2xl border border-[#0F766E]/25 bg-gradient-to-br from-[#F0FDFA] via-[#FFFFFF] to-[#FFFBF2] dark:from-[#102924] dark:via-[#1A1E36] dark:to-[#171A30] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>WhatsApp &amp; X Instant Updates</span>
                  </div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Get new scholarships, hackathons &amp; campus drops on WhatsApp &amp; X
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                    {publicConfig?.communityTagline ||
                      'Follow live verified student dispatches, urgent deadline alerts, and curated weekend events where you already check daily.'}
                  </p>
                  {!hasAnySocial && (
                    <p className="text-[11px] text-[#71717A] dark:text-[#94A3B8]">
                      Official WhatsApp &amp; X links are being connected by BTC moderators. Email digests below are active immediately.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {waChannel && (
                    <a
                      href={waChannel}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-[#15803D] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#166534] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Join WhatsApp Channel</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {waDirect && (
                    <a
                      href={waDirect}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl border border-[#15803D]/40 bg-[#FFFFFF] dark:bg-[#111424] text-[#15803D] dark:text-[#86EFAC] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#15803D] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp Alert Opt-In</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {xUrl && (
                    <a
                      href={xUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                    >
                      <span>Follow {publicConfig?.xHandle || 'BTC'} on X</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </section>
            );
          })()}
        </ScrollReveal>

        {pushMessage && (
          <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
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
            { id: 'status', label: 'Saved updates' },
            { id: 'announcement', label: 'Platform announcements' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                filterKind === tab.id
                  ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                  : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3]'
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
                className="h-24 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredUpdates.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-10 text-center space-y-3">
            <Bell className="w-8 h-8 mx-auto text-[#0F766E] dark:text-[#5EEAD4] opacity-75" />
            <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
              You are all caught up
            </h2>
            <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] max-w-md mx-auto">
              Save opportunities or select interest categories to receive tailored deadline reminders and new opportunity alerts here.
            </p>
            <div className="flex justify-center gap-3 pt-1">
              <Link
                to="/interests"
                className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center"
              >
                Pick Interests
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center"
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
                      ? 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/75'
                      : 'border-[#0F766E]/45 dark:border-[#5EEAD4]/40 bg-[#FFFFFF] dark:bg-[#1A1E36]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#F0FDFA] dark:bg-[#111424] text-[#0F766E] dark:text-[#5EEAD4] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                        <span>{item.section}</span>
                        {!isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0F766E] dark:text-[#5EEAD4]">Unread</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </div>

                  {item.slug && (
                    <Link
                      to={`/opportunities/${item.slug}`}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center shrink-0 hover:bg-[#0D5F59]"
                    >
                      Open
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div id="newsletter-card-section" className="pt-2">
          <NewsletterCard />
        </div>
      </div>
    </AppShell>
  );
};
