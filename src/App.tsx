import React, { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAppStorage } from './hooks/useAppStorage.ts';
import { fetchOpportunities } from './lib/api.ts';
import { deriveInAppUpdates } from './lib/updates.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { DetailPage } from './pages/DetailPage.tsx';
import { ExplorerPage } from './pages/ExplorerPage.tsx';
import { FuturePage } from './pages/FuturePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { InterestsPage } from './pages/InterestsPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { SavedPage } from './pages/SavedPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SplashPage } from './pages/SplashPage.tsx';
import { SubmitPage } from './pages/SubmitPage.tsx';
import { WelcomePage } from './pages/WelcomePage.tsx';
import type { Opportunity } from './shared/types.ts';

function AppRoutes() {
  const { preferences, savedIds, readUpdateIds } = useAppStorage();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  useEffect(() => {
    const load = () => {
      void fetchOpportunities({ includeClosed: true })
        .then(setOpportunities)
        .catch(() => {
          // Pages handle their own loading/error states
        });
    };
    load();
    window.addEventListener('btc:opportunities-updated', load);
    return () => window.removeEventListener('btc:opportunities-updated', load);
  }, []);

  const unreadCount = useMemo(() => {
    const updates = deriveInAppUpdates(opportunities, savedIds, preferences);
    return updates.filter((u) => !readUpdateIds.includes(u.id)).length;
  }, [opportunities, savedIds, preferences, readUpdateIds]);

  return (
    <Routes>
      <Route path="/" element={<SplashPage />} />
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/interests" element={<InterestsPage />} />
      <Route path="/home" element={<HomePage unreadCount={unreadCount} />} />
      <Route path="/opportunities" element={<ExplorerPage unreadCount={unreadCount} />} />
      <Route path="/opportunities/:slug" element={<DetailPage unreadCount={unreadCount} />} />
      <Route path="/saved" element={<SavedPage unreadCount={unreadCount} />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/post" element={<SubmitPage unreadCount={unreadCount} />} />
      <Route path="/submit" element={<SubmitPage unreadCount={unreadCount} />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/settings" element={<SettingsPage unreadCount={unreadCount} />} />
      <Route path="/about" element={<AboutPage unreadCount={unreadCount} />} />
      <Route path="/future" element={<FuturePage unreadCount={unreadCount} />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
