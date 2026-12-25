import React, { useState } from 'react';
import { ArrowRight, Sparkles, Facebook } from 'lucide-react';
import { Browser } from '@capacitor/browser';
import { ThemeMode, UserProfile } from '../types';
import ThemeToggle from '../components/ThemeToggle';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

interface AuthPageProps {
  onLogin: (profile: UserProfile) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export default function AuthPage({
  onLogin,
  theme,
  onToggleTheme
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const handleFacebookLogin = async () => {
    if (busy) return;

    setMessage('');

    if (!supabase || !isSupabaseConfigured) {
      setMessage('Please check Supabase configuration.');
      return;
    }

    setBusy(true);

    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
        options: {
          redirectTo: 'creatorworld://meta-oauth',
          scopes:
            'public_profile,pages_show_list,pages_read_engagement,pages_manage_posts',
          skipBrowserRedirect: true
        }
      });

      if (error) throw error;

      if (!data.url) {
        throw new Error('Facebook authorization URL was not created.');
      }

      timeout = setTimeout(() => {
        setBusy(false);
        setMessage(
          'Login is taking too long. Please close the browser and try again.'
        );
      }, 90000);

      await Browser.open({
        url: data.url,
        presentationStyle: 'popover'
      });

    } catch (err) {
      if (timeout) clearTimeout(timeout);

      setBusy(false);

      setMessage(
        err instanceof Error
          ? err.message
          : 'Facebook Login failed. Please try again.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (busy) return;

    setMessage('');

    if (!supabase || !isSupabaseConfigured) {
      setMessage('Please check Supabase URL and Publishable Key.');
      return;
    }

    setBusy(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      let authUser;

      if (mode === 'signup') {
        if (name.trim().length < 2 || username.trim().length < 3) {
          throw new Error(
            'Enter your name and a username with at least 3 characters.'
          );
        }

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              display_name: name.trim(),
              username: username.trim().replace(/^@/, '').toLowerCase()
            }
          }
        });

        if (error) throw error;

        if (!data.session || !data.user) {
          setMessage(
            'Account created. Please verify your email and then log in.'
          );
          return;
        }

        authUser = data.user;

      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password
        });

        if (error) throw error;

        authUser = data.user;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, display_name, username, bio, created_at')
        .eq('id', authUser.id)
        .single();

      if (profileError) {
        throw new Error(
          'Profile not found. Please check the Supabase profiles table.'
        );
      }

      onLogin({
        id: authUser.id,
        name: profile.display_name || 'Creator Member',
        username: `@${String(profile.username || 'creator').replace(/^@/, '')}`,
        email: authUser.email || cleanEmail,
        bio: profile.bio || 'Facebook Page creator using Creator World.',
        avatarUrl:
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80',
        coverUrl:
          'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1000&q=80',
        joinedAt: profile.created_at
          ? new Date(profile.created_at).toLocaleDateString()
          : new Date().toLocaleDateString()
      });

    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Login failed. Please try again.'
      );

    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md min-h-screen flex flex-col justify-between px-6 py-8">

      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Creator World</span>
        </div>

        <ThemeToggle
          theme={theme}
          onToggle={onToggleTheme}
        />
      </div>

      <div className="my-auto py-8">

        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Welcome to Creator World
        </h1>

        <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
          Create your account or login to continue.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={handleFacebookLogin}
          className="mt-6 w-full flex items-center justify-center gap-3 rounded-xl bg-[#1877F2] text-white font-semibold py-3 disabled:opacity-60"
        >
          <Facebook className="w-5 h-5" />
          {busy ? 'Opening Facebook…' : 'Continue with Facebook'}
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-700" />
          <span className="text-xs text-slate-400">OR</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-700" />
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-rose-100/80 dark:bg-zinc-800 text-xs font-semibold">

          <button
            type="button"
            onClick={() => {
              setMode('login');
              setMessage('');
            }}
            className={`py-2 rounded-lg ${
              mode === 'login'
                ? 'bg-white dark:bg-zinc-900 text-rose-600'
                : ''
            }`}
          >
            Login
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setMessage('');
            }}
            className={`py-2 rounded-lg ${
              mode === 'signup'
                ? 'bg-white dark:bg-zinc-900 text-rose-600'
                : ''
            }`}
          >
            Sign Up
          </button>

        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">

          {mode === 'signup' && (
            <>
              <input
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Display Name"
                className="w-full rounded-xl border p-3 text-sm dark:bg-zinc-900"
              />

              <input
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full rounded-xl border p-3 text-sm dark:bg-zinc-900"
              />
            </>
          )}

          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-xl border p-3 text-sm dark:bg-zinc-900"
          />

          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password (minimum 6 characters)"
            className="w-full rounded-xl border p-3 text-sm dark:bg-zinc-900"
          />

          {message && (
            <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              {message}
            </p>
          )}

          <button
            disabled={busy}
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white font-semibold py-3 disabled:opacity-60"
          >
            {busy
              ? 'Please wait…'
              : mode === 'login'
                ? 'Login Securely'
                : 'Create Account'}

            <ArrowRight className="inline w-4 h-4 ml-2" />
          </button>

        </form>
      </div>

      <p className="text-center text-xs text-slate-400">
        com.creatorworld.app • Facebook Pages Only
      </p>

    </div>
  );
}
