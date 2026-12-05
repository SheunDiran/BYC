import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bookmark,
  Building2,
  Check,
  Clock,
  MapPin,
  Share2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Opportunity } from '../shared/types.ts';
import { getCategoryIcon } from '../lib/categoryIcons.ts';
import { formatDeadlineSummary, formatWatDate } from '../lib/dates.ts';
import { getOpportunityStatusInfo } from '../lib/opportunityIntelligence.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  compact?: boolean;
  layout?: 'grid' | 'row';
  priority?: boolean;
  fromUrl?: string;
  reasons?: string[];
  distanceKm?: number | null;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  isSaved,
  onToggleSave,
  compact = false,
  layout = 'grid',
  priority = false,
  fromUrl,
  reasons,
  distanceKm,
}) => {
  const [copied, setCopied] = useState(false);
  const linkState = fromUrl ? { from: fromUrl } : undefined;
  const statusInfo = getOpportunityStatusInfo(opportunity);
  const isClosed = statusInfo.isClosed;

  const CategoryIcon = getCategoryIcon(opportunity.category);

  const verificationLabel = opportunity.is_sample
    ? 'Sample Demo'
    : opportunity.verified_at
      ? `Verified ${formatWatDate(opportunity.verified_at)}`
      : 'Reviewed';

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/opportunities/${opportunity.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: opportunity.title,
          text: `${opportunity.title} — ${opportunity.organiser}`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or native share unsupported; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (layout === 'row') {
    return (
      <article
        className={`group flex items-stretch gap-3.5 p-3 sm:p-4 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F766E]/60 hover:shadow-sm ${
          isClosed ? 'opacity-80' : ''
        }`}
      >
        <Link
          to={`/opportunities/${opportunity.slug}`}
          state={linkState}
          className="w-24 sm:w-32 shrink-0 rounded-xl overflow-hidden self-stretch"
        >
          <ImageWithFallback
            src={opportunity.banner_url}
            alt={`${opportunity.title} — ${opportunity.organiser}`}
            category={opportunity.category}
            aspectClassName="w-full h-full min-h-[100px]"
            priority={priority}
          />
        </Link>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                <CategoryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{opportunity.category}</span>
                <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                <span className={`font-semibold ${statusInfo.toneClass}`}>
                  {statusInfo.lifecycle}
                </span>
                {opportunity.fee && (
                  <>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span className="text-[#52525B] dark:text-[#CBD5E1] truncate max-w-[200px]">
                      {opportunity.fee}
                    </span>
                  </>
                )}
              </div>

              <Link
                to={`/opportunities/${opportunity.slug}`}
                state={linkState}
                className="mt-0.5 block group/title"
              >
                <h3 className="font-display text-sm sm:text-base font-semibold leading-snug text-[#18181B] dark:text-[#F4F6FF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors line-clamp-1 sm:line-clamp-2">
                  {opportunity.title}
                </h3>
              </Link>
              <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] truncate">
                {opportunity.organiser} · {opportunity.institution}
              </p>
            </div>

            <div className="flex items-center gap-0.5 shrink-0 -mr-2 -mt-2">
              <button
                type="button"
                onClick={(e) => void handleShare(e)}
                aria-label={copied ? 'Link copied' : `Share ${opportunity.title}`}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                ) : (
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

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
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                  isSaved
                    ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                    : 'text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#F4F6FF]'
                }`}
              >
                <Bookmark
                  className="w-4 h-4"
                  fill={isSaved ? 'currentColor' : 'none'}
                  strokeWidth={1.8}
                />
              </motion.button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                <span className={isClosed ? 'text-[#DC2626] dark:text-[#FCA5A5] font-medium' : ''}>
                  {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                <span className="truncate">
                  {opportunity.mode} · {opportunity.location}
                  {typeof distanceKm === 'number' ? ` · ~${distanceKm} km away` : ''}
                </span>
              </span>
            </div>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              state={linkState}
              aria-label={`Open ${opportunity.title}`}
              className="min-h-[36px] px-3 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] inline-flex items-center gap-1 font-semibold transition-colors shrink-0"
            >
              <span>View</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-[#0F766E]/60 hover:shadow-md ${
        isClosed ? 'opacity-80' : ''
      }`}
    >
      <Link
        to={`/opportunities/${opportunity.slug}`}
        state={linkState}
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
        <div className="flex items-center justify-between gap-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <CategoryIcon
              className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]"
              aria-hidden="true"
            />
            <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] truncate">
              {opportunity.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusInfo.toneClass}`}>
              {statusInfo.lifecycle}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{verificationLabel}</span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mr-2 -my-2">
            <button
              type="button"
              onClick={(e) => void handleShare(e)}
              aria-label={copied ? 'Link copied' : `Share ${opportunity.title}`}
              className="min-h-[40px] min-w-[38px] flex items-center justify-center rounded-xl text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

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
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                isSaved
                  ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                  : 'text-[#52525B] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#F4F6FF]'
              }`}
            >
              <Bookmark
                className="w-5 h-5"
                fill={isSaved ? 'currentColor' : 'none'}
                strokeWidth={1.8}
              />
            </motion.button>
          </div>
        </div>

        <Link
          to={`/opportunities/${opportunity.slug}`}
          state={linkState}
          className="mt-2 block group/title"
        >
          <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#18181B] dark:text-[#F4F6FF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors line-clamp-2">
            {opportunity.title}
          </h3>
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#52525B] dark:text-[#B9BFE3] truncate">
          <Building2 className="w-3.5 h-3.5 shrink-0 opacity-75 text-[#0F766E]" aria-hidden="true" />
          <span className="truncate">
            {opportunity.organiser} · {opportunity.institution}
          </span>
        </p>

        {!compact && (
          <p className="mt-2 text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed line-clamp-2">
            {opportunity.summary}
          </p>
        )}

        {reasons && reasons.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {reasons.slice(0, 2).map((reason) => (
              <span
                key={reason}
                className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#99F6E4] dark:border-[#2E325C] bg-[#F0FDFA] dark:bg-[#132625] text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4]"
              >
                {reason}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-col gap-1.5 text-xs text-[#52525B] dark:text-[#B9BFE3]">
            {opportunity.fee && (
              <div className="flex items-center gap-1.5 min-w-0 font-medium text-[#18181B] dark:text-[#E2E8F0]">
                <Wallet className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                <span className="truncate">{opportunity.fee}</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 min-w-0">
              <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              <span className="truncate">{opportunity.eligibility}</span>
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              <span
                className={`truncate tabular-nums font-mono ${
                  isClosed ? 'text-[#DC2626] dark:text-[#FCA5A5] font-medium' : ''
                }`}
              >
                {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 min-w-0 pt-0.5">
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                <span className="truncate">
                  {opportunity.mode} · {opportunity.location}
                  {typeof distanceKm === 'number' ? ` · ~${distanceKm} km away` : ''}
                </span>
              </span>

              <Link
                to={`/opportunities/${opportunity.slug}`}
                state={linkState}
                className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline whitespace-nowrap shrink-0 py-1"
              >
                <span>{copied ? 'Link copied' : 'View'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
