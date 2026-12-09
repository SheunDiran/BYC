import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall, type PWAInstallOutcome } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle' | 'header';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'subtle',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, platform, isEmbeddedPreview, install } =
    usePWAInstall();
  const [installing, setInstalling] = useState(false);
  const [guideOutcome, setGuideOutcome] = useState<PWAInstallOutcome | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled && guideOutcome !== 'accepted') {
    return null;
  }

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] hover:bg-[#0D5F59] transition-colors min-h-[44px] whitespace-nowrap shrink-0'
      : variant === 'header'
        ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F766E]/35 bg-[#ECFDF5] dark:bg-[#0F766E]/20 px-2.5 xl:px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:bg-[#D1FAE5] dark:hover:bg-[#0F766E]/30 transition-colors min-h-[38px] min-w-[38px] whitespace-nowrap shrink-0'
        : 'inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3.5 py-2 text-xs font-medium text-[#18181B] dark:text-[#F4F6FF] hover:bg-[#F8FAFC] dark:hover:bg-[#242848] transition-colors min-h-[44px] whitespace-nowrap shrink-0';

  const handleClick = async () => {
    setInstalling(true);
    try {
      // Automatically trigger native browser PWA download/install when available,
      // then follow up immediately with clear next-step instructions.
      const outcome = await install();
      setGuideOutcome(outcome);
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyAppLink = async () => {
    const appUrl = window.location.origin;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = appUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={installing}
        aria-label="Install Beyond the Classroom App"
        title={
          isInstallable
            ? 'Download & install Beyond the Classroom app'
            : 'Install Beyond the Classroom as an app'
        }
        className={`${buttonClass} ${className}`}
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
        <span className={variant === 'header' ? 'hidden xl:inline' : ''}>
          {installing ? 'Installing…' : 'Install App'}
        </span>
      </button>

      {guideOutcome !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#061812]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOutcome(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center justify-center shrink-0">
                  {guideOutcome === 'accepted' ? (
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold text-[#18181B] dark:text-[#FFFFFF]"
                  >
                    {guideOutcome === 'accepted'
                      ? 'Downloading Beyond the Classroom…'
                      : isIOS
                        ? 'Install on iPhone or iPad'
                        : platform === 'android'
                          ? 'Install on Android'
                          : 'Install Beyond the Classroom'}
                  </h3>
                  <p className="text-xs text-[#52525B] dark:text-[#94A3B8]">
                    {guideOutcome === 'accepted'
                      ? 'Your app download is underway'
                      : 'Quick 2-step setup on your device'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOutcome(null)}
                aria-label="Close installation guide"
                className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#52525B] dark:text-[#B9BFE3] hover:text-[#18181B] dark:hover:text-[#FFFFFF]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {guideOutcome === 'accepted' ? (
              <div className="space-y-3 text-sm text-[#3F3F46] dark:text-[#E2E8F0] leading-relaxed">
                <p>
                  Your browser is downloading Beyond the Classroom onto your device so it launches
                  full-screen with offline access.
                </p>
                <ol className="space-y-2 list-decimal list-inside rounded-xl bg-[#F8FAFC] dark:bg-[#111424] border border-[#E2E8F0] dark:border-[#24294A] p-3.5 text-xs sm:text-sm">
                  <li>
                    Wait a few seconds for the install notification to complete in your browser.
                  </li>
                  <li>
                    Look for the <strong>BTC</strong> icon on your Home Screen or App Launcher and
                    open it anytime—even offline.
                  </li>
                </ol>
              </div>
            ) : isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#3F3F46] dark:text-[#E2E8F0] leading-relaxed list-decimal list-inside">
                {isEmbeddedPreview && (
                  <li>
                    Open this app directly in <strong>Safari</strong> (outside this preview frame).
                  </li>
                )}
                <li>
                  Tap the <strong>Share</strong> icon in your Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>, then tap{' '}
                  <strong>&ldquo;Add&rdquo;</strong>.
                </li>
              </ol>
            ) : platform === 'android' ? (
              <ol className="space-y-2.5 text-sm text-[#3F3F46] dark:text-[#E2E8F0] leading-relaxed list-decimal list-inside">
                {isEmbeddedPreview && (
                  <li>
                    Open the app directly in <strong>Chrome</strong> (browsers pause automatic PWA
                    downloads inside embedded preview frames).
                  </li>
                )}
                <li>
                  Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner of Chrome.
                </li>
                <li>
                  Tap <strong>&ldquo;Add to Home screen&rdquo;</strong> or{' '}
                  <strong>&ldquo;Install app&rdquo;</strong> and confirm <strong>Install</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#3F3F46] dark:text-[#E2E8F0] leading-relaxed list-decimal list-inside">
                {isEmbeddedPreview && (
                  <li>
                    Open the app directly in its own browser tab (Chrome/Edge block automatic PWA
                    downloads inside embedded preview windows).
                  </li>
                )}
                <li>
                  Click the <strong>Install icon</strong> on the right side of your address bar (or
                  open browser menu <strong>⋮ → Cast, save, and share → Install app</strong>).
                </li>
                <li>
                  Click <strong>&ldquo;Install&rdquo;</strong> to launch Beyond the Classroom as a
                  standalone desktop app.
                </li>
              </ol>
            )}

            {guideOutcome !== 'accepted' && isEmbeddedPreview && (
              <div className="rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#0F766E]/15 p-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[#0F766E] dark:text-[#5EEAD4] font-medium truncate">
                  {typeof window !== 'undefined' ? window.location.origin : ''}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyAppLink()}
                  className="min-h-[36px] px-3 rounded-lg bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:bg-[#0D5F59] transition-colors"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOutcome(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
