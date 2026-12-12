import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Settings2 } from 'lucide-react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  BackendUnavailableError,
  fetchCategories,
  fetchNewsletterStatus,
  subscribeNewsletter,
  unsubscribeNewsletter,
  updateNewsletterPreferences,
} from '../lib/api.ts';
import { saveNewsletterSubscriberToFirestore } from '../lib/firebase.ts';
import { ALL_STANDARD_INTERESTS } from '../lib/personalisation.ts';
import type { CategoryEntry, EmailFrequency } from '../shared/types.ts';

const FREQUENCY_OPTIONS: { value: EmailFrequency; label: string; hint: string }[] = [
  { value: 'weekly', label: 'Weekly Digest', hint: 'Curated once-a-week roundup' },
  { value: 'deadlines', label: 'Deadlines Only', hint: 'Closing-soon reminders' },
  { value: 'instant', label: 'New Verified Drops', hint: 'As soon as matching listings publish' },
];

export const NewsletterCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { newsletterEmail, setNewsletterEmail, savePreferences, preferences, profile } =
    useAppStorage();

  const defaultLocation = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(', ');
  const defaultInterests = Array.from(
    new Set([...(preferences.interests || []), ...(preferences.customInterests || [])])
  );

  const [categories, setCategories] = useState<CategoryEntry[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(preferences.categories);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(defaultInterests);
  const [locationFocus, setLocationFocus] = useState<string>(defaultLocation);
  const [frequency, setFrequency] = useState<EmailFrequency>('weekly');
  const [notifyMatching, setNotifyMatching] = useState<boolean>(true);
  const [notifyDeadlines, setNotifyDeadlines] = useState<boolean>(true);
  const [notifyEvents, setNotifyEvents] = useState<boolean>(true);
  const [notifyWeekly, setNotifyWeekly] = useState<boolean>(true);

  const [verified, setVerified] = useState<boolean>(false);
  const [editingPrefs, setEditingPrefs] = useState<boolean>(false);

  const [firstName, setFirstName] = useState(profile.name ? profile.name.split(/\s+/)[0] : '');
  const [email, setEmail] = useState(newsletterEmail || profile.email || '');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetchCategories()
      .then((list) => setCategories(list.filter((c) => c.active)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!newsletterEmail) return;
    let active = true;
    fetchNewsletterStatus(newsletterEmail)
      .then((res) => {
        if (!active) return;
        if (res.subscribed && res.subscription) {
          setFirstName(res.subscription.first_name);
          setSelectedCategories(res.subscription.categories || []);
          setSelectedInterests(res.subscription.interests || []);
          setLocationFocus(res.subscription.location || '');
          setFrequency(res.subscription.frequency || 'weekly');
          setNotifyMatching(res.subscription.notify_matching_opportunities !== false);
          setNotifyDeadlines(res.subscription.notify_deadlines !== false);
          setNotifyEvents(res.subscription.notify_events !== false);
          setNotifyWeekly(res.subscription.notify_weekly_digest !== false);
          setVerified(Boolean(res.subscription.verified));
        } else if (!res.subscribed) {
          // Sync with server-side 1-click unsubscribe
          setNewsletterEmail('');
          savePreferences({ emailDigestEnabled: false });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [newsletterEmail, savePreferences, setNewsletterEmail]);

  const toggleCategory = (catName: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const cleanFirst = firstName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanLoc = locationFocus.trim();
    const docId = `nl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await subscribeNewsletter({
        first_name: cleanFirst,
        email: cleanEmail,
        consent,
        categories: selectedCategories,
        interests: selectedInterests,
        location: cleanLoc,
        frequency,
        notify_matching_opportunities: notifyMatching,
        notify_deadlines: notifyDeadlines,
        notify_events: notifyEvents,
        notify_weekly_digest: notifyWeekly,
      });
      void saveNewsletterSubscriberToFirestore({
        id: docId,
        first_name: cleanFirst,
        email: res.email,
        categories: res.categories,
        interests: res.interests || selectedInterests,
        location: res.location || cleanLoc,
        frequency: res.frequency,
        source: 'newsletter_card',
      });
      setNewsletterEmail(res.email);
      setVerified(res.verified);
      savePreferences({ emailDigestEnabled: true });
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      const isOfflineOrStatic =
        err instanceof BackendUnavailableError ||
        (err instanceof Error && err.message.toLowerCase().includes('failed to fetch'));

      if (isOfflineOrStatic && consent && cleanFirst && cleanEmail) {
        const cloudRes = await saveNewsletterSubscriberToFirestore({
          id: docId,
          first_name: cleanFirst,
          email: cleanEmail,
          categories: selectedCategories,
          interests: selectedInterests,
          location: cleanLoc,
          frequency,
          source: 'newsletter_card_cloud',
        });
        if (cloudRes.ok) {
          setNewsletterEmail(cleanEmail);
          setVerified(false);
          savePreferences({ emailDigestEnabled: true });
          setFeedback({
            type: 'ok',
            text: 'Alert preferences saved to Cloud Firestore.',
          });
          setSubmitting(false);
          return;
        }
      }

      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to subscribe right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!newsletterEmail) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await updateNewsletterPreferences({
        email: newsletterEmail,
        categories: selectedCategories,
        interests: selectedInterests,
        location: locationFocus.trim(),
        frequency,
        notify_matching_opportunities: notifyMatching,
        notify_deadlines: notifyDeadlines,
        notify_events: notifyEvents,
        notify_weekly_digest: notifyWeekly,
      });
      setSelectedCategories(res.subscription.categories);
      setSelectedInterests(res.subscription.interests || []);
      setLocationFocus(res.subscription.location || '');
      setFrequency(res.subscription.frequency);
      setNotifyMatching(res.subscription.notify_matching_opportunities !== false);
      setNotifyDeadlines(res.subscription.notify_deadlines !== false);
      setNotifyEvents(res.subscription.notify_events !== false);
      setNotifyWeekly(res.subscription.notify_weekly_digest !== false);
      setEditingPrefs(false);
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update preferences.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnsubscribe = async () => {
    if (!newsletterEmail) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await unsubscribeNewsletter(newsletterEmail);
      setNewsletterEmail('');
      setEditingPrefs(false);
      savePreferences({ emailDigestEnabled: false });
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to unsubscribe.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectableInterestPool = Array.from(
    new Set([...defaultInterests, ...ALL_STANDARD_INTERESTS.slice(0, 10)])
  ).slice(0, 12);

  return (
    <section
      aria-labelledby="newsletter-heading"
      className={`rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 ${className}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Email Updates &amp; Alerts</span>
          </div>
          <h2
            id="newsletter-heading"
            className="font-display text-xl sm:text-2xl font-semibold text-[#18181B] dark:text-[#FFFFFF] leading-tight"
          >
            Don&apos;t miss what could move you forward.
          </h2>
          <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
            Pick your opportunity categories, topic interests, location focus, and delivery cadence. Opt out anytime in one click.
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {newsletterEmail ? (
            <div className="rounded-2xl border border-[#CCFBF1] dark:border-[#2E325C] bg-[#F0FDFA] dark:bg-[#132625] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                        Subscribed as {newsletterEmail}
                      </p>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md border border-[#99F6E4] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-[#0F766E] dark:text-[#5EEAD4]">
                        {verified ? 'Verified' : 'Preferences Saved'}
                      </span>
                    </div>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] mt-1">
                      Cadence:{' '}
                      <strong>
                        {FREQUENCY_OPTIONS.find((f) => f.value === frequency)?.label || frequency}
                      </strong>{' '}
                      · Categories:{' '}
                      {selectedCategories.length > 0
                        ? selectedCategories.join(', ')
                        : 'All verified categories'}
                      {locationFocus ? ` · Location: ${locationFocus}` : ''}
                    </p>
                    {selectedInterests.length > 0 && (
                      <p className="text-[11px] text-[#52525B] dark:text-[#B9BFE3] mt-0.5">
                        Interests: {selectedInterests.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingPrefs((prev) => !prev)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>{editingPrefs ? 'Close' : 'Edit Preferences'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleUnsubscribe}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:bg-[#F8FAFC] dark:hover:bg-[#1A1E36] transition-colors shrink-0"
                  >
                    Unsubscribe
                  </button>
                </div>
              </div>

              {editingPrefs && (
                <div className="pt-3 border-t border-[#99F6E4] dark:border-[#2E325C] space-y-3.5">
                  <div>
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] mb-1.5">
                      Update frequency
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {FREQUENCY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setFrequency(opt.value)}
                          className={`rounded-xl border p-2.5 text-left transition-colors ${
                            frequency === opt.value
                              ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                              : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF]'
                          }`}
                        >
                          <p className="text-xs font-semibold">{opt.label}</p>
                          <p className="text-[11px] opacity-80 mt-0.5">{opt.hint}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="nl-edit-location"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] mb-1"
                    >
                      Location focus (city, state, country, or remote)
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                      <input
                        id="nl-edit-location"
                        type="text"
                        value={locationFocus}
                        onChange={(e) => setLocationFocus(e.target.value)}
                        placeholder="e.g. Lagos, Nigeria"
                        className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] pl-8 pr-3 text-xs text-[#18181B] dark:text-[#FFFFFF]"
                      />
                    </div>
                  </div>

                  {categories.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] mb-1.5">
                        Categories to follow (leave empty for all)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {categories.map((cat) => {
                          const active = selectedCategories.includes(cat.name);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => toggleCategory(cat.name)}
                              className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                                  : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3]'
                              }`}
                            >
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] mb-1.5">
                      Topic interests (synced with your onboarding selections)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectableInterestPool.map((item) => {
                        const active = selectedInterests.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleInterest(item)}
                            className={`min-h-[30px] px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                              active
                                ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                                : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3]'
                            }`}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] mb-1.5">
                      Notification types
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {[
                        {
                          label: 'New opportunities matching interests',
                          checked: notifyMatching,
                          set: setNotifyMatching,
                        },
                        {
                          label: 'Upcoming deadlines',
                          checked: notifyDeadlines,
                          set: setNotifyDeadlines,
                        },
                        {
                          label: 'Newly published events & workshops',
                          checked: notifyEvents,
                          set: setNotifyEvents,
                        },
                        {
                          label: 'Weekly opportunity digest',
                          checked: notifyWeekly,
                          set: setNotifyWeekly,
                        },
                      ].map((row) => (
                        <label
                          key={row.label}
                          className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 py-2 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={row.checked}
                            onChange={(e) => row.set(e.target.checked)}
                            className="h-4 w-4 accent-[#0F766E]"
                          />
                          <span>{row.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSavePreferences()}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold disabled:opacity-60"
                    >
                      {submitting ? 'Saving...' : 'Save Email Preferences'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nl-first-name" className="sr-only">
                    First name
                  </label>
                  <input
                    id="nl-first-name"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#52525B]"
                  />
                </div>
                <div>
                  <label htmlFor="nl-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="nl-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Student or personal email"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#52525B]"
                  />
                </div>
                <div>
                  <label htmlFor="nl-location" className="sr-only">
                    Location focus (optional)
                  </label>
                  <input
                    id="nl-location"
                    type="text"
                    value={locationFocus}
                    onChange={(e) => setLocationFocus(e.target.value)}
                    placeholder="City / Country (optional)"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#52525B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {FREQUENCY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFrequency(opt.value)}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      frequency === opt.value
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-[#18181B] dark:text-[#FFFFFF]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[11px] opacity-80 mt-0.5">{opt.hint}</p>
                  </button>
                ))}
              </div>

              {categories.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#52525B] dark:text-[#B9BFE3] mb-1.5">
                    Select categories (optional — defaults to all):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.slice(0, 8).map((cat) => {
                      const active = selectedCategories.includes(cat.name);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.name)}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                              : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="flex items-start gap-2.5 text-xs text-[#52525B] dark:text-[#B9BFE3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#E2E8F0] accent-[#0F766E]"
                  />
                  <span>
                    I consent to receive opportunity digests and deadline reminders from Beyond the Classroom.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold hover:bg-[#0D5F59] transition-colors shrink-0 disabled:opacity-60"
                >
                  {submitting ? 'Subscribing...' : 'Subscribe'}
                </button>
              </div>
            </form>
          )}

          {feedback && (
            <p
              className={`text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                  : 'text-[#DC2626] dark:text-[#FCA5A5]'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
