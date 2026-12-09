import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Calendar, Gift, MapPin, Sparkles } from 'lucide-react';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { formatDeadlineSummary, formatWatDate } from '../lib/dates.ts';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  targetYear: number;
  isChristmasDay: boolean;
}

function getNextChristmasCountdown(nowMs: number): CountdownParts {
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const isDec25 = now.getMonth() === 11 && now.getDate() === 25;
  if (isDec25) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      targetYear: year,
      isChristmasDay: true,
    };
  }
  let target = new Date(year, 11, 25, 0, 0, 0, 0);
  if (nowMs > target.getTime()) {
    target = new Date(year + 1, 11, 25, 0, 0, 0, 0);
  }
  const diffSec = Math.max(0, Math.floor((target.getTime() - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return {
    days,
    hours,
    minutes,
    seconds,
    targetYear: target.getFullYear(),
    isChristmasDay: false,
  };
}

export const DecemberShowcaseSection: React.FC = () => {
  const { config, santasPicks, decemberEvents } = useSeasonal();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!config.december_mode_enabled || !config.show_countdown) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.december_mode_enabled, config.show_countdown]);

  if (!config.december_mode_enabled) {
    return null;
  }

  const countdown = getNextChristmasCountdown(nowMs);

  return (
    <section
      aria-labelledby="december-btc-heading"
      className="bg-[#0E2F23] text-[#FBF6EE] border-y border-[#C9A24D]/35 py-12 sm:py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Top Banner: Intro + Live Christmas Countdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#C9A24D]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>December Party Era &middot; Festive Season Showcase</span>
            </div>
            <h2
              id="december-btc-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-[1.12] text-[#FBF6EE] text-balance"
            >
              {config.headline || 'December Party Era at Beyond the Classroom'}
            </h2>
            <p className="text-sm sm:text-base text-[#FBF6EE]/85 leading-relaxed max-w-2xl">
              {config.intro ||
                'Celebrate the season with verified festive student parties, campus DevFests, year-end hackathons, volunteering drives, and open scholarships — all in one celebratory space.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                to="/opportunities?category=Events"
                className="min-h-[42px] px-4 rounded-xl bg-[#C9A24D] text-[#0E2F23] hover:bg-[#DFBC6C] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Explore Festive Events &amp; Parties</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[42px] px-4 rounded-xl border border-[#FBF6EE]/25 hover:border-[#C9A24D] text-[#FBF6EE] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>All Verified Opportunities</span>
              </Link>
              <Link
                to="/calendar"
                className="min-h-[42px] px-4 rounded-xl border border-[#FBF6EE]/25 hover:border-[#C9A24D] text-[#FBF6EE] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 text-[#C9A24D]" aria-hidden="true" />
                <span>Calendar &amp; Deadlines</span>
              </Link>
            </div>
          </div>

          {config.show_countdown && (
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#C9A24D]/45 bg-[#092118] p-5 sm:p-6 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A24D]">
                    {countdown.isChristmasDay
                      ? 'Merry Christmas from BTC'
                      : `Christmas Countdown · Dec 25, ${countdown.targetYear}`}
                  </span>
                </div>

                {countdown.isChristmasDay ? (
                  <p className="font-display text-xl font-bold text-[#FBF6EE]">
                    Wishing every student peace, growth, and bright milestones ahead.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2.5 text-center">
                    {[
                      { label: 'Days', value: String(countdown.days).padStart(2, '0') },
                      { label: 'Hours', value: String(countdown.hours).padStart(2, '0') },
                      { label: 'Mins', value: String(countdown.minutes).padStart(2, '0') },
                      { label: 'Secs', value: String(countdown.seconds).padStart(2, '0') },
                    ].map((unit) => (
                      <div
                        key={unit.label}
                        className="rounded-xl border border-[#C9A24D]/30 bg-[#0E2F23] py-3 px-2"
                      >
                        <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#FBF6EE]">
                          {unit.value}
                        </p>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#C9A24D] mt-0.5">
                          {unit.label}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Santa's Picks — Curated Strictly From Real Verified Listings */}
        {config.show_santas_picks && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#FBF6EE]/15 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#991B1B] text-[#FBF6EE] inline-flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EE]">
                    Santa&apos;s Picks
                  </h3>
                  <p className="text-xs text-[#FBF6EE]/75">
                    Editor-selected verified opportunities open for student applications
                  </p>
                </div>
              </div>
              <Link
                to="/opportunities"
                className="text-xs font-semibold text-[#C9A24D] hover:underline inline-flex items-center gap-1"
              >
                <span>See all open opportunities</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {santasPicks.length === 0 ? (
              <div className="rounded-2xl border border-[#FBF6EE]/15 bg-[#092118] p-6 text-sm text-[#FBF6EE]/80">
                No Santa&apos;s Picks are currently pinned. Check the{' '}
                <Link to="/opportunities" className="text-[#C9A24D] underline font-semibold">
                  Verified Opportunity Explorer
                </Link>{' '}
                for all open programmes.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {santasPicks.map((opp) => (
                  <article
                    key={opp.id}
                    className="rounded-2xl border border-[#C9A24D]/35 bg-[#FBF6EE] text-[#0E2F23] p-5 flex flex-col justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <Link
                          to={`/opportunities?category=${encodeURIComponent(opp.category)}`}
                          className="text-[#991B1B] hover:underline uppercase tracking-wider"
                        >
                          {opp.category}
                        </Link>
                        <span className="font-mono text-[#0E2F23]/75">
                          {opp.mode}
                        </span>
                      </div>
                      <Link to={`/opportunities/${opp.slug}`} className="group block">
                        <h4 className="font-display text-base sm:text-lg font-bold leading-snug text-[#0E2F23] group-hover:text-[#991B1B] transition-colors">
                          {opp.title}
                        </h4>
                      </Link>
                      <p className="text-xs text-[#0E2F23]/80 line-clamp-2 leading-relaxed">
                        {opp.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#0E2F23]/12 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0E2F23] truncate">{opp.organiser}</p>
                        <p className="text-[11px] text-[#0E2F23]/70 truncate">
                          {formatDeadlineSummary(opp.deadline_at, opp.status)}
                        </p>
                      </div>
                      <Link
                        to={`/opportunities/${opp.slug}`}
                        className="min-h-[36px] px-3.5 rounded-lg bg-[#0E2F23] text-[#FBF6EE] hover:bg-[#991B1B] text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
                      >
                        <span>View</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* December Events — Filtered From Verified December-Dated Listings */}
        {config.show_december_events && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#FBF6EE]/15 pb-3">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#FBF6EE]">
                  December Events &amp; Deadlines
                </h3>
                <p className="text-xs text-[#FBF6EE]/75">
                  Verified programmes and events with December dates
                </p>
              </div>
              <Link
                to="/calendar"
                className="text-xs font-semibold text-[#C9A24D] hover:underline inline-flex items-center gap-1"
              >
                <span>Full calendar</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {decemberEvents.length === 0 ? (
              <div className="rounded-2xl border border-[#FBF6EE]/15 bg-[#092118] p-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[#FBF6EE]/85">
                <span>
                  No verified December-dated events are currently listed. Upcoming confirmed deadlines remain available inside the student calendar.
                </span>
                <Link
                  to="/calendar"
                  className="text-xs font-semibold text-[#C9A24D] hover:underline whitespace-nowrap"
                >
                  View Deadline Calendar →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {decemberEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/opportunities/${ev.slug}`}
                    className="rounded-2xl border border-[#FBF6EE]/15 bg-[#092118] hover:border-[#C9A24D]/60 p-4 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A24D]">
                        {ev.category} · {ev.mode}
                      </p>
                      <h4 className="font-display text-sm sm:text-base font-bold text-[#FBF6EE] leading-snug">
                        {ev.title}
                      </h4>
                      <p className="text-xs text-[#FBF6EE]/75 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#C9A24D]" aria-hidden="true" />
                        <span className="truncate">{ev.location || ev.organiser}</span>
                      </p>
                    </div>
                    <p className="text-[11px] font-mono text-[#FBF6EE]/80 pt-2 border-t border-[#FBF6EE]/10">
                      {ev.start_at
                        ? `Starts ${formatWatDate(ev.start_at)}`
                        : `Closes ${formatWatDate(ev.deadline_at)}`}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
