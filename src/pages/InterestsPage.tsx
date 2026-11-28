import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  Check,
  HeartHandshake,
  Trophy,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BrandMark } from '../components/BrandMark.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  INTEREST_TAGS,
  OPPORTUNITY_CATEGORIES,
  type InterestTag,
  type OpportunityCategory,
} from '../shared/types.ts';

const CATEGORY_ICONS: Record<
  OpportunityCategory,
  React.ComponentType<{ className?: string }>
> = {
  Events: Calendar,
  Volunteering: HeartHandshake,
  Internships: Briefcase,
  Scholarships: Award,
  Competitions: Trophy,
  Workshops: Wrench,
};

export const InterestsPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, savePreferences } = useAppStorage();

  const [selectedCategories, setSelectedCategories] = useState<OpportunityCategory[]>(
    preferences.categories
  );
  const [selectedTags, setSelectedTags] = useState<InterestTag[]>(preferences.tags);

  const toggleCategory = (cat: OpportunityCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const toggleTag = (tag: InterestTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleContinue = () => {
    savePreferences({
      categories: selectedCategories,
      tags: selectedTags,
      onboardingComplete: true,
    });
    navigate('/home');
  };

  const handleSkip = () => {
    savePreferences({ onboardingComplete: true });
    navigate('/home');
  };

  return (
    <div className="min-h-screen bg-[#F8F6ED] text-[#17251D] dark:bg-[#0A1711] dark:text-[#F4F1E6] flex flex-col transition-colors duration-200">
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
        <BrandMark variant="lockup" tone="auto" size="sm" />
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[44px] px-3 text-sm font-medium text-[#5E8066] dark:text-[#8FB89A] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors"
          >
            Skip
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-[#5E8066] dark:text-[#D4A94E] tracking-wide">
            Tailor your feed · Local &amp; private
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#0F2F22] dark:text-[#F4F1E6] text-balance">
            What moves you beyond lectures?
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
            Select the categories and topics you want prioritised in your For You feed. You can still browse everything anytime and update these later.
          </p>
        </div>

        {/* 6 Primary Categories (2-column mobile grid) */}
        <section aria-labelledby="categories-heading" className="mt-8">
          <h2
            id="categories-heading"
            className="text-xs font-semibold text-[#5E8066] dark:text-[#8FB89A]"
          >
            Opportunity Categories
          </h2>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {OPPORTUNITY_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              const isSelected = selectedCategories.includes(category);
              return (
                <motion.button
                  key={category}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  aria-pressed={isSelected}
                  onClick={() => toggleCategory(category)}
                  className={`relative flex flex-col items-start justify-between p-4 rounded-2xl border text-left min-h-[96px] transition-colors duration-200 ${
                    isSelected
                      ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#F4F1E6]'
                      : 'bg-[#FFFCF7] border-[#E3E7DB] text-[#17251D] hover:border-[#5E8066] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#F4F1E6] dark:hover:border-[#8FB89A]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-2">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#0F2F22] text-[#F8F6ED] dark:bg-[#D4A94E] dark:text-[#0A1711]'
                          : 'bg-[#F8F6ED] text-[#5E8066] dark:bg-[#0A1711] dark:text-[#8FB89A]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>

                    <motion.span
                      initial={false}
                      animate={{
                        scale: isSelected ? 1 : 0.6,
                        opacity: isSelected ? 1 : 0,
                      }}
                      transition={{ duration: 0.18 }}
                      className="w-6 h-6 rounded-full bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711] flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </motion.span>
                  </div>

                  <span className="mt-3 text-sm font-semibold">{category}</span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Optional Topical Tags */}
        <section aria-labelledby="topics-heading" className="mt-8">
          <h2
            id="topics-heading"
            className="text-xs font-semibold text-[#5E8066] dark:text-[#8FB89A]"
          >
            Other Interests (Optional)
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {INTEREST_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#F4F1E6]'
                      : 'bg-[#FFFCF7] border-[#E3E7DB] text-[#17251D] hover:border-[#5E8066] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#F4F1E6] dark:hover:border-[#8FB89A]'
                  }`}
                >
                  {isSelected && (
                    <Check
                      className="w-3.5 h-3.5 text-[#0F2F22] dark:text-[#D4A94E]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{tag}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Honest local storage notice */}
        <p className="mt-8 text-xs text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
          Preferences are saved locally in your browser without an account. Selecting interests shapes your For You feed and in-app updates; browser push alerts are not sent.
        </p>

        {/* Bottom Actions */}
        <div className="mt-6 pt-5 border-t border-[#E3E7DB] dark:border-[#233F32] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[48px] px-5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={handleContinue}
            className="min-h-[48px] px-6 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors inline-flex items-center justify-center gap-2"
          >
            <span>
              Continue
              {selectedCategories.length + selectedTags.length > 0
                ? ` (${selectedCategories.length + selectedTags.length} selected)`
                : ''}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    </div>
  );
};
