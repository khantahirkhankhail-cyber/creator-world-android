import React, { useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

import { UserProfile } from './types';
import { storageService } from './services/storageService';
import { useTheme } from './hooks/useTheme';

import BottomNav from './components/BottomNav';

import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import PhotosPage from './pages/PhotosPage';
import ReelsPage from './pages/ReelsPage';
import CreatePage from './pages/CreatePage';
import StoriesPage from './pages/StoriesPage';
import MessagesPage from './pages/MessagesPage';
import ProfilePage from './pages/ProfilePage';
import CreatorBankPage from './pages/CreatorBankPage';
import FacebookManagerPage from './pages/FacebookManagerPage';
import DashboardPage from './pages/DashboardPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(
    () => storageService.getUser()
  );

  const { theme, toggleTheme } = useTheme();

  const handleLogin = (profile: UserProfile) => {
    storageService.setUser(profile);
    setUser(profile);
  };

  const handleUpdateUser = (updated: UserProfile) => {
    storageService.setUser(updated);
    setUser(updated);
  };

  const handleLogout = () => {
    storageService.clearUser();
    setUser(null);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-rose-50/60 dark:bg-zinc-950 text-slate-900 dark:text-slate-100">
        <AuthPage
          onLogin={handleLogin}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </div>
    );
  }

  return (
    <HashRouter>
      <div className="min-h-screen bg-rose-50/50 dark:bg-zinc-950 text-slate-900 dark:text-slate-100 transition-colors">

        <div className="mx-auto max-w-lg min-h-screen bg-white/85 dark:bg-zinc-900/95 shadow-xl shadow-rose-950/5 border-x border-rose-100/80 dark:border-zinc-800 pb-24">

          <Routes>

            <Route
              path="/"
              element={
                <HomePage
                  user={user}
                  theme={theme}
                  onToggleTheme={toggleTheme}
                />
              }
            />

            <Route
              path="/photos"
              element={<PhotosPage />}
            />

            <Route
              path="/reels"
              element={<ReelsPage />}
            />

            <Route
              path="/stories"
              element={<StoriesPage />}
            />

            <Route
              path="/create"
              element={<CreatePage user={user} />}
            />

            <Route
              path="/messages"
              element={<MessagesPage />}
            />

            <Route
              path="/profile"
              element={
                <ProfilePage
                  user={user}
                  onUpdateUser={handleUpdateUser}
                />
              }
            />

            <Route
              path="/bank"
              element={<CreatorBankPage />}
            />

            <Route
              path="/facebook"
              element={<FacebookManagerPage />}
            />

            <Route
              path="/dashboard"
              element={<DashboardPage />}
            />

            <Route
              path="/settings"
              element={
                <SettingsPage
                  user={user}
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  onUpdateUser={handleUpdateUser}
                  onLogout={handleLogout}
                />
              }
            />

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />

          </Routes>

        </div>

        <BottomNav />

      </div>
    </HashRouter>
  );
}
