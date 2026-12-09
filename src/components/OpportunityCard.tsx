import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  Check,
  MapPin,
  Share2,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  getCategoryPillarBySubcategory,
  isEventOrExperienceOpportunity,
  type Opportunity,
} from '../shared/types.ts';
import { formatDeadlineSummary, formatWatDate } from '../lib/dates.ts';
import { getOpportunityStatusInfo } from '../lib/opportunityIntelligence.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  compact?: boolean;
  layout?: 'grid' | 'row' | 'spotlight';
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
  const isEvent = isEventOrExperienceOpportunity(opportunity);
  const pillar = getCategoryPillarBySubcategory(opportunity.category);

  const verificationLabel = opportunity.verified_at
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

  const deadlineText = formatDeadlineSummary(opportunity.deadline_at, opportunity.status);
  const eventScheduleText = opportunity.start_at
    ? `Starts ${formatWatDate(opportunity.start_at)}`
    : deadlineText;
  const venueLabel =
    opportunity.opportunity_location?.venue ||
    (opportunity.opportunity_location?.city
      ? `${opportunity.opportunity_location.city}${
          opportunity.opportunity_location.country
            ? `, ${opportunity.opportunity_location.country}`
            : ''
        }`
      : opportunity.location);
  const fundingOrEligibility = opportunity.fee || opportunity.eligibility;
  const locationLine =
    typeof distanceKm === 'number'
      ? `${opportunity.mode} · ${venueLabel} (~${distanceKm} km)`
      : `${opportunity.mode} · ${venueLabel}`;

  const clickableTags = Array.from(
    new Set([
      ...(opportunity.interest_tags || []),
      ...(opportunity.interest_keywords || []).slice(0, 2),
    ])
  ).slice(0, 3);

  if (layout === 'spotlight') {
    return (
      <article className="group rounded-3xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FBF9F5] dark:bg-[#171A30] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch transition-colors hover:border-[#0F766E]/60">
        <Link
          to={`/opportunities/${opportunity.slug}`}
          state={linkState}
          className="lg:col-span-5 block relative min-h-[230px] lg:min-h-[320px] overflow-hidden"
        >
          <ImageWithFallback
            src={opportunity.banner_url}
            alt={`${opportunity.title} — ${opportunity.organiser}`}
            category={opportunity.category}
            organiser={opportunity.organiser}
            sourceUrl={opportunity.official_website || opportunity.source_url}
            aspectClassName="w-full h-full"
            priority={priority}
          />
        </Link>

        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#57534E] dark:text-[#B9BFE3]">
                <Link
                  to={`/opportunities/category/${pillar.slug}`}
                  className="font-semibold text-[#18181B] dark:text-[#E2E8F0] hover:underline"
                >
                  {pillar.shortTitle}
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to={`/opportunities?category=${encodeURIComponent(opportunity.category)}`}
                  className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  {opportunity.category}
                </Link>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${statusInfo.toneClass}`}>
                  {statusInfo.lifecycle}
                </span>
                <span aria-hidden="true">·</span>
                <span>{verificationLabel}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0 -mr-2 -mt-1">
                <button
                  type="button"
                  onClick={(e) => void handleShare(e)}
                  aria-label={copied ? 'Link copied' : `Share ${opportunity.title}`}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-[#0F766E]" /> : <Share2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSave(opportunity.id)}
                  aria-label={isSaved ? `Remove ${opportunity.title} from saved` : `Save ${opportunity.title}`}
                  aria-pressed={isSaved}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                    isSaved
                      ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                      : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E]'
                  }`}
                >
                  <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            <Link to={`/opportunities/${opportunity.slug}`} state={linkState} className="block group/title">
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-[1.15] text-[#1C1917] dark:text-[#FFFFFF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors text-balance">
                {opportunity.title}
              </h3>
            </Link>

            <p className="text-sm font-medium text-[#44403C] dark:text-[#CBD5E1]">
              {opportunity.organiser} · {opportunity.institution}
            </p>

            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#B9BFE3] leading-relaxed line-clamp-3 max-w-2xl">
              {opportunity.summary}
            </p>
          </div>

          <div className="pt-5 border-t border-[#E5E0D5] dark:border-[#24294A] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>
                <dt className="text-[#78716C] dark:text-[#94A3B8]">
                  {isEvent ? 'Event Schedule' : 'Application Timeline'}
                </dt>
                <dd
                  className={`font-mono tabular-nums font-semibold mt-0.5 ${
                    isClosed ? 'text-[#DC2626] dark:text-[#FCA5A5]' : 'text-[#1C1917] dark:text-[#FFFFFF]'
                  }`}
                >
                  {isEvent ? eventScheduleText : deadlineText}
                </dd>
              </div>
              <div>
                <dt className="text-[#78716C] dark:text-[#94A3B8]">
                  {isEvent ? 'Venue & Entry' : 'Format & Terms'}
                </dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#E2E8F0] mt-0.5 truncate max-w-[260px]">
                  {locationLine}
                  {opportunity.fee ? ` · ${opportunity.fee}` : ''}
                </dd>
              </div>
            </dl>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              state={linkState}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isEvent ? 'View event details' : 'Explore details'}</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (layout === 'row') {
    return (
      <article
        className={`group py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
          isClosed ? 'opacity-75' : ''
        }`}
      >
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E] dark:text-[#94A3B8]">
            <Link
              to={`/opportunities?category=${encodeURIComponent(opportunity.category)}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
            >
              {opportunity.category}
            </Link>
            <span aria-hidden="true">·</span>
            <span>{locationLine}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusInfo.toneClass}`}>
              {statusInfo.lifecycle}
            </span>
          </div>

          <Link
            to={`/opportunities/${opportunity.slug}`}
            state={linkState}
            className="block group/title"
          >
            <h3 className="font-display text-base sm:text-lg font-bold tracking-tight leading-snug text-[#1C1917] dark:text-[#FFFFFF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors">
              {opportunity.title}
            </h3>
          </Link>

          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B9BFE3] truncate">
            {opportunity.organiser}
            {opportunity.fee ? ` · ${opportunity.fee}` : ` · ${opportunity.institution}`}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-left sm:text-right">
            <p
              className={`font-mono tabular-nums text-xs font-semibold ${
                isClosed ? 'text-[#DC2626] dark:text-[#FCA5A5]' : 'text-[#1C1917] dark:text-[#E2E8F0]'
              }`}
            >
              {isEvent ? eventScheduleText : deadlineText}
            </p>
            <p className="text-[11px] text-[#78716C] dark:text-[#94A3B8]">
              {verificationLabel}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleSave(opportunity.id)}
              aria-label={isSaved ? `Remove ${opportunity.title} from saved` : `Save ${opportunity.title}`}
              aria-pressed={isSaved}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                isSaved
                  ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                  : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              state={linkState}
              aria-label={`View ${opportunity.title}`}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] hover:border-[#0F766E] text-xs font-semibold text-[#1C1917] dark:text-[#FFFFFF] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <span>{copied ? 'Copied' : 'Explore'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${
        isEvent
          ? 'border-[#D9D1C3] dark:border-[#2F355D] bg-[#FBF9F5] dark:bg-[#16192E] hover:border-[#3948D8]/70'
          : 'border-[#E5E0D5] dark:border-[#272C4D] bg-[#FFFFFF] dark:bg-[#171A30] hover:border-[#0F766E]/65'
      } ${isClosed ? 'opacity-80' : ''}`}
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
          organiser={opportunity.organiser}
          sourceUrl={opportunity.official_website || opportunity.source_url}
          aspectClassName="aspect-[16/9]"
          priority={priority}
        />
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {/* Clean unboxed metadata + bookmark/share actions */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <Link
              to={`/opportunities?category=${encodeURIComponent(opportunity.category)}`}
              onClick={(e) => e.stopPropagation()}
              className={`font-semibold truncate hover:underline ${
                isEvent
                  ? 'text-[#3948D8] dark:text-[#A5B4FC]'
                  : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              {opportunity.category}
            </Link>
            <span aria-hidden="true">·</span>
            <span>{opportunity.mode}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusInfo.toneClass}`}>
              {statusInfo.lifecycle}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mr-2 -my-2">
            <button
              type="button"
              onClick={(e) => void handleShare(e)}
              aria-label={copied ? 'Link copied' : `Share ${opportunity.title}`}
              className="min-h-[40px] min-w-[38px] flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#94A3B8] hover:text-[#0F766E] dark:hover:text-[#5EEAD4] transition-colors"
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
                  : 'text-[#57534E] dark:text-[#94A3B8] hover:text-[#0F766E] dark:hover:text-[#FFFFFF]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isSaved ? 'currentColor' : 'none'}
                strokeWidth={1.9}
              />
            </motion.button>
          </div>
        </div>

        <Link
          to={`/opportunities/${opportunity.slug}`}
          state={linkState}
          className="mt-2.5 block group/title"
        >
          <h3 className="font-display text-lg sm:text-[1.18rem] font-bold leading-snug tracking-tight text-[#1C1917] dark:text-[#FFFFFF] group-hover/title:text-[#0F766E] dark:group-hover/title:text-[#5EEAD4] transition-colors line-clamp-2">
            {opportunity.title}
          </h3>
        </Link>

        {isEvent ? (
          <div className="mt-2 space-y-1 text-xs text-[#44403C] dark:text-[#CBD5E1]">
            <p className="flex items-center gap-1.5 font-medium truncate">
              <Calendar className="w-3.5 h-3.5 text-[#3948D8] dark:text-[#A5B4FC] shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums truncate">{eventScheduleText}</span>
            </p>
            <p className="flex items-center gap-1.5 text-[#57534E] dark:text-[#94A3B8] truncate">
              <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
              <span className="truncate">{venueLabel}</span>
            </p>
          </div>
        ) : (
          <p className="mt-1 text-xs sm:text-sm font-medium text-[#57534E] dark:text-[#B9BFE3] truncate">
            {opportunity.organiser} · {venueLabel}
          </p>
        )}

        {!compact && (
          <p className="mt-3 text-sm text-[#57534E] dark:text-[#CBD5E1] leading-relaxed line-clamp-2">
            {opportunity.summary}
          </p>
        )}

        {reasons && reasons.length > 0 && (
          <p className="mt-2.5 text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4] truncate">
            {reasons.slice(0, 2).join(' · ')}
          </p>
        )}

        {!compact && clickableTags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#78716C] dark:text-[#94A3B8]">
            {clickableTags.map((tagLabel) => (
              <Link
                key={tagLabel}
                to={`/opportunities?tag=${encodeURIComponent(tagLabel)}`}
                onClick={(e) => e.stopPropagation()}
                className="hover:text-[#0F766E] dark:hover:text-[#5EEAD4] hover:underline transition-colors"
              >
                #{tagLabel.replace(/\s+/g, ' ')}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="pt-3.5 border-t border-[#E5E0D5] dark:border-[#24294A] flex items-end justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p
                className={`font-mono tabular-nums text-xs font-semibold truncate ${
                  isClosed ? 'text-[#DC2626] dark:text-[#FCA5A5]' : 'text-[#1C1917] dark:text-[#FFFFFF]'
                }`}
              >
                {isEvent ? opportunity.organiser : deadlineText}
              </p>
              <p className="text-xs text-[#78716C] dark:text-[#94A3B8] truncate">
                {fundingOrEligibility}
              </p>
            </div>

            <Link
              to={`/opportunities/${opportunity.slug}`}
              state={linkState}
              className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap shrink-0 py-1 ${
                isEvent
                  ? 'text-[#3948D8] dark:text-[#A5B4FC]'
                  : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              <span>{copied ? 'Copied' : isEvent ? 'RSVP / Info' : 'Explore'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
};
