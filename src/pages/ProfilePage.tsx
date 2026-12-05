import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Cloud,
  FileText,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  PlusCircle,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import profileHeroImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import { AppShell } from '../components/AppShell.tsx';
import {
  InstitutionLocationPicker,
  type InstitutionLocationValue,
} from '../components/InstitutionLocationPicker.tsx';
import { NewsletterCard } from '../components/NewsletterCard.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  BackendUnavailableError,
  loginStudentAccount,
  parseCvWithConsent,
  registerStudentAccount,
  saveStudentOnboardingOrProfile,
  type ExtractedCvProfile,
} from '../lib/api.ts';
import {
  signInWithGooglePopup,
  signOutFirebase,
  subscribeFirebaseAuth,
  syncStudentProfileToFirestore,
} from '../lib/firebase.ts';
import {
  INTEREST_GROUPS,
  deduplicateInterests,
  validateCustomInterest,
} from '../lib/personalisation.ts';

export const ProfilePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    profile,
    saveProfile,
    clearProfile,
    preferences,
    savePreferences,
    clearPreferences,
    resetOnboarding,
    applyServerStudentProfile,
    savedIds,
    clearSaved,
  } = useAppStorage();
  const { studentToken, studentUser, setStudentSession } = useAuthSession();

  // Student Account Auth
  const [authTab, setAuthTab] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'login' ? 'login' : 'register'
  );
  const [authName, setAuthName] = useState(profile.name || '');
  const [authEmail, setAuthEmail] = useState(profile.email || '');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authMsg, setAuthMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Categorized + Custom Interests
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() =>
    deduplicateInterests([...(preferences.interests || []), ...(preferences.tags || [])])
  );
  const [customInterests, setCustomInterests] = useState<string[]>(() =>
    deduplicateInterests(preferences.customInterests || [])
  );
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [customInterestErr, setCustomInterestErr] = useState<string | null>(null);
  const [interestsSavedNotice, setInterestsSavedNotice] = useState(false);

  // Profile fields
  const [name, setName] = useState(studentUser?.full_name || profile.name);
  const [email, setEmail] = useState(studentUser?.email || profile.email);
  const [instLoc, setInstLoc] = useState<InstitutionLocationValue>(() => ({
    institution: studentUser?.profile.institution || profile.institution || '',
    institutionId: studentUser?.profile.institution_id || profile.institutionId || '',
    institutionCountry:
      studentUser?.profile.institution_country || profile.institutionCountry || '',
    institutionState:
      studentUser?.profile.institution_state || profile.institutionState || '',
    institutionCity:
      studentUser?.profile.institution_city || profile.institutionCity || '',
    country: studentUser?.profile.location_country || profile.country || '',
    state: studentUser?.profile.location_state || profile.state || '',
    city: studentUser?.profile.location_city || profile.city || '',
  }));
  const [course, setCourse] = useState(profile.course);
  const [academicLevel, setAcademicLevel] = useState(profile.academicLevel);
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [experienceAreas, setExperienceAreas] = useState(profile.experienceAreas);
  const [workExperience, setWorkExperience] = useState(profile.workExperience);
  const [volunteeringExperience, setVolunteeringExperience] = useState(
    profile.volunteeringExperience
  );
  const [leadershipExperience, setLeadershipExperience] = useState(
    profile.leadershipExperience
  );
  const [projectsCompleted, setProjectsCompleted] = useState(profile.projectsCompleted);
  const [certifications, setCertifications] = useState(profile.certifications);
  const [achievements, setAchievements] = useState(profile.achievements);
  const [portfolioLinks, setPortfolioLinks] = useState(profile.portfolioLinks);
  const [careerInterests, setCareerInterests] = useState(profile.careerInterests);
  const [aiConsentGranted, setAiConsentGranted] = useState(profile.aiConsentGranted);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [savingBusy, setSavingBusy] = useState(false);

  // Consent-gated CV Extraction state
  const [cvText, setCvText] = useState('');
  const [cvConsentChecked, setCvConsentChecked] = useState(false);
  const [cvBusy, setCvBusy] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvPreview, setCvPreview] = useState<ExtractedCvProfile | null>(null);
  const [cvAppliedNotice, setCvAppliedNotice] = useState(false);

  useEffect(() => {
    if (searchParams.get('mode') === 'login') {
      setAuthTab('login');
    }
  }, [searchParams]);

  useEffect(() => {
    return subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
    });
  }, []);

  const handleGoogleCloudSync = async () => {
    if (cloudSyncBusy) return;
    setCloudSyncBusy(true);
    setAuthMsg(null);
    try {
      const user = firebaseUser ?? (await signInWithGooglePopup());
      if (!user) return;
      const resolvedName = name.trim() || user.displayName || '';
      const resolvedEmail = email.trim() || user.email || '';
      if (resolvedName && !name.trim()) setName(resolvedName);
      if (resolvedEmail && !email.trim()) setEmail(resolvedEmail);

      await syncStudentProfileToFirestore({
        full_name: resolvedName,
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
      setAuthMsg({
        type: 'ok',
        text: `Synced to Cloud Firestore as ${user.email || user.displayName || 'Google Student'}.`,
      });
    } catch (err) {
      setAuthMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to sync with Google Cloud right now.',
      });
    } finally {
      setCloudSyncBusy(false);
    }
  };

  const handleStudentAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      if (authTab === 'register') {
        const res = await registerStudentAccount({
          full_name: authName.trim(),
          email: authEmail.trim(),
          password: authPassword,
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
          onboarding_completed: true,
        });
        setStudentSession(res.token, res.user);
        applyServerStudentProfile(res.user);
        setName(res.user.full_name);
        setEmail(res.user.email);
        setAuthPassword('');
        setAuthMsg({
          type: 'ok',
          text: 'BTC Student Account created and synced with your personalisation settings.',
        });
      } else {
        const res = await loginStudentAccount({
          email: authEmail.trim(),
          password: authPassword,
        });
        setStudentSession(res.token, res.user);
        applyServerStudentProfile(res.user);
        setName(res.user.full_name);
        setEmail(res.user.email);
        setSelectedInterests(res.user.profile.interests || []);
        setCustomInterests(res.user.profile.custom_interests || []);
        setInstLoc({
          institution: res.user.profile.institution || '',
          institutionId: res.user.profile.institution_id || '',
          institutionCountry: res.user.profile.institution_country || '',
          institutionState: res.user.profile.institution_state || '',
          institutionCity: res.user.profile.institution_city || '',
          country: res.user.profile.location_country || '',
          state: res.user.profile.location_state || '',
          city: res.user.profile.location_city || '',
        });
        setAuthPassword('');
        setAuthMsg({
          type: 'ok',
          text: `Welcome back, ${res.user.full_name}! Account preferences loaded.`,
        });
      }
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setAuthMsg({
          type: 'err',
          text: 'Password accounts require the BTC backend server. Use "Sync with Google (Cloud)" below to save your profile directly to Cloud Firestore.',
        });
      } else {
        setAuthMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to authenticate right now.',
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const toggleStandardInterest = (item: string) => {
    setSelectedInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleAddCustomInterest = () => {
    setCustomInterestErr(null);
    const check = validateCustomInterest(
      customInterestInput,
      selectedInterests,
      customInterests
    );
    if (!check.ok) {
      setCustomInterestErr(check.error);
      return;
    }
    setCustomInterests((prev) => [...prev, check.value]);
    setCustomInterestInput('');
  };

  const handleSaveInterests = async () => {
    savePreferences({
      interests: selectedInterests,
      customInterests,
      onboardingComplete: true,
    });
    if (studentToken) {
      try {
        const updated = await saveStudentOnboardingOrProfile(studentToken, {
          interests: selectedInterests,
          custom_interests: customInterests,
        });
        setStudentSession(studentToken, updated);
      } catch {
        // Local storage already persisted cleanly
      }
    }
    void syncStudentProfileToFirestore({
      full_name: name.trim() || studentUser?.full_name || '',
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
      onboarding_step: 4,
    }).catch(() => {});
    setInterestsSavedNotice(true);
    window.setTimeout(() => setInterestsSavedNotice(false), 3000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBusy) return;
    setSavingBusy(true);

    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const locationString = [instLoc.city, instLoc.state, instLoc.country]
      .filter(Boolean)
      .join(', ');

    saveProfile({
      name: name.trim(),
      email: email.trim(),
      institution: instLoc.institution.trim(),
      institutionId: instLoc.institutionId,
      institutionCountry: instLoc.institutionCountry,
      institutionState: instLoc.institutionState,
      institutionCity: instLoc.institutionCity,
      country: instLoc.country.trim(),
      state: instLoc.state.trim(),
      city: instLoc.city.trim(),
      course: course.trim(),
      academicLevel: academicLevel.trim(),
      location: locationString || profile.location,
      skills,
      experienceAreas: experienceAreas.trim(),
      workExperience: workExperience.trim(),
      volunteeringExperience: volunteeringExperience.trim(),
      leadershipExperience: leadershipExperience.trim(),
      projectsCompleted: projectsCompleted.trim(),
      certifications: certifications.trim(),
      achievements: achievements.trim(),
      portfolioLinks: portfolioLinks.trim(),
      careerInterests: careerInterests.trim(),
      aiConsentGranted,
    });

    if (studentToken) {
      try {
        const updated = await saveStudentOnboardingOrProfile(studentToken, {
          full_name: name.trim() || undefined,
          institution: instLoc.institution.trim(),
          institution_id: instLoc.institutionId,
          institution_country: instLoc.institutionCountry,
          institution_state: instLoc.institutionState,
          institution_city: instLoc.institutionCity,
          location_country: instLoc.country.trim(),
          location_state: instLoc.state.trim(),
          location_city: instLoc.city.trim(),
          course: course.trim(),
          academic_level: academicLevel.trim(),
          skills,
          career_interests: careerInterests.trim(),
          interests: selectedInterests,
          custom_interests: customInterests,
        });
        setStudentSession(studentToken, updated);
        setSavedNotice('Profile synced to your BTC account and this device.');
      } catch {
        setSavedNotice('Profile saved on this device (account sync retry needed later).');
      }
    } else {
      setSavedNotice('Profile updated on this device.');
    }
    void syncStudentProfileToFirestore({
      full_name: name.trim() || studentUser?.full_name || '',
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
      onboarding_step: 4,
    }).catch(() => {});
    setSavingBusy(false);
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleClearAllForm = () => {
    clearProfile();
    setName('');
    setEmail('');
    setInstLoc({
      institution: '',
      institutionId: '',
      institutionCountry: '',
      institutionState: '',
      institutionCity: '',
      country: '',
      state: '',
      city: '',
    });
    setCourse('');
    setAcademicLevel('');
    setSkillsText('');
    setExperienceAreas('');
    setWorkExperience('');
    setVolunteeringExperience('');
    setLeadershipExperience('');
    setProjectsCompleted('');
    setCertifications('');
    setAchievements('');
    setPortfolioLinks('');
    setCareerInterests('');
    setAiConsentGranted(false);
    setCvPreview(null);
    setCvText('');
    setCvConsentChecked(false);
  };

  const handleCvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCvText(reader.result.slice(0, 12000));
      }
    };
    reader.onerror = () => {
      setCvError('Could not read file text. Please paste your CV text directly below.');
    };
    reader.readAsText(file);
  };

  const handleExtractCv = async (e: React.FormEvent) => {
    e.preventDefault();
    setCvError(null);
    setCvAppliedNotice(false);
    setCvBusy(true);
    try {
      const extracted = await parseCvWithConsent(cvText, cvConsentChecked);
      setCvPreview(extracted);
    } catch (err) {
      setCvError(
        err instanceof Error ? err.message : 'Unable to extract CV details right now.'
      );
    } finally {
      setCvBusy(false);
    }
  };

  const applyCvPreviewToForm = () => {
    if (!cvPreview) return;
    if (cvPreview.institution || cvPreview.location) {
      setInstLoc((prev) => ({
        ...prev,
        institution: cvPreview.institution || prev.institution,
        city: cvPreview.location || prev.city,
      }));
    }
    if (cvPreview.course) setCourse(cvPreview.course);
    if (cvPreview.academicLevel) setAcademicLevel(cvPreview.academicLevel);
    if (cvPreview.skills && cvPreview.skills.length > 0) {
      setSkillsText(cvPreview.skills.join(', '));
    }
    if (cvPreview.workExperience) setWorkExperience(cvPreview.workExperience);
    if (cvPreview.volunteeringExperience) {
      setVolunteeringExperience(cvPreview.volunteeringExperience);
    }
    if (cvPreview.leadershipExperience) {
      setLeadershipExperience(cvPreview.leadershipExperience);
    }
    if (cvPreview.projectsCompleted) setProjectsCompleted(cvPreview.projectsCompleted);
    if (cvPreview.certifications) setCertifications(cvPreview.certifications);
    if (cvPreview.achievements) setAchievements(cvPreview.achievements);
    if (cvPreview.portfolioLinks) setPortfolioLinks(cvPreview.portfolioLinks);
    if (cvPreview.careerInterests) setCareerInterests(cvPreview.careerInterests);
    setCvAppliedNotice(true);
  };

  return (
    <AppShell pageTitle="Profile" savedCount={savedIds.length}>
      <PageHeroBanner
        imageSrc={profileHeroImg}
        imageAlt="Student reviewing career opportunities and portfolio readiness"
        eyebrow="Personal Workspace"
        title="Profile & Preferences"
        subtitle="Optional student companion details saved locally on this device—add as much or as little as you want for tailored Beyond AI guidance."
        compact
        rightSlot={
          <div className="rounded-xl bg-[#0B221B]/80 backdrop-blur-md border border-[#FFFFFF]/20 p-1">
            <ThemeToggle showLabel className="!text-[#FFFFFF]" />
          </div>
        }
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Quick Shortcuts */}
        <ScrollReveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              to="/saved"
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 flex items-center justify-between hover:border-[#0F766E] transition-colors"
            >
              <div>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">Saved &amp; Tracker</p>
                <p className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF] font-mono">
                  {savedIds.length} saved
                </p>
              </div>
              <Bookmark className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            </Link>

            <Link
              to="/interests"
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 flex items-center justify-between hover:border-[#0F766E] transition-colors"
            >
              <div>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">Selected Interests</p>
                <p className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF] font-mono">
                  {selectedInterests.length + customInterests.length} active
                </p>
              </div>
              <SlidersHorizontal className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            </Link>

            <Link
              to="/assistant"
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 flex items-center justify-between hover:border-[#0F766E] transition-colors"
            >
              <div>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">Beyond AI</p>
                <p className="font-display text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Check eligibility →
                </p>
              </div>
              <Sparkles className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            </Link>

            <Link
              to="/contribute"
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 flex items-center justify-between hover:border-[#0F766E] transition-colors"
            >
              <div>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">Contributor Portal</p>
                <p className="font-display text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Post opportunity →
                </p>
              </div>
              <PlusCircle className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            </Link>
          </div>
        </ScrollReveal>

        {/* BTC Student Account Sync */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4">
          {studentUser ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] mt-0.5 shrink-0" />
                <div>
                  <p className="font-display text-base font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                    Signed in as {studentUser.full_name}
                  </p>
                  <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                    {studentUser.email} · Interests, institution, and location sync directly with BTC.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStudentSession(null, null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                    BTC Student Account (Optional Sync)
                  </h2>
                  <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                    Create a student account or sign in to save your interests, institution, and location to BTC&apos;s database.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAuthTab('login')}
                    className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold ${
                      authTab === 'login'
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('register')}
                    className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold ${
                      authTab === 'register'
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              <form onSubmit={handleStudentAuthSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                {authTab === 'register' && (
                  <div>
                    <label htmlFor="st-auth-name" className="block text-xs font-semibold mb-1">
                      Full name
                    </label>
                    <input
                      id="st-auth-name"
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Amina Bello"
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="st-auth-email" className="block text-xs font-semibold mb-1">
                    Email address
                  </label>
                  <input
                    id="st-auth-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@university.edu.ng"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="st-auth-pass" className="block text-xs font-semibold mb-1">
                    Password
                  </label>
                  <input
                    id="st-auth-pass"
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="sm:col-span-3 sm:w-fit min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>
                    {authTab === 'register'
                      ? 'Create Student Account & Sync'
                      : 'Sign In to Student Account'}
                  </span>
                </button>
              </form>

              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                  {firebaseUser
                    ? `Cloud linked as ${firebaseUser.email || firebaseUser.displayName || 'Google account'}`
                    : 'Or link your Google account for instant Cloud Firestore sync anywhere:'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={() => void handleGoogleCloudSync()}
                    className="min-h-[38px] px-4 rounded-xl border border-[#0F766E] dark:border-[#5EEAD4] text-[#0F766E] dark:text-[#5EEAD4] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {cloudSyncBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {firebaseUser ? 'Sync Profile to Cloud Now' : 'Sync with Google (Cloud)'}
                    </span>
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      onClick={() => void signOutFirebase()}
                      className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#52525B] dark:text-[#B9BFE3]"
                    >
                      Disconnect Google
                    </button>
                  )}
                </div>
              </div>

              {authMsg && (
                <p
                  className={`text-xs font-medium ${
                    authMsg.type === 'ok'
                      ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                      : 'text-[#DC2626] dark:text-[#FCA5A5]'
                  }`}
                >
                  {authMsg.text}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Interests & Custom Interests Manager */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Your Interests &amp; Custom Focus Areas
              </h2>
              <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                Select areas from any category or add your own custom interests to drive your Personalized Discovery feed.
              </p>
            </div>
            <Link
              to="/interests"
              className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline shrink-0"
            >
              Open 5-step onboarding →
            </Link>
          </div>

          <div className="space-y-4">
            {INTEREST_GROUPS.map((group) => (
              <div key={group.id} className="space-y-2">
                <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  {group.title}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => {
                    const active = selectedInterests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleStandardInterest(item)}
                        className={`min-h-[34px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                            : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-2.5">
            <label htmlFor="prof-custom-interest" className="block text-xs font-semibold">
              Add Custom Interest
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="prof-custom-interest"
                type="text"
                value={customInterestInput}
                onChange={(e) => {
                  setCustomInterestInput(e.target.value);
                  setCustomInterestErr(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomInterest();
                  }
                }}
                placeholder="e.g. Climate Policy, EdTech, Agritech"
                className="flex-1 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={handleAddCustomInterest}
                className="min-h-[40px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            {customInterestErr && (
              <p className="text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]">
                {customInterestErr}
              </p>
            )}
            {customInterests.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {customInterests.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 min-h-[32px] pl-3 pr-2 rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] dark:bg-[#132625] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomInterests((prev) => prev.filter((x) => x !== item))
                      }
                      aria-label={`Remove ${item}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSaveInterests()}
              className="min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold"
            >
              Save Interests
            </button>
            {interestsSavedNotice && (
              <span className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                Interests updated!
              </span>
            )}
          </div>
        </section>

        {/* Consent-Based Student Companion Profile Form */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <User className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Student Companion Profile (Local Device)
                </h2>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                  Build gradually over time. Used by Beyond AI only if you grant explicit consent below.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={aiConsentGranted}
              onClick={() => {
                const next = !aiConsentGranted;
                setAiConsentGranted(next);
                saveProfile({ aiConsentGranted: next });
              }}
              className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors shrink-0 ${
                aiConsentGranted
                  ? 'border-[#256D4E] bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                  : 'border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] text-[#52525B] dark:text-[#B9BFE3]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {aiConsentGranted
                  ? 'Beyond AI Profile Consent: ON'
                  : 'Allow Beyond AI to Use Profile'}
              </span>
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            {/* Academic Core */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold mb-1.5">
                  Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amina Bello"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-xs font-semibold mb-1.5">
                  Email (optional)
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu.ng"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-course" className="block text-xs font-semibold mb-1.5">
                  Academic Field / Course
                </label>
                <input
                  id="prof-course"
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="e.g. Systems Engineering"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-level" className="block text-xs font-semibold mb-1.5">
                  Current Academic Level
                </label>
                <select
                  id="prof-level"
                  value={academicLevel}
                  onChange={(e) => setAcademicLevel(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                >
                  <option value="">Select level (optional)</option>
                  <option value="100 Level">100 Level</option>
                  <option value="200 Level">200 Level</option>
                  <option value="300 Level">300 Level</option>
                  <option value="400 Level">400 Level</option>
                  <option value="500 Level / Final Year">500 Level / Final Year</option>
                  <option value="Postgraduate / Recent Graduate">
                    Postgraduate / Recent Graduate
                  </option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC]/60 dark:bg-[#111424]/60 p-4 sm:p-5">
              <InstitutionLocationPicker
                mode="both"
                value={instLoc}
                onChange={setInstLoc}
                showGeolocation
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-skills" className="block text-xs font-semibold mb-1.5">
                  Skills (comma-separated)
                </label>
                <input
                  id="prof-skills"
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="e.g. Python, UI Research, Public Speaking, Excel"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-career" className="block text-xs font-semibold mb-1.5">
                  Career &amp; Growth Interests
                </label>
                <input
                  id="prof-career"
                  type="text"
                  value={careerInterests}
                  onChange={(e) => setCareerInterests(e.target.value)}
                  placeholder="e.g. Product engineering, climate policy, social impact"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>
            </div>

            {/* Gradual Experience Details */}
            <details
              open={Boolean(
                workExperience ||
                  volunteeringExperience ||
                  leadershipExperience ||
                  projectsCompleted ||
                  certifications ||
                  achievements ||
                  portfolioLinks
              )}
              className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/40 dark:bg-[#0B1A15]/60 p-4 sm:p-5 space-y-4"
            >
              <summary className="cursor-pointer font-display text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                Experience, Volunteering, Projects &amp; Links (Optional — expand to add)
              </summary>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label htmlFor="prof-work" className="block text-xs font-semibold mb-1.5">
                    Work / Internship Experience
                  </label>
                  <textarea
                    id="prof-work"
                    rows={2}
                    value={workExperience}
                    onChange={(e) => setWorkExperience(e.target.value)}
                    placeholder="Past roles, SIWES, part-time jobs, freelance work..."
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-volunteer" className="block text-xs font-semibold mb-1.5">
                    Volunteering Experience
                  </label>
                  <textarea
                    id="prof-volunteer"
                    rows={2}
                    value={volunteeringExperience}
                    onChange={(e) => setVolunteeringExperience(e.target.value)}
                    placeholder="Community service, NGOs, campus outreach..."
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-lead" className="block text-xs font-semibold mb-1.5">
                    Leadership &amp; Campus Roles
                  </label>
                  <textarea
                    id="prof-lead"
                    rows={2}
                    value={leadershipExperience}
                    onChange={(e) => setLeadershipExperience(e.target.value)}
                    placeholder="Club executive, class rep, project team lead..."
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-projects" className="block text-xs font-semibold mb-1.5">
                    Projects Completed
                  </label>
                  <textarea
                    id="prof-projects"
                    rows={2}
                    value={projectsCompleted}
                    onChange={(e) => setProjectsCompleted(e.target.value)}
                    placeholder="Apps, design case studies, research papers, prototypes..."
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-certs" className="block text-xs font-semibold mb-1.5">
                    Certifications &amp; Training
                  </label>
                  <input
                    id="prof-certs"
                    type="text"
                    value={certifications}
                    onChange={(e) => setCertifications(e.target.value)}
                    placeholder="e.g. Google UX Certificate, Coursera Data Analysis"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-awards" className="block text-xs font-semibold mb-1.5">
                    Achievements &amp; Awards
                  </label>
                  <input
                    id="prof-awards"
                    type="text"
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    placeholder="e.g. Dean’s list, Hackathon finalist"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prof-links" className="block text-xs font-semibold mb-1.5">
                    Portfolio / GitHub / LinkedIn Links
                  </label>
                  <input
                    id="prof-links"
                    type="text"
                    value={portfolioLinks}
                    onChange={(e) => setPortfolioLinks(e.target.value)}
                    placeholder="https://github.com/... or portfolio URL"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-exp" className="block text-xs font-semibold mb-1.5">
                    Short Goals Summary
                  </label>
                  <input
                    id="prof-exp"
                    type="text"
                    value={experienceAreas}
                    onChange={(e) => setExperienceAreas(e.target.value)}
                    placeholder="What opportunities are you targeting this semester?"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingBusy}
                  className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-sm font-semibold disabled:opacity-60"
                >
                  {savingBusy
                    ? 'Saving...'
                    : studentToken
                      ? 'Save & Sync Profile'
                      : 'Save Local Profile'}
                </button>
                <Link
                  to="/assistant"
                  className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Test with Beyond AI</span>
                </Link>
              </div>

              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#256D4E] dark:text-[#7FD1A7]">
                  <CheckCircle2 className="w-4 h-4" />
                  {savedNotice}
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Consent-Gated CV Extraction Tool */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Extract from CV (Consent-Gated Preview)
              </h2>
              <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] mt-0.5">
                Upload a plain-text CV (.txt/.md) or paste your CV highlights below. Nothing is extracted without your explicit checkbox consent, and nothing is saved until you review and confirm.
              </p>
            </div>
          </div>

          <form onSubmit={handleExtractCv} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="cv-file-input"
                className="min-h-[40px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load .txt / .md CV file</span>
                <input
                  id="cv-file-input"
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={handleCvFileUpload}
                  className="sr-only"
                />
              </label>
              <span className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                For PDF/Word CVs, copy and paste the text below so you can inspect what gets shared.
              </span>
            </div>

            <textarea
              rows={4}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder="Paste CV text here (education, skills, projects, volunteering, leadership)..."
              className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-3 text-xs sm:text-sm"
            />

            <label className="flex items-start gap-2.5 text-xs text-[#18181B] dark:text-[#F4F6FF] cursor-pointer">
              <input
                type="checkbox"
                checked={cvConsentChecked}
                onChange={(e) => setCvConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#DFD7C8] accent-[#173D32]"
              />
              <span>
                I explicitly consent to extracting structured skills and experience fields from this CV text for my personal preview. I can edit or remove any field before saving.
              </span>
            </label>

            {cvError && (
              <p className="text-xs font-medium text-[#B44842] dark:text-[#E57D76]">
                {cvError}
              </p>
            )}

            <button
              type="submit"
              disabled={cvBusy || !cvConsentChecked || cvText.trim().length < 40}
              className="min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {cvBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Extract CV Fields for Review</span>
            </button>
          </form>

          {cvPreview && (
            <div className="rounded-2xl border border-[#256D4E]/30 bg-[#DCE6DA]/40 dark:bg-[#173128]/70 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                Extracted Preview — Inspect before applying to your profile form
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#18181B] dark:text-[#F4F6FF]">
                {cvPreview.course && (
                  <p>
                    <strong>Course:</strong> {cvPreview.course}
                  </p>
                )}
                {cvPreview.institution && (
                  <p>
                    <strong>Institution:</strong> {cvPreview.institution}
                  </p>
                )}
                {cvPreview.academicLevel && (
                  <p>
                    <strong>Level:</strong> {cvPreview.academicLevel}
                  </p>
                )}
                {cvPreview.skills && cvPreview.skills.length > 0 && (
                  <p>
                    <strong>Skills:</strong> {cvPreview.skills.join(', ')}
                  </p>
                )}
                {cvPreview.workExperience && (
                  <p className="sm:col-span-2">
                    <strong>Work:</strong> {cvPreview.workExperience}
                  </p>
                )}
                {cvPreview.projectsCompleted && (
                  <p className="sm:col-span-2">
                    <strong>Projects:</strong> {cvPreview.projectsCompleted}
                  </p>
                )}
                {cvPreview.volunteeringExperience && (
                  <p className="sm:col-span-2">
                    <strong>Volunteering:</strong> {cvPreview.volunteeringExperience}
                  </p>
                )}
                {cvPreview.leadershipExperience && (
                  <p className="sm:col-span-2">
                    <strong>Leadership:</strong> {cvPreview.leadershipExperience}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={applyCvPreviewToForm}
                  className="min-h-[38px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-xs font-semibold"
                >
                  Apply to Profile Form Above
                </button>
                {cvAppliedNotice && (
                  <span className="text-xs font-semibold text-[#256D4E] dark:text-[#7FD1A7]">
                    Populated above — review edits &amp; click &ldquo;Save Local Profile&rdquo;.
                  </span>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Newsletter Settings */}
        <NewsletterCard />

        {/* Privacy, PWA Install & Local Data Reset */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
              App Installation &amp; Privacy Controls
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton variant="primary" />
            <button
              type="button"
              onClick={() => clearPreferences()}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear interests</span>
            </button>
            <button
              type="button"
              onClick={handleClearAllForm}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
            >
              Clear all AI profile data
            </button>
            <button
              type="button"
              onClick={() => clearSaved()}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
            >
              Clear saved bookmarks
            </button>
            <button
              type="button"
              onClick={() => resetOnboarding()}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
            >
              Replay onboarding
            </button>
          </div>

          <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
            Review our{' '}
            <Link to="/legal#privacy" className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline">
              Privacy Policy &amp; Terms
            </Link>{' '}
            or visit{' '}
            <Link to="/about" className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline">
              About &amp; Support
            </Link>
            .
          </p>
        </section>
      </div>
    </AppShell>
  );
};
