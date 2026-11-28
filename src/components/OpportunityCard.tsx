import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Bookmark,
  Briefcase,
  Calendar,
  Clock,
  HeartHandshake,
  MapPin,
  Trophy,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Opportunity, OpportunityCategory } from '../shared/types.ts';
import { formatDeadlineSummary, formatWatDate } from '../lib/dates.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

export const CATEGORY_ICON_MAP: Record<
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

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  compact?: boolean;
  layout?: 'grid' | 'row';
  priority?: boolean;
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

  const CategoryIcon = CATEGORY_ICON_MAP[opportunity.category] || Calendar;

  const verificationLabel = opportunity.is_sample
    ? 'Sample Demo'
    : opportunity.verified_at
      ? `Source checked ${formatWatDate(opportunity.verified_at)}`
      : 'Community Post';

  const statusLabel =
    opportunity.status === 'cancelled'
      ? 'Cancelled'
      : opportunity.status === 'expired'
        ? 'Closed'
        : null;

  if (layout === 'row') {
    return (
      <article
        className={`group flex items-stretch gap-3.5 p-3 sm:p-3.5 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] transition-colors duration-200 hover:border-[#5E8066]/60 dark:hover:border-[#D4A94E]/60 ${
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
            aspectClassName="w-full h-full min-h-[88px]"
            priority={priority}
          />
        </Link>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#0F2F22] dark:text-[#D4A94E]">
                <CategoryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{opportunity.category}</span>
                {statusLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#B84C45] dark:text-[#E57D76]">
                      {statusLabel}
                    </span>
                  </>
                )}
              </div>

              <Link
                to={`/opportunities/${opportunity.slug}`}
                className="mt-0.5 block group/title"
              >
                <h3 className="font-display text-sm sm:text-base font-semibold leading-snug text-[#17251D] dark:text-[#F4F1E6] group-hover/title:text-[#0F2F22] dark:group-hover/title:text-[#D4A94E] transition-colors line-clamp-1 sm:line-clamp-2">
                  {opportunity.title}
                </h3>
              </Link>
              <p className="text-xs font-medium text-[#5E8066] dark:text-[#8FB89A] truncate">
                {opportunity.organiser}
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
              className={`min-h-[40px] min-w-[40px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                isSaved
                  ? 'text-[#0F2F22] dark:text-[#D4A94E]'
                  : 'text-[#66746A] dark:text-[#A5B8AC] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6]'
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
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#66746A] dark:text-[#A5B8AC] tabular-nums">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#5E8066] dark:text-[#8FB89A]" aria-hidden="true" />
              <span
                className={`truncate ${
                  isClosed ? 'text-[#B84C45] dark:text-[#E57D76] font-medium' : ''
                }`}
              >
                {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
              </span>
            </div>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              aria-label={`Open ${opportunity.title}`}
              className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] inline-flex items-center justify-center transition-colors shrink-0"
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
      className={`group flex flex-col rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] overflow-hidden transition-colors duration-200 hover:border-[#5E8066]/60 dark:hover:border-[#D4A94E]/60 ${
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
        {/* Clean unboxed metadata kicker (Zero-Pill Discipline) */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#66746A] dark:text-[#A5B8AC]">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <CategoryIcon className="w-3.5 h-3.5 shrink-0 text-[#0F2F22] dark:text-[#D4A94E]" aria-hidden="true" />
            <span className="font-medium text-[#0F2F22] dark:text-[#D4A94E]">
              {opportunity.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{verificationLabel}</span>
            {statusLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#B84C45] dark:text-[#E57D76]">
                  {statusLabel}
                </span>
              </>
            )}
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
            className={`min-h-[44px] min-w-[44px] -mr-2 -my-2 flex items-center justify-center rounded-xl transition-colors ${
              isSaved
                ? 'text-[#0F2F22] dark:text-[#D4A94E]'
                : 'text-[#66746A] dark:text-[#A5B8AC] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6]'
            }`}
          >
            <Bookmark
              className="w-5 h-5"
              fill={isSaved ? 'currentColor' : 'none'}
              strokeWidth={1.8}
            />
          </motion.button>
        </div>

        {/* Title & Organiser */}
        <Link
          to={`/opportunities/${opportunity.slug}`}
          className="mt-2 block group/title"
        >
          <h3 className="font-display text-lg font-semibold leading-snug text-[#17251D] dark:text-[#F4F1E6] group-hover/title:text-[#0F2F22] dark:group-hover/title:text-[#D4A94E] transition-colors line-clamp-2">
            {opportunity.title}
          </h3>
        </Link>
        <p className="mt-1 text-sm font-medium text-[#5E8066] dark:text-[#8FB89A] truncate">
          {opportunity.organiser}
        </p>

        {!compact && (
          <p className="mt-2 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed line-clamp-2">
            {opportunity.summary}
          </p>
        )}

        {/* Metadata details */}
        <div className="mt-4 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32] flex flex-col gap-1.5 text-xs text-[#66746A] dark:text-[#A5B8AC]">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="w-3.5 h-3.5 shrink-0 text-[#5E8066] dark:text-[#8FB89A]" aria-hidden="true" />
            <span
              className={`truncate tabular-nums ${
                isClosed ? 'text-[#B84C45] dark:text-[#E57D76] font-medium' : ''
              }`}
            >
              {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#5E8066] dark:text-[#8FB89A]" aria-hidden="true" />
              <span className="truncate">
                {opportunity.mode} · {opportunity.location}
              </span>
            </span>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              className="inline-flex items-center gap-1 font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline whitespace-nowrap shrink-0 py-1"
            >
              <span>Details</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
};
