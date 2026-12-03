import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// In dev preview, clear any previously registered dev Service Worker so stale cached assets never cause a blank screen.
if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        void reg.unregister();
      }
    })
    .catch(() => {});

  if (typeof caches !== 'undefined') {
    caches
      .keys()
      .then((keys) => {
        for (const key of keys) {
          if (key.includes('workbox') || key.includes('btc-')) {
            void caches.delete(key);
          }
        }
      })
      .catch(() => {});
  }
} else if (import.meta.env.PROD) {
  registerSW({ immediate: true });
}

interface BoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unexpected display error',
    };
  }

  componentDidCatch(error: unknown) {
    console.error('Beyond the Classroom render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFBFD] text-[#18181B] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm space-y-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
              Beyond the Classroom
            </p>
            <h1 className="font-display text-xl font-bold">Something paused while loading</h1>
            <p className="text-sm text-[#52525B]">{this.state.errorMessage}</p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold hover:bg-[#0D5F59] transition-colors"
              >
                Reload page
              </button>
              <a
                href="/home"
                className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] text-[#18181B] text-sm font-semibold inline-flex items-center hover:border-[#18181B] transition-colors"
              >
                Go to Discover
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
