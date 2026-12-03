import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Settings2 } from 'lucide-react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchCategories,
  fetchNewsletterStatus,
  subscribeNewsletter,
  unsubscribeNewsletter,
  updateNewsletterPreferences,
} from '../lib/api.ts';
import type { CategoryEntry, EmailFrequency } from '../shared/types.ts';

const FREQUENCY_OPTIONS: { value: EmailFrequency; label: string; hint: string }[] = [
  { value: 'weekly', label: 'Weekly Digest', hint: 'Curated once-a-week roundup' },
  { value: 'deadlines', label: 'Deadlines Only', hint: 'Closing-soon reminders' },
  { value: 'instant', label: 'New Verified Drops', hint: 'As soon as matching listings publish' },
];

export const NewsletterCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { newsletterEmail, setNewsletterEmail, savePreferences, preferences } = useAppStorage();
  const [categories, setCategories] = useState<CategoryEntry[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(preferences.categories);
  const [frequency, setFrequency] = useState<EmailFrequency>('weekly');
  const [verified, setVerified] = useState<boolean>(false);
  const [editingPrefs, setEditingPrefs] = useState<boolean>(false);

  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(newsletterEmail || '');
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
          setFrequency(res.subscription.frequency || 'weekly');
          setVerified(Boolean(res.subscription.verified));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [newsletterEmail]);

  const toggleCategory = (catName: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await subscribeNewsletter({
        first_name: firstName.trim(),
        email: email.trim(),
        consent,
        categories: selectedCategories,
        frequency,
      });
      setNewsletterEmail(res.email);
      setVerified(res.verified);
      savePreferences({ emailDigestEnabled: true });
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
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
        frequency,
      });
      setSelectedCategories(res.subscription.categories);
      setFrequency(res.subscription.frequency);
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
            Pick your tracks and delivery cadence. Opt out anytime in one click.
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
                      · Focus:{' '}
                      {selectedCategories.length > 0
                        ? selectedCategories.join(', ')
                        : 'All verified categories'}
                    </p>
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
                <div className="pt-3 border-t border-[#99F6E4] dark:border-[#2E325C] space-y-3">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
