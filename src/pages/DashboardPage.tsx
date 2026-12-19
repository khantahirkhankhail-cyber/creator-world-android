import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Camera,
  FileText,
  BookOpen,
  Clapperboard,
  Facebook,
  CheckCircle2,
} from 'lucide-react';

import { storageService } from '../services/storageService';

interface DailyTargets {
  photos: number;
  posts: number;
  stories: number;
  reels: number;
}

interface StoryRecord {
  createdAt?: string;
}

interface PhotoRecord {
  createdAt?: string;
}

const DEFAULT_TARGETS: DailyTargets = {
  photos: 10,
  posts: 4,
  stories: 10,
  reels: 6,
};

function getTargets(): DailyTargets {
  try {
    const saved = localStorage.getItem('cw_daily_targets_v1');

    if (!saved) return DEFAULT_TARGETS;

    const parsed = JSON.parse(saved);

    return {
      photos: Math.max(0, Number(parsed.photos ?? 10)),
      posts: Math.max(0, Number(parsed.posts ?? 4)),
      stories: Math.max(0, Number(parsed.stories ?? 10)),
      reels: Math.max(0, Number(parsed.reels ?? 6)),
    };
  } catch {
    return DEFAULT_TARGETS;
  }
}

function isToday(value?: string): boolean {
  if (!value) return false;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return false;

  return date.toDateString() === new Date().toDateString();
}

function getTodayPhotos(): number {
  try {
    const saved = localStorage.getItem('cw_photos_v1');

    if (!saved) return 0;

    const photos = JSON.parse(saved) as PhotoRecord[];

    if (!Array.isArray(photos)) return 0;

    return photos.filter(photo => isToday(photo.createdAt)).length;
  } catch {
    return 0;
  }
}

function ProgressCard({
  title,
  count,
  target,
  icon: Icon,
}: {
  title: string;
  count: number;
  target: number;
  icon: React.ElementType;
}) {
  const percentage =
    target > 0
      ? Math.min(100, Math.round((count / target) * 100))
      : 0;

  return (
    <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 space-y-3">

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-rose-600" />
          <span className="text-xs font-semibold">{title}</span>
        </div>

        <CheckCircle2
          className={`w-4 h-4 ${
            target > 0 && count >= target
              ? 'text-green-600'
              : 'text-slate-300'
          }`}
        />
      </div>

      <div className="flex items-end justify-between">
        <p className="text-2xl font-bold">{count}</p>

        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          Target: {target}
        </p>
      </div>

      <div className="h-2 rounded-full bg-rose-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-rose-600 transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="text-[10px] text-slate-500 dark:text-zinc-400">
        {percentage}% completed
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const [targets, setTargets] = useState<DailyTargets>(getTargets);

  const [todayPhotos, setTodayPhotos] = useState(getTodayPhotos);
  const [todayStories, setTodayStories] = useState(0);

  const posts = storageService.getPosts();
  const reels = storageService.getReels();
  const pages = storageService.getFacebookPages();

  const todayPosts = posts.filter(
    p => isToday(p.createdAt)
  );

  const todayTextPosts = todayPosts.filter(
    p => !p.mediaType
  ).length;

  const todayReels = reels.filter(
    r => isToday(r.createdAt)
  ).length;

  const fbPublishedPosts = posts.filter(
    p => p.publishedToFacebook
  );

  useEffect(() => {
    const refreshDashboard = () => {
      setTargets(getTargets());
      setTodayPhotos(getTodayPhotos());
    };

    window.addEventListener('focus', refreshDashboard);
    window.addEventListener('storage', refreshDashboard);

    return () => {
      window.removeEventListener('focus', refreshDashboard);
      window.removeEventListener('storage', refreshDashboard);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadStories = () => {
      if (!('indexedDB' in window)) return;

      const request = indexedDB.open('CreatorWorldStories');

      request.onsuccess = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains('stories')) {
          db.close();
          if (active) setTodayStories(0);
          return;
        }

        const transaction = db.transaction(
          'stories',
          'readonly'
        );

        const store = transaction.objectStore('stories');
        const getAllRequest = store.getAll();

        getAllRequest.onsuccess = () => {
          if (!active) {
            db.close();
            return;
          }

          const stories =
            getAllRequest.result as StoryRecord[];

          setTodayStories(
            stories.filter(story => isToday(story.createdAt)).length
          );

          db.close();
        };

        getAllRequest.onerror = () => {
          db.close();
        };
      };

      request.onerror = () => {
        if (active) setTodayStories(0);
      };
    };

    loadStories();

    const refreshStories = () => loadStories();

    window.addEventListener('focus', refreshStories);

    return () => {
      active = false;
      window.removeEventListener('focus', refreshStories);
    };
  }, []);

  return (
    <div className="p-4 pt-safe space-y-5">

      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-rose-600" />

        <h1 className="text-xl font-bold">
          Creator World Dashboard
        </h1>
      </div>

      <div className="p-3 rounded-xl bg-rose-50 dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800">

        <p className="text-xs font-semibold">
          Today's Content Progress
        </p>

        <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
          Progress is calculated from content saved locally today.
          It does not mean the content has been published to Facebook.
        </p>

      </div>

      <div className="grid grid-cols-2 gap-2.5">

        <ProgressCard
          title="Photos"
          count={todayPhotos}
          target={targets.photos}
          icon={Camera}
        />

        <ProgressCard
          title="Text Posts"
          count={todayTextPosts}
          target={targets.posts}
          icon={FileText}
        />

        <ProgressCard
          title="Stories"
          count={todayStories}
          target={targets.stories}
          icon={BookOpen}
        />

        <ProgressCard
          title="Reels"
          count={todayReels}
          target={targets.reels}
          icon={Clapperboard}
        />

      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 space-y-2">

        <h2 className="text-sm font-bold">
          Content Library
        </h2>

        <div className="flex justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            Total Photos
          </span>

          <span className="font-semibold">
            {(() => {
              try {
                const saved = localStorage.getItem('cw_photos_v1');
                const photos = saved ? JSON.parse(saved) : [];
                return Array.isArray(photos) ? photos.length : 0;
              } catch {
                return 0;
              }
            })()}
          </span>
        </div>

        <div className="flex justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            Total Posts
          </span>

          <span className="font-semibold">
            {posts.length}
          </span>
        </div>

        <div className="flex justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            Total Reels
          </span>

          <span className="font-semibold">
            {reels.length}
          </span>
        </div>

        <div className="flex justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            Facebook Published Posts
          </span>

          <span className="font-semibold">
            {fbPublishedPosts.length}
          </span>
        </div>

      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 space-y-2">

        <div className="flex items-center gap-2">
          <Facebook className="w-4 h-4 text-blue-600" />

          <h2 className="text-sm font-bold">
            Facebook Pages Connection
          </h2>
        </div>

        <p className="text-xs text-slate-600 dark:text-zinc-300">
          {pages.length > 0
            ? `${pages.length} Facebook Page(s) stored locally`
            : 'No Facebook Pages stored'}
        </p>

        <p className="text-[10px] text-slate-400">
          This shows locally stored Pages, not a live connection check.
        </p>

      </div>

      <div className="space-y-2">

        <h2 className="text-sm font-bold">
          Facebook Publishing History ({fbPublishedPosts.length})
        </h2>

        {fbPublishedPosts.length === 0 ? (
          <p className="text-xs text-slate-400">
            No Facebook publishing records found.
          </p>
        ) : (
          fbPublishedPosts.map(p => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 text-xs"
            >
              <p className="font-semibold truncate">
                {p.caption}
              </p>

              <p className="text-[11px] text-slate-400">
                {p.createdAt}
                {p.fbPostId ? ` • ID: ${p.fbPostId}` : ''}
              </p>
            </div>
          ))
        )}

      </div>

      <p className="text-[10px] text-center text-slate-400">
        Creator World • Facebook Pages Only • Local Dashboard
      </p>

    </div>
  );
}
