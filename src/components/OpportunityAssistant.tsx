import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileCheck2,
  HelpCircle,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { runBeyondAIAssessment } from '../lib/api.ts';
import type {
  BeyondAIAssessment,
  BeyondAIChatMessage,
  EligibilityCategory,
} from '../shared/types.ts';

interface OpportunityAssistantProps {
  opportunityId: string;
  opportunityTitle: string;
}

const PREP_PROMPT_CHIPS = [
  'Explain eligibility rules and edge cases simply.',
  'How should I tailor my CV and portfolio for this?',
  'Outline a realistic preparation timeline before the deadline.',
  'What does a strong application statement or pitch look like?',
];

function getEligibilityBadgeStyle(status: EligibilityCategory): string {
  switch (status) {
    case 'Appears eligible':
      return 'border-[#256D4E]/40 bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]';
    case 'Appears not to meet one or more stated requirements':
      return 'border-[#B44842]/40 bg-[#B44842]/10 text-[#B44842] dark:text-[#E57D76]';
    default:
      return 'border-[#D8C39E]/60 bg-[#E9DDCB]/60 text-[#242A26] dark:bg-[#1D352B] dark:text-[#D8C39E]';
  }
}

export const OpportunityAssistant: React.FC<OpportunityAssistantProps> = ({
  opportunityId,
  opportunityTitle,
}) => {
  const { profile, saveProfile } = useAppStorage();

  const [question, setQuestion] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [assessment, setAssessment] = useState<BeyondAIAssessment | null>(null);
  const [messages, setMessages] = useState<BeyondAIChatMessage[]>([]);
  const [clarificationDrafts, setClarificationDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const populatedProfileCount = useMemo(() => {
    const checks = [
      profile.institution,
      profile.course,
      profile.academicLevel,
      profile.skills.length > 0 ? 'skills' : '',
      profile.workExperience,
      profile.volunteeringExperience,
      profile.leadershipExperience,
      profile.projectsCompleted,
      profile.certifications,
      profile.achievements,
      profile.careerInterests,
    ];
    return checks.filter((v) => Boolean(String(v).trim())).length;
  }, [profile]);

  const executeAssessment = async (opts: {
    mode: 'assess' | 'chat';
    promptText?: string;
    clarifications?: { question: string; answer: string }[];
  }) => {
    if (loading) return;
    const cleanPrompt = (opts.promptText || '').trim();
    if (opts.mode === 'chat' && cleanPrompt.length < 3) return;

    setLoading(true);
    setError(null);

    if (cleanPrompt) {
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          text: cleanPrompt,
          timestamp: new Date().toISOString(),
        },
      ]);
    }

    try {
      const res = await runBeyondAIAssessment({
        opportunityId,
        mode: opts.mode,
        question: cleanPrompt,
        studentProfile: profile,
        extraContext,
        clarificationAnswers: opts.clarifications || [],
      });

      setAssessment(res.assessment);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.assessment.answer || res.assessment.eligibilitySummary,
          assessment: res.assessment,
          timestamp: new Date().toISOString(),
        },
      ]);
      if (opts.mode === 'chat') {
        setQuestion('');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Beyond AI right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitClarifications = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessment) return;
    const answered = assessment.clarifyingQuestions
      .map((q) => ({ question: q, answer: (clarificationDrafts[q] || '').trim() }))
      .filter((item) => item.answer.length > 0);
    if (answered.length === 0) return;

    await executeAssessment({
      mode: 'assess',
      promptText: `Re-evaluate my eligibility using these clarifications: ${answered
        .map((a) => `${a.question} -> ${a.answer}`)
        .join('; ')}`,
      clarifications: answered,
    });
  };

  return (
    <section
      aria-labelledby="beyond-ai-heading"
      className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Beyond AI · Opportunity Intelligence</span>
          </div>
          <h2
            id="beyond-ai-heading"
            className="font-display text-lg sm:text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7] mt-1"
          >
            Check fit &amp; prepare for {opportunityTitle}
          </h2>
          <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-1 leading-relaxed">
            Compares stated listing criteria against any local student context you choose to share—honestly separating verified rules from missing profile info.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() =>
            void executeAssessment({
              mode: 'assess',
              promptText: 'Run eligibility assessment and preparation plan.',
            })
          }
          className="min-h-[44px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors shrink-0 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserCheck className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Check My Eligibility &amp; Prep</span>
        </button>
      </div>

      {/* Consent & Student Context Bar */}
      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
              <span>
                {profile.aiConsentGranted
                  ? `Using consented local profile (${populatedProfileCount} fields filled)`
                  : 'Profile sharing is off (explicit consent required)'}
              </span>
            </p>
            <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
              {populatedProfileCount === 0
                ? 'Add your course, level, skills, or projects in Profile—or type quick context below.'
                : 'You can toggle access anytime or review/edit every detail in Profile.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={profile.aiConsentGranted}
              onClick={() =>
                saveProfile({ aiConsentGranted: !profile.aiConsentGranted })
              }
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                profile.aiConsentGranted
                  ? 'border-[#256D4E] bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                  : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              {profile.aiConsentGranted ? 'AI Profile Access: ON' : 'Allow Profile Access'}
            </button>

            <Link
              to="/profile"
              className="min-h-[38px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] inline-flex items-center hover:underline"
            >
              Edit Profile
            </Link>
          </div>
        </div>

        <div>
          <label htmlFor="beyond-ai-extra-context" className="sr-only">
            Optional quick background context for this analysis
          </label>
          <input
            id="beyond-ai-extra-context"
            type="text"
            value={extraContext}
            onChange={(e) => setExtraContext(e.target.value)}
            placeholder="Optional quick context just for this check (e.g. 300L Computer Science, Figma & Python, volunteer lead)..."
            className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
          />
        </div>
      </div>

      {/* Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {PREP_PROMPT_CHIPS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void executeAssessment({ mode: 'chat', promptText: prompt })}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/70 dark:bg-[#0B1A15] text-xs font-medium text-[#242A26] dark:text-[#F4EFE7] hover:border-[#173D32] dark:hover:border-[#D8C39E] transition-colors text-left"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Ask Custom Question */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeAssessment({ mode: 'chat', promptText: question });
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="opp-ai-question" className="sr-only">
          Ask Beyond AI a question about this opportunity
        </label>
        <input
          id="opp-ai-question"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask Beyond AI: Does my volunteering count? How should I prepare?"
          className="flex-1 min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          aria-label="Send question to Beyond AI"
          className="min-h-[44px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] transition-colors disabled:opacity-50 shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 px-4 py-3 text-xs text-[#B44842] dark:text-[#E57D76]"
        >
          {error}
        </div>
      )}

      {/* Structured Beyond AI Assessment Cards */}
      {assessment && (
        <div className="space-y-4 pt-2 border-t border-[#DFD7C8] dark:border-[#214036]">
          {/* Verdict Banner */}
          <div
            className={`rounded-2xl border p-4 space-y-2 ${getEligibilityBadgeStyle(
              assessment.eligibilityStatus
            )}`}
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{assessment.eligibilityStatus}</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              {assessment.eligibilitySummary}
            </p>
          </div>

          {/* Direct Answer */}
          {assessment.answer && (
            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-4 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                Beyond AI Guidance
              </p>
              <p className="text-xs sm:text-sm text-[#242A26] dark:text-[#F4EFE7] whitespace-pre-line leading-relaxed">
                {assessment.answer}
              </p>
            </div>
          )}

          {/* 2-Column Fit Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#DCE6DA]/35 dark:bg-[#173128]/50 p-4 space-y-2">
              <p className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                <span>What you already have</span>
              </p>
              {assessment.whatYouHave.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[#242A26] dark:text-[#F4EFE7]">
                  {assessment.whatYouHave.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#256D4E] dark:text-[#7FD1A7] font-bold">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                  Enable profile access or answer the clarifying questions below so Beyond AI can highlight your strengths.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#E9DDCB]/35 dark:bg-[#173128]/35 p-4 space-y-2">
              <p className="text-xs font-semibold text-[#242A26] dark:text-[#D8C39E] flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" aria-hidden="true" />
                <span>What may be missing or unverified</span>
              </p>
              {assessment.whatMayBeMissing.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[#242A26] dark:text-[#F4EFE7]">
                  {assessment.whatMayBeMissing.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="font-bold">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                  No major requirement gaps flagged from the details shared so far.
                </p>
              )}
            </div>
          </div>

          {/* 2-Column Preparation & Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assessment.preparationChecklist.length > 0 && (
              <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                  <span>What to prepare</span>
                </p>
                <ul className="space-y-1.5 text-xs text-[#242A26] dark:text-[#F4EFE7]">
                  {assessment.preparationChecklist.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#173D32] dark:text-[#D8C39E] font-bold">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {assessment.nextSteps.length > 0 && (
              <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] flex items-center gap-1.5">
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>Your next steps</span>
                </p>
                <ol className="space-y-1.5 text-xs text-[#242A26] dark:text-[#F4EFE7] list-decimal list-inside">
                  {assessment.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {/* Interactive Clarifying Questions */}
          {assessment.clarifyingQuestions.length > 0 && (
            <form
              onSubmit={handleSubmitClarifications}
              className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-4 space-y-3"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>Refine your check — answer any of these quickly:</span>
              </div>
              <div className="space-y-2.5">
                {assessment.clarifyingQuestions.map((cq, idx) => (
                  <div key={cq} className="space-y-1">
                    <label
                      htmlFor={`cq-${idx}`}
                      className="block text-xs font-medium text-[#242A26] dark:text-[#F4EFE7]"
                    >
                      {cq}
                    </label>
                    <input
                      id={`cq-${idx}`}
                      type="text"
                      value={clarificationDrafts[cq] || ''}
                      onChange={(e) =>
                        setClarificationDrafts((prev) => ({ ...prev, [cq]: e.target.value }))
                      }
                      placeholder="Your quick answer..."
                      className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs text-[#242A26] dark:text-[#F4EFE7]"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[40px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Update Fit Check</span>
              </button>
            </form>
          )}

          {/* Grounding References + Disclaimer */}
          <div className="space-y-1.5 pt-2 border-t border-[#DFD7C8] dark:border-[#214036]">
            {assessment.sourceReferences.length > 0 && (
              <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
                <strong>Source listing points checked:</strong> {assessment.sourceReferences.join(' · ')}
              </p>
            )}
            <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
              {assessment.disclaimer}
            </p>
          </div>
        </div>
      )}

      {/* Recent Conversation History */}
      {messages.length > 2 && (
        <details className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/40 dark:bg-[#0B1A15]/60 p-3.5">
          <summary className="cursor-pointer text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
            Conversation history ({messages.length} turns)
          </summary>
          <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs ${
                  m.role === 'user'
                    ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                    : 'bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] border border-[#DFD7C8] dark:border-[#214036]'
                }`}
              >
                <span className="font-semibold uppercase text-[10px] opacity-75 block mb-0.5">
                  {m.role === 'user' ? 'You' : 'Beyond AI'}
                </span>
                <p className="whitespace-pre-line">{m.text}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
};
