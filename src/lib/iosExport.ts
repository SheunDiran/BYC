// Apple iPhone / iPad Safari & Home Screen Standalone PWA helpers
// Prevents synchronous blob revocation bugs, silent Audio unlocks across async awaits,
// and broken <a download> flows on iOS WebKit.

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS reports MacIntel with multi-touch points
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true
  );
}

function triggerAnchorDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportCalendarIcsFile(
  filename: string,
  icsContent: string
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const safeName = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });

  // On iPhone / iPad, iOS Share Sheet lets users tap "Add to Calendar" or "Save to Files"
  // even inside a Home Screen Standalone PWA where <a download> is ignored.
  if (isAppleTouchDevice() && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], safeName, { type: 'text/calendar' });
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
      };
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await navigator.share({
          files: [file],
          title: safeName.replace(/\.ics$/i, ''),
        });
        return true;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return false;
      }
    }

    // Apple data:text/calendar fallback opens native Calendar import prompt in Safari
    try {
      window.location.assign(
        `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`
      );
      return true;
    } catch {
      // Fall through to delayed blob download below
    }
  }

  const url = URL.createObjectURL(blob);
  triggerAnchorDownload(url, safeName);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return true;
}

export async function exportPdfBlob(
  filename: string,
  blob: Blob,
  title?: string
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  if (isAppleTouchDevice() && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], safeName, { type: 'application/pdf' });
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
      };
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await navigator.share({
          files: [file],
          title: title || safeName.replace(/\.pdf$/i, ''),
        });
        return true;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return false;
      }
    }
  }

  const url = URL.createObjectURL(blob);
  if (isStandalonePWA() && isAppleTouchDevice()) {
    // Inside iOS Home Screen WebApp, anchor download has no download manager; navigate so Reader opens cleanly
    window.location.assign(url);
  } else {
    triggerAnchorDownload(url, safeName);
  }

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return true;
}

export function primeHtmlAudioElement(el: HTMLAudioElement | null): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  const audio = el || new Audio();
  try {
    audio.setAttribute('playsinline', '');
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    if (!audio.src || audio.src === window.location.href) {
      audio.src = SILENT_WAV_DATA_URI;
      audio.volume = 0;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
  } catch {
    // Ignore autoplay restriction errors; element reference stays reusable
  }
  return audio;
}
