import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Facebook,
  Landmark,
  Settings,
  Sparkles,
} from 'lucide-react';

import type {
  PostItem,
  ThemeMode,
  UserProfile,
} from '../types';

import { storageService } from '../services/storageService';
import { formatTimeLabel } from '../utils/formatters';
import PostCard from '../components/PostCard';
import ThemeToggle from '../components/ThemeToggle';

interface HomePageProps {
  user: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export default function HomePage({
  user,
  theme,
  onToggleTheme,
}: HomePageProps) {
  const [posts, setPosts] = useState<PostItem[]>(() =>
    storageService.getPosts()
  );

  const handleToggleLike = (postId: string) => {
    const updated = posts.map((post) =>
      post.id === postId
        ? {
            ...post,
            likedByMe: !post.likedByMe,
            likes: post.likedByMe
              ? Math.max(0, post.likes - 1)
              : post.likes + 1,
          }
        : post
    );

    setPosts(updated);
    storageService.savePosts(updated);
  };

  const handleAddComment = (
    postId: string,
    text: string
  ) => {
    const updated = posts.map((post) =>
      post.id === postId
        ? {
            ...post,
            comments: [
              ...post.comments,
              {
                id: `c-${Date.now()}`,
                author: user.name,
                text,
                createdAt: formatTimeLabel(),
              },
            ],
          }
        : post
    );

    setPosts(updated);
    storageService.savePosts(updated);
  };

  const handleDelete = (postId: string) => {
    const post = posts.find((item) => item.id === postId);

    if (!post || post.authorId !== user.id) {
      return;
    }

    const updated = posts.filter(
      (item) => item.id !== postId
    );

    setPosts(updated);
    storageService.savePosts(updated);
  };

  return (
    <div>
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-b border-rose-100 dark:border-zinc-800 px-4 pt-safe pb-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Creator World
              </h1>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {user.name} • {user.username}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle
              theme={theme}
              onToggle={onToggleTheme}
            />

            <Link
              to="/settings"
              aria-label="Settings"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-rose-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Link
            to="/facebook"
            className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-semibold"
          >
            <Facebook className="w-4 h-4 shrink-0" />
            <span className="truncate">FB Pages</span>
          </Link>

          <Link
            to="/bank"
            className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            <Landmark className="w-4 h-4 shrink-0" />
            <span className="truncate">Creator Bank</span>
          </Link>

          <Link
            to="/dashboard"
            className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold"
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="truncate">Dashboard</span>
          </Link>
        </div>
      </header>

      <main className="p-4 space-y-4">
        {posts.length === 0 ? (
          <div className="rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Your feed is empty.
            </p>

            <Link
              to="/create"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Create a Post
            </Link>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserName={user.name}
              canDelete={post.authorId === user.id}
              onToggleLike={handleToggleLike}
              onAddComment={handleAddComment}
              onDelete={handleDelete}
            />
          ))
        )}
      </main>
    </div>
  );
}
