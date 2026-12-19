import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Heart,
  Music2,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';

import type { ReelItem } from '../types';
import { storageService } from '../services/storageService';
import { contentSafetyService } from '../services/contentSafetyService';

const DB_NAME = 'CreatorWorldReelFiles';
const STORE_NAME = 'videos';
const BLOB_PREFIX = 'cw-reel-blob:';

function openReelDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  const db = await openReelDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(blob, id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getVideoBlob(id: string): Promise<Blob | undefined> {
  const db = await openReelDB();

  return new Promise((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME)
      .get(id);

    request.onsuccess = () => {
      db.close();
      resolve(request.result as Blob | undefined);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function deleteVideoBlob(id: string): Promise<void> {
  const db = await openReelDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `reel-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function ReelsPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);

  const [reels, setReels] = useState<ReelItem[]>(() =>
    storageService.getReels()
  );

  const [videoSources, setVideoSources] = useState<Record<string, string>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [caption, setCaption] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadVideos() {
      const loaded = storageService.getReels();
      setReels(loaded);

      const sources: Record<string, string> = {};

      for (const reel of loaded) {
        if (!reel.videoUrl.startsWith(BLOB_PREFIX)) continue;

        try {
          const id = reel.videoUrl.slice(BLOB_PREFIX.length);
          const blob = await getVideoBlob(id);

          if (blob) {
            const url = URL.createObjectURL(blob);
            objectUrls.current.push(url);
            sources[reel.id] = url;
          }
        } catch {
          // Missing local video.
        }
      }

      if (!cancelled) {
        setVideoSources(sources);
      } else {
        Object.values(sources).forEach(URL.revokeObjectURL);
      }
    }

    loadVideos();

    return () => {
      cancelled = true;
      objectUrls.current.forEach(URL.revokeObjectURL);
      objectUrls.current = [];
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFileSelect = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    setError('');
    setMessage('');

    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setError('براہِ کرم ویڈیو فائل منتخب کریں۔');
      event.target.value = '';
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setError('ویڈیو کا سائز 100 MB سے کم ہونا چاہیے۔');
      event.target.value = '';
      return;
    }

    const mediaCheck = contentSafetyService.checkMedia(file);

    if (mediaCheck.status === 'blocked') {
      setError(mediaCheck.message);
      event.target.value = '';
      return;
    }

    setSelectedFile(file);

    if (mediaCheck.status === 'review_required') {
      setMessage(
        'ویڈیو منتخب ہوگئی ہے، لیکن محفوظ کرنے سے پہلے اس کی بصری جانچ ضروری ہے۔'
      );
    }
  };

  const handleSaveReel = async () => {
    if (!selectedFile) {
      setError('پہلے موبائل گیلری سے ویڈیو منتخب کریں۔');
      return;
    }

    const textCheck = contentSafetyService.checkText(caption);

    if (textCheck.status === 'blocked') {
      setError(textCheck.message);
      return;
    }

    const mediaCheck = contentSafetyService.checkMedia(selectedFile);

    if (mediaCheck.status !== 'approved') {
      setError(
        'یہ ویڈیو ابھی محفوظ نہیں کی جا سکتی۔ پہلے مکمل لباس اور Family-Friendly مواد کی بصری جانچ ضروری ہے۔'
      );
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    const id = makeId();

    try {
      await saveVideoBlob(id, selectedFile);

      const user = storageService.getUser();

      const newReel: ReelItem = {
        id,
        authorName: user?.name || 'Creator',
        authorUsername: user?.username || 'creator',
        authorAvatar: user?.avatarUrl || '',
        isDemo: false,
        caption: caption.trim(),
        audioTitle: 'Original Audio',
        videoUrl: `${BLOB_PREFIX}${id}`,
        likes: 0,
        likedByMe: false,
        createdAt: new Date().toISOString(),
      };

      const updated = [
        newReel,
        ...storageService.getReels(),
      ];

      storageService.saveReels(updated);
      setReels(updated);

      const url = URL.createObjectURL(selectedFile);
      objectUrls.current.push(url);

      setVideoSources((previous) => ({
        ...previous,
        [id]: url,
      }));

      setActiveIndex(0);
      setCaption('');
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      setMessage('آپ کی ویڈیو موبائل میں محفوظ ہو گئی ہے۔');
    } catch {
      setError(
        'ویڈیو محفوظ نہیں ہو سکی۔ موبائل کی اسٹوریج چیک کریں۔'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLike = (reelId: string) => {
    setReels((previous) => {
      const updated = previous.map((item) => {
        if (item.id !== reelId) return item;

        const liked = !item.likedByMe;

        return {
          ...item,
          likedByMe: liked,
          likes: liked
            ? item.likes + 1
            : Math.max(0, item.likes - 1),
        };
      });

      storageService.saveReels(updated);
      return updated;
    });
  };

  const handleDeleteReel = async (reel: ReelItem) => {
    if (reel.isDemo) {
      setError('Demo Reel حذف نہیں کی جا سکتی۔');
      return;
    }

    if (!window.confirm('کیا آپ واقعی یہ Reel حذف کرنا چاہتے ہیں؟')) {
      return;
    }

    try {
      if (reel.videoUrl.startsWith(BLOB_PREFIX)) {
        const id = reel.videoUrl.slice(BLOB_PREFIX.length);
        await deleteVideoBlob(id);
      }

      const updated = reels.filter((item) => item.id !== reel.id);

      storageService.saveReels(updated);
      setReels(updated);

      const url = videoSources[reel.id];

      if (url) {
        URL.revokeObjectURL(url);
        objectUrls.current = objectUrls.current.filter(
          (item) => item !== url
        );
      }

      setVideoSources((previous) => {
        const next = { ...previous };
        delete next[reel.id];
        return next;
      });

      setActiveIndex(0);
      setMessage('Reel حذف ہو گئی ہے۔');
      setError('');
    } catch {
      setError('Reel حذف نہیں ہو سکی۔ دوبارہ کوشش کریں۔');
    }
  };

  const handlePrevious = () => {
    if (reels.length <= 1) return;

    setActiveIndex((previous) =>
      previous > 0 ? previous - 1 : reels.length - 1
    );
  };

  const handleNext = () => {
    if (reels.length <= 1) return;

    setActiveIndex((previous) =>
      previous < reels.length - 1 ? previous + 1 : 0
    );
  };

  const safeIndex =
    activeIndex >= 0 && activeIndex < reels.length ? activeIndex : 0;

  const currentReel = reels[safeIndex];

  return (
    <div className="p-4 pt-safe pb-safe space-y-5">

      <div className="flex items-center gap-2">
        <Clapperboard className="w-6 h-6 text-rose-600" />
        <h1 className="text-xl font-bold">Creator Reels</h1>
      </div>

      <div className="rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">

        <div className="flex items-center gap-2">
          <Upload className="w-5 h-5 text-rose-600" />
          <h2 className="font-bold">Upload New Reel</h2>
        </div>

        <div className="rounded-xl bg-rose-50 dark:bg-zinc-800 p-3 text-xs leading-6">
          <strong>Family-Friendly Policy</strong>
          <p>
            تمام Reels میں مکمل اور مناسب لباس ضروری ہے۔
            عریاں، نیم عریاں، جنسی یا نامناسب مواد کی اجازت نہیں۔
            اشاعت سے پہلے ویڈیو کی بصری جانچ لازمی ہوگی۔
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full rounded-xl border-2 border-dashed border-rose-300 dark:border-zinc-700 p-4 text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Video className="w-5 h-5 text-rose-600" />
          Choose Video From Gallery
        </button>

        {selectedFile && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              {selectedFile.name} •{' '}
              {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
            </p>

            {previewUrl && (
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full max-h-[420px] rounded-xl bg-black object-contain"
              />
            )}
          </div>
        )}

        <textarea
          value={caption}
          onChange={(event) => {
            setCaption(event.target.value);
            setError('');
          }}
          placeholder="Write Reel caption and #hashtags..."
          rows={3}
          className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent p-3 text-sm outline-none"
        />

        <button
          onClick={handleSaveReel}
          disabled={!selectedFile || saving}
          className="w-full rounded-xl bg-rose-600 text-white p-3 font-bold disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Reel To My Library'}
        </button>

        <p className="text-[11px] text-slate-500">
          ویڈیو صرف اسی موبائل میں محفوظ ہوگی۔ Facebook پر خودکار شائع نہیں ہوگی۔
        </p>

        <p className="text-[11px] text-amber-600">
          نوٹ: فی الحال خودکار بصری جانچ فعال نہیں، اس لیے ویڈیو محفوظ کرنے کی اجازت نہیں دی جائے گی۔
        </p>

        {message && (
          <p className="text-xs text-green-600">{message}</p>
        )}

        {error && (
          <p className="text-xs text-red-500">{error}</p>
        )}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="font-bold">My Reels Library</h2>
        <span className="text-xs text-slate-500">
          {reels.length} Reels
        </span>
      </div>

      {reels.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 p-8 text-center space-y-2">
          <Clapperboard className="w-10 h-10 mx-auto text-rose-500" />
          <h2 className="font-bold">No Reels Available</h2>
          <p className="text-xs text-slate-500">
            اپنی پہلی ویڈیو گیلری سے اپلوڈ کریں۔
          </p>
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-2xl bg-black">

            {currentReel && (
              <>
                {videoSources[currentReel.id] ||
                !currentReel.videoUrl.startsWith(BLOB_PREFIX) ? (
                  <video
                    key={currentReel.id}
                    src={
                      videoSources[currentReel.id] ||
                      currentReel.videoUrl
                    }
                    controls
                    playsInline
                    className="w-full aspect-[9/16] max-h-[650px] object-contain"
                  />
                ) : (
                  <div className="aspect-[9/16] flex flex-col items-center justify-center text-white p-5 text-center">
                    <Video className="w-10 h-10 mb-3" />
                    <p className="text-sm">
                      اس Reel کی ویڈیو فائل دستیاب نہیں ہے۔
                    </p>
                  </div>
                )}

                <div className="absolute top-3 left-3 right-3 flex justify-between">
                  <span className="rounded-full bg-black/60 text-white text-xs px-3 py-1">
                    {safeIndex + 1} / {reels.length}
                  </span>

                  {!currentReel.isDemo && (
                    <button
                      onClick={() => handleDeleteReel(currentReel)}
                      className="rounded-full bg-red-600 p-2 text-white"
                      aria-label="Delete Reel"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="absolute bottom-4 left-3 right-3 text-white space-y-2 pointer-events-none">
                  <p className="font-bold text-sm">
                    {currentReel.authorName}
                  </p>

                  <p className="text-xs">
                    {currentReel.caption || 'No caption provided.'}
                  </p>

                  <p className="text-xs flex items-center gap-1">
                    <Music2 className="w-3 h-3" />
                    {currentReel.audioTitle}
                  </p>
                </div>

                <button
                  onClick={() => handleToggleLike(currentReel.id)}
                  className="absolute right-3 bottom-28 rounded-full bg-black/60 p-3 text-white"
                  aria-label="Like Reel"
                >
                  <Heart
                    className={`w-6 h-6 ${
                      currentReel.likedByMe
                        ? 'fill-rose-500 text-rose-500'
                        : ''
                    }`}
                  />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={handlePrevious}
              disabled={reels.length <= 1}
              className="flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 p-3 disabled:opacity-40"
            >
              <ChevronUp className="mx-auto" />
              Previous
            </button>

            <button
              onClick={handleNext}
              disabled={reels.length <= 1}
              className="flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 p-3 disabled:opacity-40"
            >
              <ChevronDown className="mx-auto" />
              Next
            </button>
          </div>

          <p className="text-center text-xs text-slate-500">
            {currentReel?.likes || 0} Likes
            {currentReel?.isDemo ? ' • Demo Reel' : ' • Saved Reel'}
          </p>
        </>
      )}
    </div>
  );
}
