import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  BackendUnavailableError,
  fetchPublicConfig,
  submitWaitlistSignup,
} from '../lib/api.ts';
import { saveWaitlistSubscriberToFirestore } from '../lib/firebase.ts';
import { playWaitlistEmailDropSound } from '../lib/notificationSound.ts';
import { INSTITUTIONS_CATALOG } from '../lib/personalisation.ts';
import { buildWhatsappDirectUrl, resolveXProfileUrl } from '../lib/socialChannels.ts';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useWaitlistModal } from '../context/WaitlistContext.tsx';
import type { PublicConfigResponse } from '../shared/types.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCAL_WAITLIST_CACHE_KEY = 'btc_waitlist_emails_v1';

const CATEGORY_CHOICES = [
  'Scholarships',
  'Hackathons',
  'Events',
  'Internships',
  'Fellowships',
  'Volunteering',
  'Training Programmes',
];

const INTEREST_CHOICES = [
  'AI & Tech',
  'Software & Product',
  'Engineering',
  'Research & Academia',
  'Leadership',
  'Community & Volunteering',
  'Climate & Sustainability',
  'Business & Entrepreneurship',
  'Finance & Economics',
  'Design & Creative Arts',
  'Health & Life Sciences',
];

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

export const WaitlistModal: React.FC = () => {
  const { isOpen, source, closeWaitlistModal } = useWaitlistModal();
  const { profile, preferences } = useAppStorage();

  const [fullName, setFullName] = useState(profile.name || '');
  const [email, setEmail] = useState(profile.email || '');
  const [institution, setInstitution] = useState(profile.institution || '');
  const [locationInput, setLocationInput] = useState(
    [profile.city, profile.country].filter(Boolean).join(', ')
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    preferences.categories?.length ? preferences.categories.slice(0, 7) : ['Scholarships', 'Events']
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() =>
    preferences.interests?.length ? preferences.interests.slice(0, 8) : []
  );
  const [marketingConsent, setMarketingConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    name: string;
    email: string;
    marketingConsent: boolean;
    emailDispatched: boolean;
    matchedCount: number;
    savedMode: 'backend+cloud' | 'backend' | 'cloud';
  } | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    void fetchPublicConfig().then(setPublicConfig).catch(() => {});
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeWaitlistModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeWaitlistModal]);

  if (!isOpen) return null;

  const toggleItem = (
    item: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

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
    const derivedCity =
      profile.city || (locParts.length >= 2 ? locParts[0] : locParts[0] || '');
    const derivedCountry =
      profile.country || (locParts.length >= 2 ? locParts[locParts.length - 1] : '');

    const cleanCategories = Array.from(new Set(selectedCategories));
    const cleanInterests = Array.from(
      new Set([...selectedInterests, ...(preferences.customInterests || [])])
    );

    try {
      const res = await submitWaitlistSignup({
        full_name: cleanName,
        email: cleanEmail,
        institution: cleanInstitution,
        country: derivedCountry || undefined,
        state: profile.state || undefined,
        city: derivedCity || undefined,
        categories: cleanCategories,
        interests: cleanInterests,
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
          categories: cleanCategories,
          interests: cleanInterests,
          marketing_consent: res.subscriber.marketing_consent,
          source,
        });
        rememberWaitlistEmail(cleanEmail);
        playWaitlistEmailDropSound();
        setConfirmed({
          name: res.subscriber.full_name,
          email: res.subscriber.email,
          marketingConsent: res.subscriber.marketing_consent,
          emailDispatched: Boolean(res.emailDispatched),
          matchedCount: res.matchedOpportunitiesCount ?? 0,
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
          categories: cleanCategories,
          interests: cleanInterests,
          marketing_consent: marketingConsent,
          source,
        });

        if (cloudRes.ok) {
          rememberWaitlistEmail(cleanEmail);
          playWaitlistEmailDropSound();
          setConfirmed({
            name: cleanName,
            email: cleanEmail,
            marketingConsent,
            emailDispatched: false,
            matchedCount: 0,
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#061812]/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWaitlistModal();
      }}
    >
      <div className="relative w-full max-w-xl my-auto rounded-3xl border border-[#D8E2DC] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-[#18181B] dark:text-[#FFFFFF] shadow-2xl overflow-hidden">
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0F766E] via-[#34D399] to-[#FF6B4A]" />

        <div className="p-6 sm:p-8 max-h-[88vh] overflow-y-auto space-y-5">
          {/* Modal Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Early Access &amp; Personalised Alerts</span>
              </div>
              <h2
                id="waitlist-modal-heading"
                className="font-display text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
              >
                Join the Beyond the Classroom Waitlist
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                Tell us your tracks and interests so we send you only verified openings that actually fit you.
              </p>
            </div>

            <button
              type="button"
              onClick={closeWaitlistModal}
              aria-label="Close waitlist modal"
              className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#52525B] dark:text-[#B9BFE3] hover:bg-[#F1F5F9] dark:hover:bg-[#222645] transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {confirmed ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-[#0F766E]/35 bg-[#F0FDFA] dark:bg-[#102924] p-6 space-y-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-7 h-7 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>BTC Confirmation Chime</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
                    You&apos;re on the list, {confirmed.name.split(' ')[0]}!
                  </h3>
                  <p className="text-sm text-[#3F3F46] dark:text-[#D1FAE5] leading-relaxed">
                    {confirmed.emailDispatched
                      ? `We just dropped a personalised welcome email to ${confirmed.email}${confirmed.matchedCount > 0 ? ` with ${confirmed.matchedCount} live matched opportunities` : ''}.`
                      : `Your waitlist profile (${confirmed.email}) is saved cleanly to ${confirmed.savedMode === 'backend+cloud' ? 'both the BTC database and Cloud Firestore' : 'the Beyond the Classroom database'}.`}
                  </p>
                  <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                    {confirmed.marketingConsent
                      ? 'Email alerts active for matched scholarships, hackathons, festive events & announcements.'
                      : 'Waitlist-only membership saved (no promotional emails unless opted in).'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  to="/opportunities"
                  onClick={closeWaitlistModal}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D5F59] transition-colors"
                >
                  <span>Explore Opportunities Now</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                {(publicConfig?.whatsappChannelUrl || publicConfig?.whatsappDigits) && (
                  <a
                    href={
                      publicConfig.whatsappChannelUrl ||
                      buildWhatsappDirectUrl(
                        publicConfig.whatsappDigits || '',
                        `Hi BTC! I just joined the waitlist (${confirmed.email}) — please connect me to opportunity updates.`
                      )
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#15803D] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#166534] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp Updates</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
                {resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle) && (
                  <a
                    href={resolveXProfileUrl(publicConfig?.xUrl, publicConfig?.xHandle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Follow {publicConfig?.xHandle || 'BTC'} on X</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmed(null);
                    closeWaitlistModal();
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:bg-[#F8FAFC] dark:hover:bg-[#1F2442] transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="wl-modal-name"
                    className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                  >
                    Full name <span className="text-[#FF6B4A]">*</span>
                  </label>
                  <input
                    id="wl-modal-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Chidera Okafor"
                    autoFocus
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#101324] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wl-modal-email"
                    className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                  >
                    Email address <span className="text-[#FF6B4A]">*</span>
                  </label>
                  <input
                    id="wl-modal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu.ng"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#101324] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="wl-modal-inst"
                    className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                  >
                    Institution / School <span className="text-[#71717A] font-normal">(optional)</span>
                  </label>
                  <input
                    id="wl-modal-inst"
                    type="text"
                    list="wl-modal-inst-list"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g. University of Lagos"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#101324] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] focus:outline-none focus:border-[#0F766E]"
                  />
                  <datalist id="wl-modal-inst-list">
                    {INSTITUTIONS_CATALOG.map((inst) => (
                      <option key={inst.id} value={inst.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="wl-modal-loc"
                    className="block text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0] mb-1"
                  >
                    City &amp; Country <span className="text-[#71717A] font-normal">(optional)</span>
                  </label>
                  <input
                    id="wl-modal-loc"
                    type="text"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="e.g. Lagos, Nigeria"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#101324] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              {/* Opportunity Categories */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0]">
                  Opportunity tracks you want
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_CHOICES.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleItem(cat, setSelectedCategories)}
                        aria-pressed={active}
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                          active
                            ? 'bg-[#0F766E] border-[#0F766E] text-[#FFFFFF]'
                            : 'bg-[#F8FAFC] dark:bg-[#101324] border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3] hover:border-[#0F766E]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interest Focus */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#18181B] dark:text-[#E2E8F0]">
                  Your interests <span className="text-[#71717A] font-normal">(tap all that apply)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_CHOICES.map((interest) => {
                    const active = selectedInterests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleItem(interest, setSelectedInterests)}
                        aria-pressed={active}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 border transition-colors ${
                          active
                            ? 'bg-[#18181B] dark:bg-[#0F766E] border-[#18181B] dark:border-[#0F766E] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] dark:bg-[#101324] border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3] hover:border-[#0F766E]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>{interest}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Marketing Consent */}
              <label className="flex items-start gap-2.5 cursor-pointer rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC]/70 dark:bg-[#101324] p-3">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => setMarketingConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span className="text-xs text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                  Send me personalised email alerts when matching scholarships, hackathons, festive December events, and site launch news drop. (Optional — you can unsubscribe anytime.)
                </span>
              </label>

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3A1619] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3.5 py-2.5"
                >
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] dark:text-[#94A3B8]">
                  <BellRing className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                  <span>Instant confirmation + matched picks</span>
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <span>Join Waitlist</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
