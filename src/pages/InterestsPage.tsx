import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import workshopHeroImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { ChristmasSnowfall } from '../components/ChristmasSnowfall.tsx';
import {
  InstitutionLocationPicker,
  type InstitutionLocationValue,
} from '../components/InstitutionLocationPicker.tsx';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useWaitlistModal } from '../context/WaitlistContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  BackendUnavailableError,
  loginStudentAccount,
  registerStudentAccount,
  saveStudentOnboardingOrProfile,
} from '../lib/api.ts';
import {
  auth,
  signInWithGooglePopup,
  subscribeFirebaseAuth,
  syncStudentProfileToFirestore,
} from '../lib/firebase.ts';
import {
  INTEREST_GROUPS,
  deduplicateInterests,
  validateCustomInterest,
} from '../lib/personalisation.ts';

const STEP_META = [
  { step: 1, label: 'Welcome', title: 'Tailor your Beyond the Classroom journey' },
  { step: 2, label: 'Interests', title: 'Select your interests & focus areas' },
  { step: 3, label: 'School', title: 'Identify your school or institution' },
  { step: 4, label: 'Location', title: 'Set your city & optional nearby location' },
  { step: 5, label: 'Finish', title: 'Save your profile & unlock recommendations' },
];

export const InterestsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    preferences,
    savePreferences,
    profile,
    saveProfile,
    applyServerStudentProfile,
    savedIds,
  } = useAppStorage();
  const { studentToken, studentUser, setStudentSession } = useAuthSession();
  const { config: seasonalConfig } = useSeasonal();
  const { openWaitlistModal } = useWaitlistModal();
  const isDecember = seasonalConfig.december_mode_enabled;

  const [step, setStep] = useState<number>(() => {
    const savedStep = preferences.onboardingStep || 1;
    return savedStep >= 1 && savedStep <= 5 ? savedStep : 1;
  });

  // Step 2: Interests + Custom interests
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() =>
    deduplicateInterests([
      ...(preferences.interests || []),
      ...(preferences.tags || []),
    ])
  );
  const [customInterests, setCustomInterests] = useState<string[]>(() =>
    deduplicateInterests(preferences.customInterests || [])
  );
  const [customInput, setCustomInput] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  // Step 3 & 4: Institution + Location
  const [instLoc, setInstLoc] = useState<InstitutionLocationValue>(() => ({
    institution: profile.institution || '',
    institutionId: profile.institutionId || '',
    institutionCountry: profile.institutionCountry || '',
    institutionState: profile.institutionState || '',
    institutionCity: profile.institutionCity || '',
    country: profile.country || '',
    state: profile.state || '',
    city: profile.city || '',
  }));
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Step 5: Optional Student Account registration / login
  const [accountMode, setAccountMode] = useState<'none' | 'register' | 'login'>(
    studentUser ? 'none' : 'register'
  );
  const [fullName, setFullName] = useState(studentUser?.full_name || profile.name || '');
  const [email, setEmail] = useState(studentUser?.email || profile.email || '');
  const [password, setPassword] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [saving, setSaving] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
    });
  }, []);

  useEffect(() => {
    if (studentUser) {
      setAccountMode('none');
      setFullName(studentUser.full_name);
      setEmail(studentUser.email);
    }
  }, [studentUser]);

  const persistProgressLocally = (nextStep: number, complete = false) => {
    const locationLabel = [instLoc.city, instLoc.state, instLoc.country]
      .filter(Boolean)
      .join(', ');

    savePreferences({
      interests: selectedInterests,
      customInterests,
      onboardingStep: nextStep,
      onboardingComplete: complete || preferences.onboardingComplete,
    });

    saveProfile({
      name: fullName.trim() || profile.name,
      email: email.trim() || profile.email,
      institution: instLoc.institution.trim(),
      institutionId: instLoc.institutionId,
      institutionCountry: instLoc.institutionCountry,
      institutionState: instLoc.institutionState,
      institutionCity: instLoc.institutionCity,
      country: instLoc.country.trim(),
      state: instLoc.state.trim(),
      city: instLoc.city.trim(),
      location: locationLabel || profile.location,
    });
  };

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(1, Math.min(5, nextStep));
    persistProgressLocally(clamped, false);
    setErrorMsg(null);
    setStep(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleInterest = (label: string) => {
    setSelectedInterests((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleAddCustomInterest = () => {
    setCustomError(null);
    const check = validateCustomInterest(customInput, selectedInterests, customInterests);
    if (!check.ok) {
      setCustomError(check.error);
      return;
    }
    setCustomInterests((prev) => [...prev, check.value]);
    setCustomInput('');
  };

  const removeCustomInterest = (label: string) => {
    setCustomInterests((prev) => prev.filter((item) => item !== label));
  };

  const totalInterestsCount = useMemo(
    () => selectedInterests.length + customInterests.length,
    [selectedInterests, customInterests]
  );

  const handleCompleteAsGuest = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      persistProgressLocally(5, true);
      if (studentToken) {
        const updated = await saveStudentOnboardingOrProfile(studentToken, {
          full_name: fullName.trim() || undefined,
          interests: selectedInterests,
          custom_interests: customInterests,
          institution: instLoc.institution.trim(),
          institution_id: instLoc.institutionId,
          institution_country: instLoc.institutionCountry,
          institution_state: instLoc.institutionState,
          institution_city: instLoc.institutionCity,
          location_country: instLoc.country.trim(),
          location_state: instLoc.state.trim(),
          location_city: instLoc.city.trim(),
          onboarding_completed: true,
          onboarding_step: 5,
        });
        setStudentSession(studentToken, updated);
        applyServerStudentProfile(updated);
      }
      if (auth.currentUser?.emailVerified) {
        await syncStudentProfileToFirestore({
          full_name: fullName.trim() || profile.name || '',
          interests: selectedInterests,
          custom_interests: customInterests,
          institution: instLoc.institution.trim(),
          institution_id: instLoc.institutionId,
          institution_country: instLoc.institutionCountry,
          institution_state: instLoc.institutionState,
          institution_city: instLoc.institutionCity,
          location_country: instLoc.country.trim(),
          location_state: instLoc.state.trim(),
          location_city: instLoc.city.trim(),
          saved_ids: savedIds,
          onboarding_completed: true,
          onboarding_step: 5,
        }).catch(() => {});
      }
      navigate('/home#personalized');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteWithGoogleCloud = async () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setErrorMsg(null);
    try {
      const user = firebaseUser ?? (await signInWithGooglePopup());
      if (!user) return;
      persistProgressLocally(5, true);
      await syncStudentProfileToFirestore({
        full_name: fullName.trim() || user.displayName || profile.name || '',
        interests: selectedInterests,
        custom_interests: customInterests,
        institution: instLoc.institution.trim(),
        institution_id: instLoc.institutionId,
        institution_country: instLoc.institutionCountry,
        institution_state: instLoc.institutionState,
        institution_city: instLoc.institutionCity,
        location_country: instLoc.country.trim(),
        location_state: instLoc.state.trim(),
        location_city: instLoc.city.trim(),
        saved_ids: savedIds,
        onboarding_completed: true,
        onboarding_step: 5,
      });
      navigate('/home#personalized');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sync with Google Cloud right now.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCompleteWithAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);
    setSaving(true);

    try {
      persistProgressLocally(5, true);

      if (accountMode === 'register') {
        if (fullName.trim().length < 2) {
          setErrorMsg('Enter your full name to create your account.');
          setSaving(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Choose a password of at least 6 characters.');
          setSaving(false);
          return;
        }
        const session = await registerStudentAccount({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          institution: instLoc.institution.trim(),
          institution_id: instLoc.institutionId,
          institution_country: instLoc.institutionCountry,
          institution_state: instLoc.institutionState,
          institution_city: instLoc.institutionCity,
          location_country: instLoc.country.trim(),
          location_state: instLoc.state.trim(),
          location_city: instLoc.city.trim(),
          interests: selectedInterests,
          custom_interests: customInterests,
          marketing_consent: marketingConsent,
          onboarding_completed: true,
          onboarding_step: 5,
        });
        setStudentSession(session.token, session.user);
        applyServerStudentProfile(session.user);
      } else if (accountMode === 'login') {
        const session = await loginStudentAccount({
          email: email.trim(),
          password,
        });
        const mergedInterests = deduplicateInterests([
          ...(session.user.profile.interests || []),
          ...selectedInterests,
        ]);
        const mergedCustom = deduplicateInterests([
          ...(session.user.profile.custom_interests || []),
          ...customInterests,
        ]);
        const synced = await saveStudentOnboardingOrProfile(session.token, {
          interests: mergedInterests,
          custom_interests: mergedCustom,
          institution: instLoc.institution.trim() || session.user.profile.institution,
          institution_id: instLoc.institutionId || session.user.profile.institution_id,
          institution_country:
            instLoc.institutionCountry || session.user.profile.institution_country,
          institution_state:
            instLoc.institutionState || session.user.profile.institution_state,
          institution_city:
            instLoc.institutionCity || session.user.profile.institution_city,
          location_country: instLoc.country.trim() || session.user.profile.location_country,
          location_state: instLoc.state.trim() || session.user.profile.location_state,
          location_city: instLoc.city.trim() || session.user.profile.location_city,
          onboarding_completed: true,
          onboarding_step: 5,
        });
        setStudentSession(session.token, synced);
        applyServerStudentProfile(synced);
      }

      navigate('/home#personalized');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setErrorMsg(
          'Password accounts require the BTC backend server, which is offline on this static host. Click "Sync with Google (Cloud)" or "Skip account & go to feed" — your preferences are saved on this device.'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to save your account right now.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const currentMeta = STEP_META[step - 1] || STEP_META[0];

  return (
    <AppShell pageTitle="Personalise BTC" savedCount={savedIds.length} transparentHero={true}>
      <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <img
            src={workshopHeroImg}
            alt=""
            className="w-full h-full object-cover opacity-18 dark:opacity-14"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAFBFD]/85 via-[#FAFBFD]/92 to-[#FAFBFD] dark:from-[#0B1220]/85 dark:via-[#0B1220]/92 dark:to-[#0B1220]" />
        </div>
        {isDecember && (
          <ChristmasSnowfall
            variant="winter-wonderland"
            forceShow
            className="absolute inset-0 z-0 pointer-events-none opacity-80"
          />
        )}
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-10 sm:pb-14">
        {/* Progress Stepper */}
        <div className="mb-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Step {step} of 5 · {currentMeta.label}</span>
            </div>
            <Link
              to="/home"
              onClick={() => persistProgressLocally(step, false)}
              className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4]"
            >
              Skip onboarding &amp; explore →
            </Link>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {STEP_META.map((item) => {
              const active = item.step === step;
              const done = item.step < step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => goToStep(item.step)}
                  className="text-left group space-y-1.5"
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      active
                        ? 'bg-[#0F766E] dark:bg-[#5EEAD4]'
                        : done
                          ? 'bg-[#0F766E]/45 dark:bg-[#5EEAD4]/45'
                          : 'bg-[#E2E8F0] dark:bg-[#2E325C]'
                    }`}
                  />
                  <span
                    className={`hidden sm:block text-[11px] font-semibold truncate ${
                      active
                        ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                        : 'text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    0{item.step}. {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF]/95 dark:bg-[#1A1E36]/95 backdrop-blur-md p-6 sm:p-9 shadow-xs space-y-6"
          >
            {/* STEP 1: WELCOME */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="space-y-3 max-w-2xl">
                  {isDecember && (
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B91C1C] dark:text-[#FDE68A]">
                      Season of Opportunity · Festive Holiday Edition
                    </p>
                  )}
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] leading-tight">
                    Welcome to Beyond the Classroom.
                  </h1>
                  <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                    In 60 seconds, tell us what excites you, where you study, and where you&apos;re based so BTC surfaces scholarships, internships, hackathons, volunteering, and campus events that actually fit you.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-4 space-y-1.5">
                    <Sparkles className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <h2 className="font-display text-sm font-semibold">1. Your Interests</h2>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      Choose from academic, tech, career, leadership, and creative tracks—or add your own.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-4 space-y-1.5">
                    <Building2 className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <h2 className="font-display text-sm font-semibold">2. Your School</h2>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      Match opportunities hosted on campus or open to students at your institution.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-4 space-y-1.5">
                    <MapPin className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <h2 className="font-display text-sm font-semibold">3. Local &amp; Remote</h2>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      Discover physical events nearby alongside remote fellowships open from anywhere.
                    </p>
                  </div>
                </div>

                {studentUser && (
                  <div className="rounded-2xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#132625] p-4 flex items-center gap-3 text-xs text-[#0F766E] dark:text-[#5EEAD4]">
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>
                      Signed in as <strong>{studentUser.full_name}</strong> ({studentUser.email}). Changes here will sync to your BTC account.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        savePreferences({ onboardingComplete: true });
                        navigate('/home');
                      }}
                      className="min-h-[46px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium text-[#52525B] dark:text-[#B9BFE3] hover:text-[#18181B] dark:hover:text-[#FFFFFF]"
                    >
                      Explore first
                    </button>
                    <button
                      type="button"
                      onClick={() => openWaitlistModal('interests_onboarding')}
                      className="min-h-[46px] px-5 rounded-xl border border-[#FF6B4A]/45 bg-[#FFF4F0] dark:bg-[#2D1B1A] text-sm font-semibold text-[#C2410C] dark:text-[#FF8A70] hover:border-[#FF6B4A] inline-flex items-center gap-1.5"
                    >
                      <span>Join the Waitlist</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <span>Start personalising</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: INTERESTS + CUSTOM INTERESTS */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]">
                      What opportunities interest you?
                    </h1>
                    <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                      Pick as many areas as fit your goals ({totalInterestsCount} selected).
                    </p>
                  </div>
                  {totalInterestsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInterests([]);
                        setCustomInterests([]);
                      }}
                      className="text-xs font-semibold text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] self-start sm:self-auto"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div className="space-y-5">
                  {INTEREST_GROUPS.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC]/70 dark:bg-[#111424]/70 p-4 sm:p-5 space-y-3"
                    >
                      <div>
                        <h2 className="font-display text-sm sm:text-base font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                          {group.title}
                        </h2>
                        <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                          {group.description}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((item) => {
                          const active = selectedInterests.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleInterest(item)}
                              className={`min-h-[38px] px-3.5 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                                active
                                  ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                                  : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#E2E8F0] hover:border-[#0F766E]/60'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              <span>{item}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Custom Interests */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] p-4 sm:p-5 space-y-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                      Add a custom interest
                    </h2>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      Something specific like Climate Tech, Fintech, Biomedical Research, or Policy? Add it below.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customInput}
                      onChange={(e) => {
                        setCustomInput(e.target.value);
                        setCustomError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomInterest();
                        }
                      }}
                      placeholder="e.g. Renewable Energy, Public Health, Blockchain"
                      className="flex-1 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] px-3.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomInterest}
                      className="min-h-[42px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add custom interest</span>
                    </button>
                  </div>

                  {customError && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
                      {customError}
                    </p>
                  )}

                  {customInterests.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {customInterests.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1.5 min-h-[34px] pl-3 pr-2 rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] dark:bg-[#132625] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => removeCustomInterest(item)}
                            aria-label={`Remove ${item}`}
                            className="p-0.5 rounded hover:bg-[#0F766E]/15"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs sm:text-sm font-medium text-[#52525B] dark:text-[#B9BFE3]"
                    >
                      Skip step
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <span>Continue to School</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: SCHOOL / INSTITUTION */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="space-y-1.5 max-w-2xl">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]">
                    Which school or institution do you attend?
                  </h1>
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    Search Nigerian and international universities, polytechnics, or colleges—or enter your school manually. This helps surface campus-specific and eligible opportunities.
                  </p>
                </div>

                <InstitutionLocationPicker
                  mode="institution"
                  value={instLoc}
                  onChange={setInstLoc}
                />

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs sm:text-sm font-medium text-[#52525B] dark:text-[#B9BFE3]"
                    >
                      Skip step
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <span>Continue to Location</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: LOCATION + OPTIONAL NEARBY DEVICE LOCATION */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="space-y-1.5 max-w-2xl">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]">
                    Where are you based right now?
                  </h1>
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    We separate physical event venues from remote opportunities open to your location—so remote fellowships never disappear just because their host is in another city.
                  </p>
                </div>

                <InstitutionLocationPicker
                  mode="location"
                  value={instLoc}
                  onChange={setInstLoc}
                  showGeolocation
                  activeGeoCoords={geoCoords}
                  onGeolocationResolved={setGeoCoords}
                />

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => goToStep(5)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs sm:text-sm font-medium text-[#52525B] dark:text-[#B9BFE3]"
                    >
                      Skip step
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(5)}
                      className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <span>Review &amp; Save</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: FINISH + ACCOUNT SYNC OR GUEST SAVE */}
            {step === 5 && (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]">
                    Your BTC profile is ready.
                  </h1>
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    Review your selections below. Save to your BTC account to keep your personalisation synced, or continue immediately as a guest.
                  </p>
                </div>

                {/* Summary Box */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-5 space-y-3 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                        Interests ({totalInterestsCount})
                      </p>
                      <p className="text-[#18181B] dark:text-[#FFFFFF] mt-0.5">
                        {totalInterestsCount > 0
                          ? [...selectedInterests, ...customInterests].join(' · ')
                          : 'None selected yet — you can customise anytime'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                        School / Institution
                      </p>
                      <p className="text-[#18181B] dark:text-[#FFFFFF] mt-0.5">
                        {instLoc.institution || 'Not set'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                        Location
                      </p>
                      <p className="text-[#18181B] dark:text-[#FFFFFF] mt-0.5">
                        {[instLoc.city, instLoc.state, instLoc.country]
                          .filter(Boolean)
                          .join(', ') || 'Not set (remote opportunities always shown)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                {studentUser ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#132625] p-4 flex items-center gap-3 text-xs text-[#0F766E] dark:text-[#5EEAD4]">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>
                        Signed in as <strong>{studentUser.full_name}</strong>. Clicking finish updates your BTC account immediately.
                      </span>
                    </div>

                    {errorMsg && (
                      <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => goToStep(4)}
                        className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleCompleteAsGuest()}
                        className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        <span>Save to Account &amp; View Dashboard</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'register', label: 'Create Student Account (Sync Profile)' },
                        { id: 'login', label: 'Sign In to Existing Account' },
                        { id: 'none', label: 'Continue on This Device (Guest)' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAccountMode(opt.id as 'register' | 'login' | 'none');
                            setErrorMsg(null);
                          }}
                          className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                            accountMode === opt.id
                              ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                              : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {accountMode === 'none' ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => goToStep(4)}
                          className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>Back</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={() => void handleCompleteWithGoogleCloud()}
                            className="min-h-[46px] px-5 rounded-xl border border-[#0F766E] dark:border-[#5EEAD4] text-[#0F766E] dark:text-[#5EEAD4] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                          >
                            {cloudBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Cloud className="w-4 h-4" />
                            )}
                            <span>{firebaseUser ? 'Sync to Google Cloud & Launch' : 'Sync with Google (Cloud)'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleCompleteAsGuest()}
                            className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                          >
                            <span>Save &amp; See Personalised Opportunities</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleCompleteWithAccount} className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {accountMode === 'register' && (
                            <div>
                              <label htmlFor="ob-name" className="block text-xs font-semibold mb-1">
                                Full name
                              </label>
                              <input
                                id="ob-name"
                                type="text"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="e.g. Amina Bello"
                                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                              />
                            </div>
                          )}

                          <div className={accountMode === 'login' ? 'sm:col-span-1' : ''}>
                            <label htmlFor="ob-email" className="block text-xs font-semibold mb-1">
                              Email address
                            </label>
                            <input
                              id="ob-email"
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@university.edu.ng"
                              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                            />
                          </div>

                          <div className={accountMode === 'register' ? 'sm:col-span-2' : ''}>
                            <label htmlFor="ob-pass" className="block text-xs font-semibold mb-1">
                              Password {accountMode === 'register' ? '(min. 6 characters)' : ''}
                            </label>
                            <input
                              id="ob-pass"
                              type="password"
                              required
                              minLength={6}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                            />
                          </div>
                        </div>

                        {accountMode === 'register' && (
                          <label className="flex items-start gap-2.5 text-xs text-[#52525B] dark:text-[#B9BFE3] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={marketingConsent}
                              onChange={(e) => setMarketingConsent(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#0F766E]"
                            />
                            <span>
                              Send me optional email newsletters about new opportunities matching my interests.
                            </span>
                          </label>
                        )}

                        {errorMsg && (
                          <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
                            {errorMsg}
                          </p>
                        )}

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => goToStep(4)}
                            className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-sm font-medium inline-flex items-center gap-1.5"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back</span>
                          </button>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              disabled={cloudBusy}
                              onClick={() => void handleCompleteWithGoogleCloud()}
                              className="min-h-[44px] px-4 rounded-xl border border-[#0F766E] dark:border-[#5EEAD4] text-[#0F766E] dark:text-[#5EEAD4] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                            >
                              {cloudBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Cloud className="w-3.5 h-3.5" />
                              )}
                              <span>Sync with Google (Cloud)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCompleteAsGuest()}
                              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#52525B] dark:text-[#B9BFE3]"
                            >
                              Skip account &amp; go to feed
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                            >
                              {saving ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                              <span>
                                {accountMode === 'register'
                                  ? 'Create Account & Launch Feed'
                                  : 'Sign In & Sync Preferences'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        </div>
      </div>
    </AppShell>
  );
};
