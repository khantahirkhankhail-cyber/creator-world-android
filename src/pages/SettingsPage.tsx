import React, { useState } from 'react';
import { Check, Info, LogOut, UserCog } from 'lucide-react';
import { AppPreferences, ThemeMode, UserProfile } from '../types';
import { storageService } from '../services/storageService';
import { normalizeHandle } from '../utils/formatters';
import ThemeToggle from '../components/ThemeToggle';

interface SettingsPageProps {
  user: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onUpdateUser: (updated: UserProfile) => void;
  onLogout: () => void;
}

export default function SettingsPage({
  user,
  theme,
  onToggleTheme,
  onUpdateUser,
  onLogout,
}: SettingsPageProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [prefs, setPrefs] = useState<AppPreferences>(() => storageService.getPreferences());
  const [saved, setSaved] = useState(false);

  const updatePref = (key: keyof AppPreferences, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    storageService.savePreferences(next);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      ...user,
      name: name.trim() || user.name,
      username: normalizeHandle(username),
      bio: bio.trim(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="p-4 pt-safe space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserCog className="w-5 h-5 text-rose-600" />
          <h1 className="text-xl font-bold">Settings</h1>
        </div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
      >
        <h2 className="text-sm font-bold">Edit Profile</h2>
        <div>
          <label className="block text-xs font-semibold mb-1">Display Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Username</label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-2.5 text-xs"
          />
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
        >
          <Check className="w-4 h-4" />
          <span>{saved ? 'Saved!' : 'Save Profile'}</span>
        </button>
      </form>

      <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-bold">Appearance, Privacy &amp; Notifications (Local)</h2>

        <div className="flex items-center justify-between text-xs">
          <span>Dark Mode</span>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        <label className="flex items-center justify-between text-xs">
          <span>Mark local profile as private (DEMO flag)</span>
          <input
            type="checkbox"
            checked={prefs.privateProfileDemo}
            onChange={(e) => updatePref('privateProfileDemo', e.target.checked)}
            className="w-4 h-4 accent-rose-600"
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span>In-app local status notices</span>
          <input
            type="checkbox"
            checked={prefs.pushAlertsLocal}
            onChange={(e) => updatePref('pushAlertsLocal', e.target.checked)}
            className="w-4 h-4 accent-rose-600"
          />
        </label>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-1 text-xs">
        <div className="flex items-center gap-1.5 font-bold">
          <Info className="w-4 h-4 text-rose-600" />
          <span>App Information</span>
        </div>
        <p className="text-slate-600 dark:text-zinc-300">App Name: Creator World</p>
        <p className="text-slate-600 dark:text-zinc-300">Application ID: com.creatorworld.app</p>
        <p className="text-slate-400">Version 1.0.0 • Capacitor 8 • Facebook Pages Only</p>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold text-sm py-3 hover:bg-rose-100 transition"
      >
        <LogOut className="w-4 h-4" />
        <span>Logout (Clear Local Session)</span>
      </button>
    </div>
  );
}
