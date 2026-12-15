import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ThemeMode, UserProfile } from '../types';
import { formatDateLabel, normalizeHandle } from '../utils/formatters';
import ThemeToggle from '../components/ThemeToggle';

interface AuthPageProps {
  onLogin: (profile: UserProfile) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export default function AuthPage({ onLogin, theme, onToggleTheme }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('Dynal Khan');
  const [username, setUsername] = useState('@dynalkhan');
  const [email, setEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Creator Member';
    const cleanHandle = normalizeHandle(username);

    onLogin({
      id: `local-user-${Date.now()}`,
      name: cleanName,
      username: cleanHandle,
      email: email.trim(),
      bio: 'Facebook Page creator using Creator World.',
      avatarUrl:
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=240&q=80',
      coverUrl:
        'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1000&q=80',
      joinedAt: formatDateLabel(),
    });
  };

  return (
    <div className="mx-auto max-w-md min-h-screen flex flex-col justify-between px-6 py-8">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Creator World</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
            DEMO AUTH
          </span>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>

      <div className="my-auto py-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Welcome to Creator World
        </h1>
        <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
          DEMO local session: profile data is stored on this device only. No external login server or password verification is configured.
        </p>

        <div className="mt-5 grid grid-cols-2 p-1 rounded-xl bg-rose-100/80 dark:bg-zinc-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 rounded-lg transition ${
              mode === 'login'
                ? 'bg-white dark:bg-zinc-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            Login (DEMO)
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 rounded-lg transition ${
              mode === 'signup'
                ? 'bg-white dark:bg-zinc-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            Sign Up (DEMO)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Email (Optional, stored locally)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="creator@example.com"
              className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white font-semibold text-sm py-3 shadow-lg shadow-rose-500/25 hover:opacity-95 active:scale-[0.99] transition"
          >
            <span>{mode === 'login' ? 'Start Local Session' : 'Create Local Profile'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-slate-400 dark:text-zinc-500">
        com.creatorworld.app • Facebook Pages Only
      </p>
    </div>
  );
}
