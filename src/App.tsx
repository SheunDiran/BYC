import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary.tsx';
import { WaitlistModal } from './components/WaitlistModal.tsx';
import { SeasonalProvider } from './context/SeasonalContext.tsx';
import { WaitlistProvider } from './context/WaitlistContext.tsx';
import { AuthSessionProvider } from './hooks/useAuthContext.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CalendarPage } from './pages/CalendarPage.tsx';
import { ContributePage } from './pages/ContributePage.tsx';
import { DetailPage } from './pages/DetailPage.tsx';
import { ExplorerPage } from './pages/ExplorerPage.tsx';
import { FuturePage } from './pages/FuturePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { InterestsPage } from './pages/InterestsPage.tsx';
import { KnowledgeArticlePage } from './pages/KnowledgeArticlePage.tsx';
import { KnowledgeHubPage } from './pages/KnowledgeHubPage.tsx';
import { LegalPage } from './pages/LegalPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { ResourcesPage } from './pages/ResourcesPage.tsx';
import { SavedPage } from './pages/SavedPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SplashPage } from './pages/SplashPage.tsx';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <AuthSessionProvider>
        <SeasonalProvider>
          <WaitlistProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<SplashPage />} />
                <Route path="/welcome" element={<Navigate to="/" replace />} />
                <Route path="/interests" element={<InterestsPage />} />
                <Route path="/onboarding" element={<InterestsPage />} />
                <Route path="/home" element={<HomePage />} />
                <Route path="/opportunities" element={<ExplorerPage />} />
                <Route path="/opportunities/category/:pillarSlug" element={<ExplorerPage />} />
                <Route path="/categories/:pillarSlug" element={<ExplorerPage />} />
                <Route path="/opportunities/:slug" element={<DetailPage />} />
                <Route path="/assistant" element={<Navigate to="/opportunities" replace />} />
                <Route path="/saved" element={<SavedPage />} />
                <Route path="/tracker" element={<SavedPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/career" element={<Navigate to="/opportunities" replace />} />
                <Route path="/career-experience" element={<Navigate to="/opportunities" replace />} />
                <Route path="/cv-readiness" element={<Navigate to="/opportunities" replace />} />
                <Route path="/knowledge" element={<KnowledgeHubPage />} />
                <Route path="/knowledge/:slug" element={<KnowledgeArticlePage />} />
                <Route path="/resources" element={<ResourcesPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/contribute" element={<ContributePage />} />
                <Route path="/post" element={<ContributePage />} />
                <Route path="/submit" element={<ContributePage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/legal" element={<LegalPage />} />
                <Route path="/future" element={<FuturePage />} />
                <Route path="*" element={<Navigate to="/home" replace />} />
              </Routes>
              <WaitlistModal />
            </BrowserRouter>
          </WaitlistProvider>
        </SeasonalProvider>
      </AuthSessionProvider>
    </FirebaseErrorBoundary>
  );
}
