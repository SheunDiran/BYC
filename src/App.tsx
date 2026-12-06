import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary.tsx';
import { SeasonalProvider } from './context/SeasonalContext.tsx';
import { AuthSessionProvider } from './hooks/useAuthContext.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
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
import { SplashPage } from './pages/SplashPage.tsx';

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <AuthSessionProvider>
        <SeasonalProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<SplashPage />} />
              <Route path="/welcome" element={<Navigate to="/" replace />} />
              <Route path="/interests" element={<InterestsPage />} />
              <Route path="/onboarding" element={<InterestsPage />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/opportunities" element={<ExplorerPage />} />
              <Route path="/opportunities/:slug" element={<DetailPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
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
              <Route path="/settings" element={<ProfilePage />} />
              <Route path="/contribute" element={<ContributePage />} />
              <Route path="/post" element={<ContributePage />} />
              <Route path="/submit" element={<ContributePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/legal" element={<LegalPage />} />
              <Route path="/future" element={<FuturePage />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </BrowserRouter>
        </SeasonalProvider>
      </AuthSessionProvider>
    </FirebaseErrorBoundary>
  );
}
