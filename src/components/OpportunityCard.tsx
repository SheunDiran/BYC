import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bookmark,
  Building2,
  Clock,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Opportunity } from '../shared/types.ts';
import { getCategoryIcon } from '../lib/categoryIcons.ts';
import { daysUntil, formatDeadlineSummary, formatWatDate } from '../lib/dates.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  compact?: boolean;
  layout?: 'grid' | 'row';
  priority?: boolean;
}

function getSmartIndicator(opp: Opportunity): {
  label: string;
  toneClass: string;
} {
  if (opp.status === 'cancelled') {
    return {
      label: 'Cancelled',
      toneClass: 'text-[#B44842] dark:text-[#E57D76]',
    };
  }
  if (opp.status === 'expired') {
    return {
      label: 'Closed',
      toneClass: 'text-[#B44842] dark:text-[#E57D76]',
    };
  }
  const daysLeft = daysUntil(opp.deadline_at);
  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
    return {
      label: 'Closing soon',
      toneClass: 'text-[#B44842] dark:text-[#E57D76]',
    };
  }
  const pubMs = Date.parse(opp.published_at || opp.created_at);
  if (!Number.isNaN(pubMs) && Date.now() - pubMs <= 3 * 24 * 60 * 60 * 1000) {
    return {
      label: 'New opportunity',
      toneClass: 'text-[#256D4E] dark:text-[#7FD1A7]',
    };
  }
  return {
    label: 'Applications open',
    toneClass: 'text-[#256D4E] dark:text-[#7FD1A7]',
  };
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  isSaved,
  onToggleSave,
  compact = false,
  layout = 'grid',
  priority = false,
}) => {
  const isClosed =
    opportunity.status === 'expired' || opportunity.status === 'cancelled';

  const CategoryIcon = getCategoryIcon(opportunity.category);
  const indicator = getSmartIndicator(opportunity);

  const verificationLabel = opportunity.is_sample
    ? 'Sample Demo'
    : opportunity.verified_at
      ? `Verified ${formatWatDate(opportunity.verified_at)}`
      : 'Reviewed';

  if (layout === 'row') {
    return (
      <article
        className={`group flex items-stretch gap-3.5 p-3 sm:p-3.5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] transition-colors duration-200 hover:border-[#173D32]/50 dark:hover:border-[#D8C39E]/50 ${
          isClosed ? 'opacity-80' : ''
        }`}
      >
        <Link
          to={`/opportunities/${opportunity.slug}`}
          className="w-24 sm:w-28 shrink-0 rounded-xl overflow-hidden self-stretch"
        >
          <ImageWithFallback
            src={opportunity.banner_url}
            alt={`${opportunity.title} — ${opportunity.organiser}`}
            category={opportunity.category}
            aspectClassName="w-full h-full min-h-[92px]"
            priority={priority}
          />
        </Link>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[#173D32] dark:text-[#D8C39E]">
                <CategoryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{opportunity.category}</span>
                <span aria-hidden="true" className="text-[#747C75]">·</span>
                <span className={`font-semibold ${indicator.toneClass}`}>
                  {indicator.label}
                </span>
              </div>

              <Link
                to={`/opportunities/${opportunity.slug}`}
                className="mt-0.5 block group/title"
              >
                <h3 className="font-display text-sm sm:text-base font-semibold leading-snug text-[#242A26] dark:text-[#F4EFE7] group-hover/title:text-[#173D32] dark:group-hover/title:text-[#D8C39E] transition-colors line-clamp-1 sm:line-clamp-2">
                  {opportunity.title}
                </h3>
              </Link>
              <p className="text-xs font-medium text-[#747C75] dark:text-[#A6B5AC] truncate">
                {opportunity.organiser} · {opportunity.institution}
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={{ duration: 0.16 }}
              onClick={() => onToggleSave(opportunity.id)}
              aria-label={
                isSaved
                  ? `Remove ${opportunity.title} from saved`
                  : `Save ${opportunity.title}`
              }
              aria-pressed={isSaved}
              className={`min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                isSaved
                  ? 'text-[#173D32] dark:text-[#D8C39E]'
                  : 'text-[#747C75] dark:text-[#A6B5AC] hover:text-[#173D32] dark:hover:text-[#F4EFE7]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isSaved ? 'currentColor' : 'none'}
                strokeWidth={1.8}
              />
            </motion.button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#747C75] dark:text-[#A6B5AC] tabular-nums font-mono">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
              <span
                className={`truncate ${
                  isClosed ? 'text-[#B44842] dark:text-[#E57D76] font-medium' : ''
                }`}
              >
                {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
              </span>
            </div>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              aria-label={`Open ${opportunity.title}`}
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] hover:bg-[#102C25] dark:hover:bg-[#E9DDCB] inline-flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group flex flex-col rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] overflow-hidden transition-colors duration-200 hover:border-[#173D32]/50 dark:hover:border-[#D8C39E]/50 ${
        isClosed ? 'opacity-80' : ''
      }`}
    >
      <Link
        to={`/opportunities/${opportunity.slug}`}
        className="block focus-visible:outline-offset-[-2px]"
      >
        <ImageWithFallback
          src={opportunity.banner_url}
          alt={`${opportunity.title} — ${opportunity.organiser}`}
          category={opportunity.category}
          aspectClassName={compact ? 'aspect-[16/9]' : 'aspect-[16/10]'}
          priority={priority}
        />
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Zero-pill editorial kicker */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <CategoryIcon
              className="w-3.5 h-3.5 shrink-0 text-[#173D32] dark:text-[#D8C39E]"
              aria-hidden="true"
            />
            <span className="font-semibold text-[#173D32] dark:text-[#D8C39E] truncate">
              {opportunity.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${indicator.toneClass}`}>
              {indicator.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{verificationLabel}</span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.16 }}
            onClick={() => onToggleSave(opportunity.id)}
            aria-label={
              isSaved
                ? `Remove ${opportunity.title} from saved`
                : `Save ${opportunity.title}`
            }
            aria-pressed={isSaved}
            className={`min-h-[44px] min-w-[44px] -mr-2 -my-2 flex items-center justify-center rounded-xl transition-colors shrink-0 ${
              isSaved
                ? 'text-[#173D32] dark:text-[#D8C39E]'
                : 'text-[#747C75] dark:text-[#A6B5AC] hover:text-[#173D32] dark:hover:text-[#F4EFE7]'
            }`}
          >
            <Bookmark
              className="w-5 h-5"
              fill={isSaved ? 'currentColor' : 'none'}
              strokeWidth={1.8}
            />
          </motion.button>
        </div>

        {/* Title, Organiser, Institution */}
        <Link
          to={`/opportunities/${opportunity.slug}`}
          className="mt-2 block group/title"
        >
          <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#242A26] dark:text-[#F4EFE7] group-hover/title:text-[#173D32] dark:group-hover/title:text-[#D8C39E] transition-colors line-clamp-2">
            {opportunity.title}
          </h3>
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#173D32] dark:text-[#D8C39E]/90 truncate">
          <Building2 className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
          <span className="truncate">
            {opportunity.organiser} · {opportunity.institution}
          </span>
        </p>

        {!compact && (
          <p className="mt-2 text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed line-clamp-2">
            {opportunity.summary}
          </p>
        )}

        {/* Eligibility & Deadline Metadata */}
        <div className="mt-auto pt-4">
          <div className="pt-3 border-t border-[#DFD7C8] dark:border-[#214036] flex flex-col gap-1.5 text-xs text-[#747C75] dark:text-[#A6B5AC]">
            <div className="flex items-center gap-1.5 min-w-0">
              <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
              <span className="truncate">{opportunity.eligibility}</span>
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
              <span
                className={`truncate tabular-nums font-mono ${
                  isClosed ? 'text-[#B44842] dark:text-[#E57D76] font-medium' : ''
                }`}
              >
                {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 min-w-0 pt-0.5">
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
                <span className="truncate">
                  {opportunity.mode} · {opportunity.location}
                </span>
              </span>

              <Link
                to={`/opportunities/${opportunity.slug}`}
                className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline whitespace-nowrap shrink-0 py-1"
              >
                <span>View</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
