import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  return (
    <section
      aria-labelledby="pwa-card-heading"
      className={`rounded-3xl border border-[#CCFBF1] dark:border-[#1E3A38] bg-[#F0FDFA] dark:bg-[#132625] text-[#18181B] dark:text-[#FFFFFF] p-6 sm:p-8 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            <span>Installable Companion</span>
          </div>
          <h2 id="pwa-card-heading" className="font-display text-xl sm:text-2xl font-semibold">
            Take Beyond with you.
          </h2>
          <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
            Install Beyond the Classroom for fast access to opportunities, deadlines, and offline reading between classes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => {
                void install();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Install App</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowManualSteps((v) => !v)}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{isIOS ? 'Add to Home Screen' : 'How to Install'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install prompt"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#CBD5E1] dark:border-[#2E325C] text-[#52525B] dark:text-[#CBD5E1] hover:bg-[#FFFFFF] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showManualSteps && (
        <div className="mt-4 pt-4 border-t border-[#99F6E4] dark:border-[#1E3A38] text-xs text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
          {isIOS ? (
            <p>
              In Safari, tap the <strong>Share</strong> button, scroll down, and tap{' '}
              <strong>Add to Home Screen</strong>.
            </p>
          ) : (
            <p>
              In Chrome or Edge, open the browser menu and select{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
