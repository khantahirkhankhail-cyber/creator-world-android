import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Heart, Music2 } from 'lucide-react';
import { ReelItem } from '../types';
import { storageService } from '../services/storageService';

export default function ReelsPage() {
  const [reels, setReels] = useState<ReelItem[]>(() => storageService.getReels());
  const [activeIndex, setActiveIndex] = useState(0);

  if (reels.length === 0) {
    return (
      <div className="p-4 pt-safe space-y-3">
        <div className="flex items-center gap-2">
          <h1 className="font-editorial text-xl font-bold text-slate-900 dark:text-white">
            Reels Preview
          </h1>
          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
            DEMO
          </span>
        </div>
        <div className="rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
          No DEMO reels available in local storage.
        </div>
      </div>
    );
  }

  const safeIndex = Math.min(activeIndex, reels.length - 1);
  const current = reels[safeIndex];

  const handleToggleLike = () => {
    const updated = reels.map((r, idx) =>
      idx === safeIndex
        ? {
            ...r,
            likedByMe: !r.likedByMe,
            likes: r.likedByMe ? Math.max(0, r.likes - 1) : r.likes + 1,
          }
        : r
    );
    setReels(updated);
    storageService.saveReels(updated);
  };

  const nextReel = () => {
    setActiveIndex((prev) => (prev + 1) % reels.length);
  };

  const prevReel = () => {
    setActiveIndex((prev) => (prev - 1 + reels.length) % reels.length);
  };

  return (
    <div className="p-4 pt-safe">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h1 className="font-editorial text-xl font-bold text-slate-900 dark:text-white">
            Reels Preview
          </h1>
          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
            DEMO
          </span>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
          {safeIndex + 1} / {reels.length}
        </span>
      </div>

      <div className="relative h-[70vh] rounded-3xl overflow-hidden shadow-xl border border-rose-200/60 dark:border-zinc-800 bg-zinc-950">
        <img
          src={current.videoPosterUrl}
          alt={current.caption}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className={`absolute inset-0 bg-gradient-to-b ${current.accentGradient}`} />

        <div className="relative z-10 flex items-center justify-between p-4 text-white">
          <span className="px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-semibold">
            DEMO STATIC CARD
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevReel}
              aria-label="Previous reel"
              className="p-2 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 transition"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextReel}
              aria-label="Next reel"
              className="p-2 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 transition"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10 p-5 flex items-end justify-between gap-4 text-white">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <img
                src={current.authorAvatar}
                alt={current.authorName}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-white/70"
              />
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{current.authorName}</p>
                <p className="text-xs text-white/75 truncate">{current.authorUsername}</p>
              </div>
            </div>

            <p className="mt-3 text-sm leading-snug text-white/95 line-clamp-3">
              {current.caption}
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/80 bg-white/10 px-3 py-1 rounded-full">
              <Music2 className="w-3.5 h-3.5" />
              <span className="truncate">{current.audioTitle}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleLike}
            className="flex flex-col items-center gap-1 shrink-0"
          >
            <div className="p-2.5 rounded-full bg-black/45 backdrop-blur-md">
              <Heart
                className={`w-6 h-6 ${
                  current.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white'
                }`}
              />
            </div>
            <span className="text-xs font-semibold">{current.likes}</span>
          </button>
        </div>
      </div>
    </div>
  );
          }
      
