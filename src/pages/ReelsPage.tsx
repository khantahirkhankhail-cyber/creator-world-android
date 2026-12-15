import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Heart,
  Music2,
  Play,
  Sparkles,
} from 'lucide-react';
import type { ReelItem } from '../types';
import { storageService } from '../services/storageService';

export default function ReelsPage() {
  const [reels, setReels] = useState<ReelItem[]>(() => storageService.getReels());
  const [activeIndex, setActiveIndex] = useState<number>(0);

  useEffect(() => {
    const loadedReels = storageService.getReels();
    setReels(loadedReels);
    setActiveIndex((prev) => {
      if (loadedReels.length === 0) return 0;
      return prev >= loadedReels.length ? 0 : prev;
    });
  }, []);

  const handleToggleLike = (reelId: string) => {
    setReels((prevReels) => {
      const updatedReels = prevReels.map((item) => {
        if (item.id !== reelId) return item;
        const nextLiked = !item.likedByMe;
        const nextLikes = nextLiked
          ? item.likes + 1
          : Math.max(0, item.likes - 1);
        return {
          ...item,
          likedByMe: nextLiked,
          likes: nextLikes,
        };
      });
      storageService.saveReels(updatedReels);
      return updatedReels;
    });
  };

  const handlePrevious = () => {
    if (reels.length <= 1) return;
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : reels.length - 1));
  };

  const handleNext = () => {
    if (reels.length <= 1) return;
    setActiveIndex((prev) => (prev < reels.length - 1 ? prev + 1 : 0));
  };

  if (reels.length === 0) {
    return (
      <div className="pb-24">
        <div className="mx-auto flex aspect-[9/16] max-h-[680px] w-full max-w-md flex-col items-center justify-center rounded-2xl border border-rose-100 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 rounded-full bg-rose-50 p-3.5 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <Clapperboard className="h-7 w-7" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No Reels Available
          </h2>
          <p className="mt-1.5 max-w-xs text-xs text-slate-500 dark:text-zinc-400">
            Reels loaded from local storage will appear here in a vertical viewer.
          </p>
        </div>
      </div>
    );
  }

  const safeIndex = activeIndex >= 0 && activeIndex < reels.length ? activeIndex : 0;
  const currentReel = reels[safeIndex];
  const displayAuthorName = currentReel.authorName.trim() || 'Creator';
  const displayUsername = currentReel.authorUsername.trim() || 'creator';
  const displayAvatar = currentReel.authorAvatar.trim();
  const displayCaption = currentReel.caption.trim() || 'No caption provided.';
  const displayAudioTitle = currentReel.audioTitle.trim() || 'Original Audio';
  const displayVideoUrl = currentReel.videoUrl.trim();
  const displayPosterUrl = currentReel.videoPosterUrl?.trim() || undefined;
  const gradientStyle = currentReel.accentGradient?.trim()
    ? { background: currentReel.accentGradient }
    : undefined;

  return (
    <div className="space-y-3 pb-24">
      <div className="mx-auto w-full max-w-md">
        <div
          style={gradientStyle}
          className="relative aspect-[9/16] max-h-[680px] w-full overflow-hidden rounded-2xl border border-rose-100/80 bg-zinc-950 text-white shadow-sm dark:border-zinc-800"
        >
          {displayVideoUrl ? (
            <video
              key={currentReel.id}
              src={displayVideoUrl}
              poster={displayPosterUrl}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-rose-950/60 via-zinc-950 to-zinc-950 p-6 text-center">
              <div className="mb-3 rounded-full bg-white/10 p-4">
                <Play className="h-7 w-7 fill-white text-white" />
              </div>
              <p className="text-sm font-semibold text-white">Video Unavailable</p>
              <p className="mt-1 text-xs text-zinc-300">
                No video source was found for this reel.
              </p>
            </div>
          )}

          <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between">
            <span className="rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              {safeIndex + 1} / {reels.length}
            </span>

            {currentReel.isDemo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 backdrop-blur-xs">
                <Sparkles className="h-3 w-3" />
                <span>DEMO</span>
              </span>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-16">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2.5">
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={displayAuthorName}
                      className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white/40"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white ring-2 ring-white/30">
                      {displayAuthorName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {displayAuthorName}
                    </p>
                    <p className="truncate text-[11px] text-zinc-300">
                      @{displayUsername.replace(/^@+/, '')}
                    </p>
                  </div>
                </div>

                <p className="line-clamp-3 text-xs leading-relaxed text-zinc-100">
                  {displayCaption}
                </p>

                <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-200">
                  <Music2 className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="truncate">{displayAudioTitle}</span>
                </div>
              </div>

              <div className="pointer-events-auto flex shrink-0 flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrevious}
                  disabled={reels.length <= 1}
                  aria-label="Previous reel"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75 disabled:opacity-35"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={reels.length <= 1}
                  aria-label="Next reel"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75 disabled:opacity-35"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleLike(currentReel.id)}
                  aria-label={currentReel.likedByMe ? 'Unlike reel' : 'Like reel'}
                  aria-pressed={currentReel.likedByMe}
                  className="flex flex-col items-center gap-0.5 rounded-xl bg-black/55 px-2.5 py-2 text-white backdrop-blur-xs transition hover:bg-black/75"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      currentReel.likedByMe
                        ? 'fill-rose-500 text-rose-500'
                        : 'text-white'
                    }`}
                  />
                  <span className="text-[11px] font-semibold">
                    {currentReel.likes}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
