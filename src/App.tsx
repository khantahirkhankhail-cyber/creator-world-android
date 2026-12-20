import React, { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

import { UserProfile } from './types';
import { storageService } from './services/storageService';
import { useTheme } from './hooks/useTheme';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';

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
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;

    const loadProfile = async (userId: string) => {
      const { data, error } = await supabase!
        .from('profiles')
        .select('id, display_name, username, bio, created_at')
        .eq('id', userId)
        .single();

      if (!active) return;

      if (error || !data) {
        setUser(null);
        storageService.clearUser();
        return;
      }

      const profile: UserProfile = {
        id: data.id,
        name: data.display_name || 'Creator Member',
        username: `@${String(data.username || 'creator').replace(/^@/, '')}`,
        email: '',
        bio: data.bio || 'Facebook Page creator using Creator World.',
        avatarUrl:
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80',
        coverUrl:
          'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1000&q=80',
        joinedAt: data.created_at
          ? new Date(data.created_at).toLocaleDateString()
          : new Date().toLocaleDateString()
      };

      setUser(profile);
      storageService.setUser(profile);
    };

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setTimeout(() => {
          if (!active) return;

          if (event === 'SIGNED_OUT' || !session?.user) {
            setUser(null);
            storageService.clearUser();
            setLoading(false);
            return;
          }

          loadProfile(session.user.id).finally(() => {
            if (active) setLoading(false);
          });
        }, 0);
      }
    );

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error || !data.session?.user) {
        setUser(null);
        storageService.clearUser();
        setLoading(false);
        return;
      }

      loadProfile(data.session.user.id).finally(() => {
        if (active) setLoading(false);
      });
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleLogin = (profile: UserProfile) => {
    storageService.setUser(profile);
    setUser(profile);
  };

  const handleUpdateUser = (updated: UserProfile) => {
    storageService.setUser(updated);
    setUser(updated);
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }

    storageService.clearUser();
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-rose-50 dark:bg-zinc-950">
        <p className="text-sm font-semibold text-rose-600">
          Creator World Loading...
        </p>
      </div>
    );
  }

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

            <Route path="/photos" element={<PhotosPage />} />
            <Route path="/reels" element={<ReelsPage />} />
            <Route path="/stories" element={<StoriesPage />} />

            <Route
              path="/create"
              element={<CreatePage user={user} />}
            />

            <Route path="/messages" element={<MessagesPage />} />

            <Route
              path="/profile"
              element={
                <ProfilePage
                  user={user}
                  onUpdateUser={handleUpdateUser}
                />
              }
            />

            <Route path="/bank" element={<CreatorBankPage />} />
            <Route path="/facebook" element={<FacebookManagerPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />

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
