import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, Globe, Radar, ShieldCheck } from 'lucide-react';
import { fetchDiscoveryTransparency, type DiscoveryTransparencyData } from '../lib/api.ts';

export const DiscoveryTransparencyPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [data, setData] = useState<DiscoveryTransparencyData | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDiscoveryTransparency()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const feedsCount = data?.activeFeedsCount ?? 7;
  const categoriesCount = data?.activeCategoriesCount ?? 12;

  return (
    <div
      className={`rounded-2xl border border-[#D6CEBE] dark:border-[#24294A] bg-[#FFFFFF] dark:bg-[#171A30] ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'
      } space-y-4`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#0F766E] dark:text-[#5EEAD4]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>How BTC Sources &amp; Verifies Opportunities</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
            Every listing passes {feedsCount} live public feeds, web scouting &amp; a 5-point safety audit
          </h3>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B9BFE3] max-w-2xl leading-relaxed">
            Spanning {categoriesCount}+ student domains—from scholarships and open-source internships to music showcases, sports pathways, study abroad, and campus events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="min-h-[44px] px-4 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424] text-xs font-semibold text-[#1C1917] dark:text-[#FFFFFF] inline-flex items-center justify-center gap-2 hover:border-[#0F766E] transition-colors whitespace-nowrap shrink-0"
        >
          <Radar className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
          <span>{expanded ? 'Hide sourcing pipeline' : 'Inspect sources & 5-check guard'}</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {expanded && (
        <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#24294A] grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Active Automated Feeds + AI Search Scout
            </p>
            <ul className="space-y-2">
              {(data?.feedSources || []).map((feed) => (
                <li
                  key={feed.name}
                  className="flex items-center justify-between gap-3 text-xs text-[#1C1917] dark:text-[#E2E8F0] py-1.5 border-b border-[#E5E0D5]/60 dark:border-[#24294A]/70"
                >
                  <span className="inline-flex items-center gap-2 font-medium min-w-0 truncate">
                    <Globe className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
                    <span className="truncate">{feed.name}</span>
                  </span>
                  <span className="font-mono text-[11px] uppercase text-[#57534E] dark:text-[#94A3B8] shrink-0">
                    {feed.access_method}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 text-xs text-[#1C1917] dark:text-[#E2E8F0] py-1.5">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Radar className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
                  <span>Gemini Live Google Search Opportunity Scout</span>
                </span>
                <span className="font-mono text-[11px] text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
                  {data?.aiScoutEnabled ? 'ACTIVE' : 'STANDBY'}
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Mandatory 5-Check Verification Pipeline
            </p>
            <ul className="space-y-2">
              {(data?.verificationPipeline || []).map((chk) => (
                <li key={chk.step} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#1C1917] dark:text-[#FFFFFF]">{chk.step}</p>
                    <p className="text-[#57534E] dark:text-[#B9BFE3]">{chk.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                to="/contribute"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
              >
                <span>Submit an event, creative call, or campus opportunity for review</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
