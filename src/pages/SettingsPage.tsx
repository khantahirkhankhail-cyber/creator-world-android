import React, { useState } from 'react';
import {
  Check,
  Info,
  LogOut,
  UserCog,
  Target,
  Camera,
  FileText,
  BookOpen,
  Clapperboard,
  Save,
} from 'lucide-react';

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

interface DailyTargets {
  photos: number;
  posts: number;
  stories: number;
  reels: number;
}

const TARGET_STORAGE_KEY = 'cw_daily_targets_v1';

const DEFAULT_TARGETS: DailyTargets = {
  photos: 10,
  posts: 4,
  stories: 10,
  reels: 6,
};

function loadDailyTargets(): DailyTargets {
  try {
    const saved = localStorage.getItem(TARGET_STORAGE_KEY);

    if (!saved) return DEFAULT_TARGETS;

    const parsed = JSON.parse(saved);

    return {
      photos: Number.isFinite(Number(parsed.photos))
        ? Math.max(0, Number(parsed.photos))
        : DEFAULT_TARGETS.photos,

      posts: Number.isFinite(Number(parsed.posts))
        ? Math.max(0, Number(parsed.posts))
        : DEFAULT_TARGETS.posts,

      stories: Number.isFinite(Number(parsed.stories))
        ? Math.max(0, Number(parsed.stories))
        : DEFAULT_TARGETS.stories,

      reels: Number.isFinite(Number(parsed.reels))
        ? Math.max(0, Number(parsed.reels))
        : DEFAULT_TARGETS.reels,
    };
  } catch {
    return DEFAULT_TARGETS;
  }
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

  const [prefs, setPrefs] = useState<AppPreferences>(() =>
    storageService.getPreferences()
  );

  const [saved, setSaved] = useState(false);

  const [targets, setTargets] = useState<DailyTargets>(
    loadDailyTargets
  );

  const [targetsSaved, setTargetsSaved] = useState(false);

  const updatePref = (
    key: keyof AppPreferences,
    value: boolean
  ) => {
    const next = { ...prefs, [key]: value };

    setPrefs(next);
    storageService.savePreferences(next);
  };

  const updateTarget = (
    key: keyof DailyTargets,
    value: string
  ) => {
    const numberValue = Number(value);

    setTargets((previous) => ({
      ...previous,
      [key]: Number.isFinite(numberValue)
        ? Math.max(0, Math.min(1000, Math.floor(numberValue)))
        : 0,
    }));
  };

  const saveTargets = () => {
    try {
      localStorage.setItem(
        TARGET_STORAGE_KEY,
        JSON.stringify(targets)
      );

      setTargetsSaved(true);

      setTimeout(() => setTargetsSaved(false), 2000);
    } catch {
      alert('Targets could not be saved. Please try again.');
    }
  };

  const resetTargets = () => {
    setTargets(DEFAULT_TARGETS);

    try {
      localStorage.setItem(
        TARGET_STORAGE_KEY,
        JSON.stringify(DEFAULT_TARGETS)
      );

      setTargetsSaved(true);

      setTimeout(() => setTargetsSaved(false), 2000);
    } catch {
      alert('Could not reset targets.');
    }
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

  const targetItems = [
    {
      key: 'photos' as const,
      label: 'Daily Photos',
      icon: Camera,
      description: 'Daily photo creation target',
    },
    {
      key: 'posts' as const,
      label: 'Text Posts',
      icon: FileText,
      description: 'Daily text publishing target',
    },
    {
      key: 'stories' as const,
      label: 'Daily Stories',
      icon: BookOpen,
      description: 'Daily story creation target',
    },
    {
      key: 'reels' as const,
      label: 'Daily Reels',
      icon: Clapperboard,
      description: 'Daily reels creation target',
    },
  ];

  return (
    <div className="p-4 pt-safe pb-28 space-y-5">

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserCog className="w-5 h-5 text-rose-600" />
          <h1 className="text-xl font-bold">Settings</h1>
        </div>

        <ThemeToggle
          theme={theme}
          onToggle={onToggleTheme}
        />
      </div>

      {/* DAILY TARGET SETTINGS */}

      <section className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-4">

        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-rose-600" />

          <div>
            <h2 className="text-sm font-bold">
              Daily Posting Targets
            </h2>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Customize your daily content goals.
            </p>
          </div>
        </div>

        <div className="space-y-3">

          {targetItems.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-rose-100 dark:border-zinc-800 p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10">
                    <Icon className="w-5 h-5 text-rose-600" />
                  </div>

                  <div>
                    <p className="text-sm font-semibold">
                      {item.label}
                    </p>

                    <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                      {item.description}
                    </p>
                  </div>
                </div>

                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="1"
                  inputMode="numeric"
                  value={targets[item.key]}
                  onChange={(e) =>
                    updateTarget(item.key, e.target.value)
                  }
                  className="w-20 rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-2 text-center text-sm font-bold"
                  aria-label={item.label}
                />
              </div>
            );
          })}

        </div>

        <button
          type="button"
          onClick={saveTargets}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white py-3 text-sm font-semibold"
        >
          <Save className="w-4 h-4" />

          {targetsSaved ? 'Targets Saved!' : 'Save Daily Targets'}
        </button>

        <button
          type="button"
          onClick={resetTargets}
          className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 py-2 text-xs font-semibold text-rose-600"
        >
          Reset Default Targets
        </button>

        <p className="text-[10px] text-slate-500 dark:text-zinc-400">
          Targets are currently saved locally on this device.
          Dashboard progress integration will be added separately.
        </p>

      </section>

      {/* PROFILE SETTINGS */}

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
      >
        <h2 className="text-sm font-bold">
          Edit Profile
        </h2>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Display Name
          </label>

          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Username
          </label>

          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Bio
          </label>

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

      {/* APPEARANCE AND PRIVACY */}

      <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3">

        <h2 className="text-sm font-bold">
          Appearance, Privacy &amp; Notifications (Local)
        </h2>

        <div className="flex items-center justify-between text-xs">
          <span>Dark Mode</span>

          <ThemeToggle
            theme={theme}
            onToggle={onToggleTheme}
          />
        </div>

        <label className="flex items-center justify-between text-xs">
          <span>Mark local profile as private (DEMO flag)</span>

          <input
            type="checkbox"
            checked={prefs.privateProfileDemo}
            onChange={(e) =>
              updatePref('privateProfileDemo', e.target.checked)
            }
            className="w-4 h-4 accent-rose-600"
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span>In-app local status notices</span>

          <input
            type="checkbox"
            checked={prefs.pushAlertsLocal}
            onChange={(e) =>
              updatePref('pushAlertsLocal', e.target.checked)
            }
            className="w-4 h-4 accent-rose-600"
          />
        </label>

      </div>

      {/* APP INFORMATION */}

      <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-1 text-xs">

        <div className="flex items-center gap-1.5 font-bold">
          <Info className="w-4 h-4 text-rose-600" />
          <span>App Information</span>
        </div>

        <p className="text-slate-600 dark:text-zinc-300">
          App Name: Creator World
        </p>

        <p className="text-slate-600 dark:text-zinc-300">
          Application ID: com.creatorworld.app
        </p>

        <p className="text-slate-400">
          Version 1.0.0 • Capacitor 8 • Facebook Pages Only
        </p>

      </div>

      {/* LOGOUT */}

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
