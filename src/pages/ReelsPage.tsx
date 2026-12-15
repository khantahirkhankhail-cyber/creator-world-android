import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Music2,
  Play,
  Video,
} from 'lucide-react';

import { ReelItem } from '../types';
import { storageService } from '../services/storageService';

export default function ReelsPage() {
  const [reels, setReels] = useState<ReelItem[]>(() =>
    storageService.getReels()
  );

  const [currentIndex, setCurrentIndex] = useState(0);

  const current = reels[currentIndex];

  const handleLike = () => {
    if (!current) return;

    const updated = reels.map((reel, index) => {
      if (index !== currentIndex) return reel;

      return {
        ...reel,
        likedByMe: !reel.likedByMe,
        likes: Math.max(
          0,
          reel.likes + (reel.likedByMe ? -1 : 1)
        ),
      };
    });

    setReels(updated);
    storageService.saveReels(updated);
  };

  const nextReel = () => {
    if (currentIndex < reels.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const previousReel = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  if (reels.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <Video size={55} className="mb-4 text-rose-500" />

        <h2 className="text-xl font-bold text-slate-800">
          No Reels Yet
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Your videos will appear here when Reels are added.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 pb-24">

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Reels
          </h1>

          <p className="text-sm text-slate-500">
            Discover and enjoy creator videos
          </p>
        </div>

        <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-700">
          {currentIndex + 1} / {reels.length}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-black shadow-xl">

        <div className="relative aspect-[9/16] max-h-[720px] w-full">

          {current.videoUrl ? (
            <video
              key={current.id}
              src={current.videoUrl}
              poster={current.videoPosterUrl}
              controls
              playsInline
              loop
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-white">
              <Video size={55} />
              <p className="mt-3">Video not available</p>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-4">
            <div className="flex items-center gap-2 text-white">
              <Play size={17} fill="white" />
              <span className="font-bold">Creator World Reels</span>
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4">

            <div className="min-w-0 flex-1 text-white">

              <div className="mb-3 flex items-center gap-3">

                <img
                  src={
                    current.authorAvatar ||
                    'https://placehold.co/100x100?text=User'
                  }
                  alt={current.authorName}
                  className="h-11 w-11 rounded-full border-2 border-white object-cover"
                />

                <div className="min-w-0">
                  <p className="truncate font-bold">
                    {current.authorName}
                  </p>

                  <p className="truncate text-xs text-white/80">
                    {current.authorUsername}
                  </p>
                </div>

              </div>

              <p className="mb-3 line-clamp-4 text-sm">
                {current.caption}
              </p>

              <div className="flex items-center gap-2 text-xs text-white/90">
                <Music2 size={15} />
                <span className="truncate">
                  {current.audioTitle || 'Original Audio'}
                </span>
              </div>

            </div>

            <div className="ml-4 flex flex-col items-center gap-5 text-white">

              <button
                onClick={handleLike}
                className="flex flex-col items-center gap-1"
                aria-label="Like Reel"
              >
                <Heart
                  size={32}
                  fill={current.likedByMe ? 'red' : 'none'}
                  className={
                    current.likedByMe
                      ? 'text-red-500'
                      : 'text-white'
                  }
                />

                <span className="text-xs font-semibold">
                  {current.likes}
                </span>
              </button>

            </div>

          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">

        <button
          onClick={previousReel}
          disabled={currentIndex === 0}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
        >
          <ChevronUp size={20} />
          Previous
        </button>

        <button
          onClick={nextReel}
          disabled={currentIndex === reels.length - 1}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 p-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          Next
          <ChevronDown size={20} />
        </button>

      </div>

      <p className="text-center text-xs text-slate-400">
        Reels are stored locally on this device.
      </p>

    </div>
  );
}
