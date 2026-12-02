import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchCategories } from '../lib/api.ts';
import { getCategoryIcon } from '../lib/categoryIcons.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  INTEREST_TAGS,
  type CategoryEntry,
  type InterestTag,
  type OpportunityCategory,
} from '../shared/types.ts';

export const InterestsPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, savePreferences, savedIds } = useAppStorage();

  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [selectedCategories, setSelectedCategories] = useState<OpportunityCategory[]>(
    preferences.categories
  );
  const [selectedTags, setSelectedTags] = useState<InterestTag[]>(preferences.tags);

  useEffect(() => {
    let active = true;
    fetchCategories().then((cats) => {
      if (active && cats.length > 0) setCategories(cats);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleCategory = (name: string) => {
    setSelectedCategories((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const toggleTag = (tag: InterestTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSave = () => {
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
    <AppShell pageTitle="Your Interests" savedCount={savedIds.length}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Personalise your feed · No sign-up needed</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#242A26] dark:text-[#F4EFE7] leading-tight">
            What&apos;s taking you beyond the classroom?
          </h1>
          <p className="text-sm sm:text-base text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            Pick one or more categories and topic areas. Your selections shape recommendations on Home and Updates—and you can change them anytime in Profile.
          </p>
        </div>

        {/* Step 1: Expandable Opportunity Categories */}
        <section className="mt-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              Opportunity types ({selectedCategories.length} selected)
            </h2>
            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC] hover:text-[#173D32] dark:hover:text-[#F4EFE7] min-h-[36px] px-2"
              >
                Clear types
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              const active = selectedCategories.includes(cat.name);
              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => toggleCategory(cat.name)}
                  aria-pressed={active}
                  className={`flex items-start gap-3.5 p-4 rounded-2xl border text-left transition-colors min-h-[82px] ${
                    active
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#173128] dark:text-[#F4EFE7]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] hover:border-[#173D32]/50 dark:hover:border-[#D8C39E]/50'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      active
                        ? 'bg-[#F7EFE6]/15 text-[#D8C39E]'
                        : 'bg-[#DCE6DA]/70 dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold truncate">
                        {cat.name}
                      </span>
                      {active && (
                        <Check
                          className="w-4 h-4 shrink-0 text-[#D8C39E]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p
                      className={`mt-1 text-xs leading-relaxed line-clamp-2 ${
                        active
                          ? 'text-[#DCE6DA]/90'
                          : 'text-[#747C75] dark:text-[#A6B5AC]'
                      }`}
                    >
                      {cat.description}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Topic Areas */}
        <section className="mt-9 space-y-3">
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
            Topic areas (optional)
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {INTEREST_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                    active
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] hover:border-[#173D32]/50'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{tag}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Actions */}
        <div className="mt-10 pt-6 border-t border-[#DFD7C8] dark:border-[#214036] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-sm font-medium text-[#747C75] dark:text-[#A6B5AC] hover:text-[#242A26] dark:hover:text-[#F4EFE7] transition-colors"
          >
            Skip for now
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[46px] px-6 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Save &amp; Continue to Home</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </AppShell>
  );
};
