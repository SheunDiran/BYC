import React, { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { subscribeNewsletter, unsubscribeNewsletter } from '../lib/api.ts';

export const NewsletterCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { newsletterEmail, setNewsletterEmail, savePreferences } = useAppStorage();
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(newsletterEmail || '');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await subscribeNewsletter({
        first_name: firstName.trim(),
        email: email.trim(),
        consent,
      });
      setNewsletterEmail(res.email);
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

  const handleUnsubscribe = async () => {
    if (!newsletterEmail) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await unsubscribeNewsletter(newsletterEmail);
      setNewsletterEmail('');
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
      className={`rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 ${className}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Weekly Digest</span>
          </div>
          <h2
            id="newsletter-heading"
            className="font-display text-xl sm:text-2xl font-semibold text-[#242A26] dark:text-[#F4EFE7] leading-tight"
          >
            Don&apos;t miss what could move you forward.
          </h2>
          <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            Receive curated new opportunities, closing deadline alerts, and campus highlights. Opt out anytime in one click.
          </p>
        </div>

        <div className="lg:col-span-7">
          {newsletterEmail ? (
            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#DCE6DA]/45 dark:bg-[#173128] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#256D4E] dark:text-[#7FD1A7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    Digest active for {newsletterEmail}
                  </p>
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                    Only sent when relevant opportunities or approaching deadlines match.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleUnsubscribe}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#F7EFE6] dark:hover:bg-[#0B1A15] transition-colors shrink-0"
              >
                Unsubscribe
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="space-y-3">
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
                    className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] px-3.5 text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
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
                    className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] px-3.5 text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-start gap-2.5 text-xs text-[#747C75] dark:text-[#A6B5AC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#DFD7C8] accent-[#173D32]"
                  />
                  <span>
                    I consent to receive opportunity digests and deadline reminders from Beyond the Classroom.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors shrink-0 disabled:opacity-60"
                >
                  {submitting ? 'Subscribing...' : 'Subscribe'}
                </button>
              </div>
            </form>
          )}

          {feedback && (
            <p
              className={`mt-3 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'text-[#256D4E] dark:text-[#7FD1A7]'
                  : 'text-[#B44842] dark:text-[#E57D76]'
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
