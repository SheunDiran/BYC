import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import {
  BackendUnavailableError,
  fetchPublicConfig,
  submitWaitlistSignup,
} from '../lib/api.ts';
import { saveWaitlistSubscriberToFirestore } from '../lib/firebase.ts';
import { INSTITUTIONS_CATALOG } from '../lib/personalisation.ts';
import { buildWhatsappDirectUrl, resolveXProfileUrl } from '../lib/socialChannels.ts';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import type { PublicConfigResponse } from '../shared/types.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCAL_WAITLIST_CACHE_KEY = 'btc_waitlist_emails_v1';

function readCachedWaitlistEmails(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_WAITLIST_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function rememberWaitlistEmail(emailLower: string) {
  try {
    const existing = readCachedWaitlistEmails();
    if (!existing.includes(emailLower)) {
      window.localStorage.setItem(
        LOCAL_WAITLIST_CACHE_KEY,
        JSON.stringify([emailLower, ...existing].slice(0, 50))
      );
    }
  } catch {
    // Ignore storage quota issues
  }
}

function makeWaitlistDocId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `wl-${crypto.randomUUID()}`;
  }
  return `wl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const WaitlistSection: React.FC<{ source?: string }> = ({
  source = 'landing_waitlist',
}) => {
  const { profile, preferences } = useAppStorage();

  const [fullName, setFullName] = useState(profile.name || '');
  const [email, setEmail] = useState(profile.email || '');
  const [institution, setInstitution] = useState(profile.institution || '');
  const [locationInput, setLocationInput] = useState(
    [profile.city, profile.country].filter(Boolean).join(', ')
  );
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    name: string;
    email: string;
    marketingConsent: boolean;
    emailDispatched: boolean;
    savedMode: 'backend+cloud' | 'backend' | 'cloud';
  } | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);

  useEffect(() => {
    void fetchPublicConfig().then(setPublicConfig).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = fullName.replace(/\s+/g, ' ').trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanInstitution = institution.replace(/\s+/g, ' ').trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const locParts = locationInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const derivedCity = profile.city || (locParts.length >= 2 ? locParts[0] : locParts[0] || '');
    const derivedCountry =
      profile.country || (locParts.length >= 2 ? locParts[locParts.length - 1] : '');
    const combinedInterests = Array.from(
      new Set([...(preferences.interests || []), ...(preferences.customInterests || [])])
    );

    try {
      const res = await submitWaitlistSignup({
        full_name: cleanName,
        email: cleanEmail,
        institution: cleanInstitution,
        country: derivedCountry || undefined,
        state: profile.state || undefined,
        city: derivedCity || undefined,
        categories: preferences.categories,
        interests: combinedInterests,
        marketing_consent: marketingConsent,
        source,
      });

      if (res.ok && res.subscriber?.id) {
        const cloudSync = await saveWaitlistSubscriberToFirestore({
          id: res.subscriber.id,
          full_name: res.subscriber.full_name,
          email: res.subscriber.email,
          institution: res.subscriber.institution,
          country: derivedCountry,
          state: profile.state || '',
          city: derivedCity,
          marketing_consent: res.subscriber.marketing_consent,
          source,
        });
        rememberWaitlistEmail(cleanEmail);
        setConfirmed({
          name: res.subscriber.full_name,
          email: res.subscriber.email,
          marketingConsent: res.subscriber.marketing_consent,
          emailDispatched: Boolean(res.emailDispatched),
          savedMode: cloudSync.ok ? 'backend+cloud' : 'backend',
        });
      } else {
        setErrorMsg('Could not confirm your signup. Please try again.');
      }
    } catch (err) {
      const isStaticOrNetworkFallback =
        err instanceof BackendUnavailableError ||
        (err instanceof Error && err.message.toLowerCase().includes('failed to fetch'));

      if (isStaticOrNetworkFallback) {
        if (readCachedWaitlistEmails().includes(cleanEmail)) {
          setErrorMsg('This email address is already on the Beyond the Classroom waitlist.');
          setSubmitting(false);
          return;
        }

        const cloudRes = await saveWaitlistSubscriberToFirestore({
          id: makeWaitlistDocId(),
          full_name: cleanName,
          email: cleanEmail,
          institution: cleanInstitution,
          country: derivedCountry,
          state: profile.state || '',
          city: derivedCity,
          marketing_consent: marketingConsent,
          source,
        });

        if (cloudRes.ok) {
          rememberWaitlistEmail(cleanEmail);
          setConfirmed({
            name: cleanName,
            email: cleanEmail,
            marketingConsent,
            emailDispatched: false,
            savedMode: 'cloud',
          });
        } else {
          setErrorMsg(
            `Unable to save your waitlist entry right now (${cloudRes.error}). Please try again.`
          );
        }
      } else {
        const raw = err instanceof Error ? err.message : '';
        setErrorMsg(raw || 'Could not confirm your signup. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-heading"
      className="scroll-mt-20 bg-[#F8FAFC] dark:bg-[#151930] text-[#18181B] dark:text-[#FFFFFF] py-12 sm:py-16 border-b border-[#E2E8F0] dark:border-[#2E325C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-10 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Early Access &amp; Student Waitlist</span>
            </div>
            <h2
              id="waitlist-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
            >
              Your next opportunity starts here.
            </h2>
            <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
              Join students discovering opportunities, building experience and going beyond the classroom.
            </p>
          </div>

          <div className="lg:col-span-7">
            {confirmed ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#132625] p-6 space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-6 h-6 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-[#18181B] dark:text-[#FFFFFF]">
                      You&apos;re on the list!
                    </h3>
                    <p className="text-sm text-[#52525B] dark:text-[#D1FAE5]">
                      We&apos;ll keep you updated as BTC grows and new opportunities become available.
                    </p>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] pt-1">
                      Registered as <strong>{confirmed.name}</strong> ({confirmed.email}).{' '}
                      {confirmed.marketingConsent
                        ? 'Newsletter and promotional updates opted in.'
                        : 'Waitlist-only membership saved (no marketing emails unless opted in).'}
                    </p>
                    <p className="text-xs text-[#0F766E] dark:text-[#5EEAD4]">
                      {confirmed.emailDispatched
                        ? 'Welcome confirmation email sent to your inbox.'
                        : confirmed.savedMode === 'backend+cloud'
                          ? 'Saved cleanly to both the BTC database and Cloud Firestore.'
                          : 'Saved cleanly to the Beyond the Classroom database.'}
                    </p>
                    {(publicConfig?.whatsappChannelUrl ||
                      publicConfig?.whatsappDigits ||
                      resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle)) && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {(publicConfig?.whatsappChannelUrl || publicConfig?.whatsappDigits) && (
                          <a
                            href={
                              publicConfig.whatsappChannelUrl ||
                              buildWhatsappDirectUrl(
                                publicConfig.whatsappDigits || '',
                                `Hi BTC! I just joined the waitlist (${confirmed.email}) and would like WhatsApp alerts.`
                              )
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3.5 rounded-xl bg-[#15803D] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Join WhatsApp Alerts</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle) && (
                          <a
                            href={resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3.5 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] inline-flex items-center gap-1.5"
                          >
                            <span>Follow {publicConfig?.xHandle || 'BTC'} on X</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="wl-full-name"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                    >
                      Full name <span className="text-[#FF6B4A]">*</span>
                    </label>
                    <input
                      id="wl-full-name"
                      type="text"
                      required
                      disabled={submitting}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Amina Bello"
                      className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#0F766E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wl-email"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                    >
                      Email address <span className="text-[#FF6B4A]">*</span>
                    </label>
                    <input
                      id="wl-email"
                      type="email"
                      required
                      disabled={submitting}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com or you@university.edu.ng"
                      className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="wl-institution"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                    >
                      Institution / school{' '}
                      <span className="font-normal text-[#52525B] dark:text-[#B9BFE3]">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="wl-institution"
                      type="text"
                      list="wl-institution-datalist"
                      disabled={submitting}
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="e.g. University of Lagos, ABU Zaria"
                      className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#0F766E]"
                    />
                    <datalist id="wl-institution-datalist">
                      {INSTITUTIONS_CATALOG.map((inst) => (
                        <option key={inst.id} value={inst.name} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label
                      htmlFor="wl-location"
                      className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                    >
                      City / Country{' '}
                      <span className="font-normal text-[#52525B] dark:text-[#B9BFE3]">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="wl-location"
                      type="text"
                      disabled={submitting}
                      value={locationInput}
                      onChange={(e) => setLocationInput(e.target.value)}
                      placeholder="e.g. Lagos, Nigeria"
                      className="w-full min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#52525B] dark:text-[#B9BFE3] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    disabled={submitting}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#0F766E]"
                  />
                  <span>
                    Send me occasional BTC newsletters, updates, and curated opportunity alerts (optional). Joining the waitlist works with or without marketing emails.
                  </span>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]"
                  >
                    {errorMsg}
                  </p>
                )}

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Joining Waitlist...</span>
                      </>
                    ) : (
                      <>
                        <span>Join the Waitlist</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                  <span className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                    No full account required · Instant confirmation
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
