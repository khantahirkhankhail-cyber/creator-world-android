import React, { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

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

    const supabaseClient = supabase;

    let active = true;

    let urlListener:
      | { remove: () => Promise<void> }
      | undefined;

    let browserListener:
      | { remove: () => Promise<void> }
      | undefined;

    const makeProfile = (
      authUser: {
        id: string;
        email?: string;
        user_metadata?: Record<string, any>;
      },
      databaseProfile?: any
    ): UserProfile => {
      const metadata = authUser.user_metadata || {};

      const displayName =
        databaseProfile?.display_name ||
        metadata.full_name ||
        metadata.name ||
        'Facebook Creator';

      const username =
        databaseProfile?.username ||
        metadata.user_name ||
        metadata.preferred_username ||
        `creator_${authUser.id.slice(0, 8)}`;

      const avatar =
        metadata.avatar_url ||
        metadata.picture ||
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80';

      return {
        id: authUser.id,
        name: displayName,
        username: `@${String(username).replace(/^@/, '')}`,
        email: authUser.email || '',
        bio:
          databaseProfile?.bio ||
          'Facebook Page creator using Creator World.',
        avatarUrl:
          typeof avatar === 'string'
            ? avatar
            : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80',
        coverUrl:
          'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1000&q=80',
        joinedAt: databaseProfile?.created_at
          ? new Date(databaseProfile.created_at).toLocaleDateString()
          : new Date().toLocaleDateString()
      };
    };

    const loadProfile = async (authUser: {
      id: string;
      email?: string;
      user_metadata?: Record<string, any>;
    }) => {
      try {
        const { data, error } = await supabaseClient
          .from('profiles')
          .select('id, display_name, username, bio, created_at')
          .eq('id', authUser.id)
          .maybeSingle();

        if (!active) return;

        if (error) {
          console.warn(
            'Profile database unavailable. Using Facebook profile:',
            error.message
          );
        }

        const profile = makeProfile(authUser, data || undefined);

        storageService.setUser(profile);
        setUser(profile);

      } catch (error) {
        console.error('Profile loading error:', error);

        if (!active) return;

        const fallbackProfile = makeProfile(authUser);

        storageService.setUser(fallbackProfile);
        setUser(fallbackProfile);
      }
    };

    const handleOAuthUrl = async (url: string) => {
      try {
        const parsedUrl = new URL(url);

        if (parsedUrl.protocol !== 'creatorworld:') {
          return;
        }

        const callbackError =
          parsedUrl.searchParams.get('error_description') ||
          parsedUrl.searchParams.get('error');

        if (callbackError) {
          console.error('Facebook OAuth error:', callbackError);
          return;
        }

        const code = parsedUrl.searchParams.get('code');

        if (code) {
          const { data, error } =
            await supabaseClient.auth.exchangeCodeForSession(code);

          if (error) {
            console.error(
              'OAuth code exchange failed:',
              error.message
            );
            return;
          }

          if (data.session?.user) {
            await loadProfile(data.session.user);
            setLoading(false);
          }

          await Browser.close().catch(() => {});
          return;
        }

        const hashParams = new URLSearchParams(
          parsedUrl.hash.replace(/^#/, '')
        );

        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (accessToken && refreshToken) {
          const { data, error } = await supabaseClient.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });

          if (error) {
            console.error(
              'OAuth session error:',
              error.message
            );
            return;
          }

          if (data.session?.user) {
            await loadProfile(data.session.user);
            setLoading(false);
          }

          await Browser.close().catch(() => {});
        }

      } catch (error) {
        console.error('OAuth callback error:', error);
      }
    };

    const setupDeepLink = async () => {
      if (!Capacitor.isNativePlatform()) return;

      try {
        urlListener = await CapacitorApp.addListener(
          'appUrlOpen',
          async event => {
            await handleOAuthUrl(event.url);
          }
        );

        browserListener = await Browser.addListener(
          'browserFinished',
          () => {
            console.log('Facebook browser closed.');
          }
        );

        const launch = await CapacitorApp.getLaunchUrl();

        if (launch?.url) {
          await handleOAuthUrl(launch.url);
        }

      } catch (error) {
        console.error('Deep link initialization error:', error);
      }
    };

    setupDeepLink();

    const {
      data: { subscription }
    } = supabaseClient.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;

        if (event === 'SIGNED_OUT') {
          setUser(null);
          storageService.clearUser();
          setLoading(false);
          return;
        }

        if (session?.user) {
          setTimeout(() => {
            if (!active) return;

            loadProfile(session.user).finally(() => {
              if (active) setLoading(false);
            });
          }, 0);

          return;
        }

        if (event === 'INITIAL_SESSION') {
          setLoading(false);
        }
      }
    );

    supabaseClient.auth.getSession().then(
      ({ data, error }) => {
        if (!active) return;

        if (error) {
          console.error('Session loading error:', error.message);
          setLoading(false);
          return;
        }

        if (!data.session?.user) {
          setLoading(false);
          return;
        }

        loadProfile(data.session.user).finally(() => {
          if (active) setLoading(false);
        });
      }
    );

    return () => {
      active = false;

      subscription.unsubscribe();

      if (urlListener) {
        urlListener.remove();
      }

      if (browserListener) {
        browserListener.remove();
      }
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

            <Route
              path="/facebook"
              element={<FacebookManagerPage />}
            />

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
