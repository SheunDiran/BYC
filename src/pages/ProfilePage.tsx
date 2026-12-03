import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  FileText,
  Loader2,
  PlusCircle,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import profileHeroImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { NewsletterCard } from '../components/NewsletterCard.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { parseCvWithConsent, type ExtractedCvProfile } from '../lib/api.ts';

export const ProfilePage: React.FC = () => {
  const {
    profile,
    saveProfile,
    clearProfile,
    preferences,
    clearPreferences,
    resetOnboarding,
    savedIds,
    clearSaved,
  } = useAppStorage();

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [institution, setInstitution] = useState(profile.institution);
  const [course, setCourse] = useState(profile.course);
  const [academicLevel, setAcademicLevel] = useState(profile.academicLevel);
  const [location, setLocation] = useState(profile.location);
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
  const [savedNotice, setSavedNotice] = useState(false);

  // Consent-gated CV Extraction state
  const [cvText, setCvText] = useState('');
  const [cvConsentChecked, setCvConsentChecked] = useState(false);
  const [cvBusy, setCvBusy] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvPreview, setCvPreview] = useState<ExtractedCvProfile | null>(null);
  const [cvAppliedNotice, setCvAppliedNotice] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    saveProfile({
      name: name.trim(),
      email: email.trim(),
      institution: institution.trim(),
      course: course.trim(),
      academicLevel: academicLevel.trim(),
      location: location.trim(),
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
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleClearAllForm = () => {
    clearProfile();
    setName('');
    setEmail('');
    setInstitution('');
    setCourse('');
    setAcademicLevel('');
    setLocation('');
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
    if (cvPreview.institution) setInstitution(cvPreview.institution);
    if (cvPreview.course) setCourse(cvPreview.course);
    if (cvPreview.academicLevel) setAcademicLevel(cvPreview.academicLevel);
    if (cvPreview.location) setLocation(cvPreview.location);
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
                  {preferences.categories.length} categories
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
                <label htmlFor="prof-inst" className="block text-xs font-semibold mb-1.5">
                  University / Institution
                </label>
                <input
                  id="prof-inst"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. University of Lagos"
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

              <div>
                <label htmlFor="prof-loc" className="block text-xs font-semibold mb-1.5">
                  City / Preferred Location
                </label>
                <input
                  id="prof-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Lagos, Abuja, Remote"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
                />
              </div>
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
                  className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-sm font-semibold"
                >
                  Save Local Profile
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
                  Profile updated on this device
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
