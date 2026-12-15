import React from 'react';
import { BarChart3 } from 'lucide-react';
import { storageService } from '../services/storageService';

export default function DashboardPage() {
  const posts = storageService.getPosts();
  const reels = storageService.getReels();
  const pages = storageService.getFacebookPages();

  const photoPostsCount = posts.filter((p) => p.mediaType === 'image').length;
  const videoPostsCount = posts.filter((p) => p.mediaType === 'video').length;
  const fbPublishedPosts = posts.filter((p) => p.publishedToFacebook);

  return (
    <div className="p-4 pt-safe space-y-5">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-rose-600" />
        <h1 className="text-xl font-bold">Dashboard</h1>
      </div>

      <p className="text-xs text-slate-500 dark:text-zinc-400">
        Shows real locally stored counts only. Sample items marked DEMO are included in local counts until removed.
      </p>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">Total Posts</p>
          <p className="mt-1 text-2xl font-bold">{posts.length}</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">Photos</p>
          <p className="mt-1 text-2xl font-bold">{photoPostsCount}</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">Videos</p>
          <p className="mt-1 text-2xl font-bold">{videoPostsCount}</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">Reels</p>
          <p className="mt-1 text-2xl font-bold">{reels.length}</p>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 space-y-1">
        <p className="text-xs font-semibold">Facebook Page Connection Status</p>
        <p className="text-xs text-slate-600 dark:text-zinc-300">
          {pages.length > 0
            ? `Connected (${pages.length} Page${pages.length > 1 ? 's' : ''} stored locally)`
            : 'Not connected'}
        </p>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-bold">Publishing History ({fbPublishedPosts.length})</h2>
        {fbPublishedPosts.length === 0 ? (
          <p className="text-xs text-slate-400">No Facebook posts recorded in local history.</p>
        ) : (
          fbPublishedPosts.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 text-xs"
            >
              <p className="font-semibold truncate">{p.caption}</p>
              <p className="text-[11px] text-slate-400">
                {p.createdAt}
                {p.fbPostId ? ` • ID: ${p.fbPostId}` : ''}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
