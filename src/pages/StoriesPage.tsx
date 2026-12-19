import React, { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Video,
  Trash2,
  Save,
  Clock,
  FileImage,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

import { contentSafetyService } from '../services/contentSafetyService';

type StoryItem = {
  id: string;
  title: string;
  caption: string;
  mediaName: string;
  mediaType: 'image' | 'video';
  createdAt: string;
  blob: Blob;
};

const DB_NAME = 'CreatorWorldStories';
const STORE_NAME = 'stories';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('اس موبائل میں IndexedDB دستیاب نہیں ہے۔'));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Database کھل نہیں سکا۔'));
  });
}

async function saveStory(story: StoryItem): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');

    transaction.objectStore(STORE_NAME).put(story);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error('Story محفوظ نہیں ہوئی۔'));
    };
  });
}

async function getStories(): Promise<StoryItem[]> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      db.close();

      const stories = (request.result as StoryItem[]).sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      resolve(stories);
    };

    request.onerror = () => {
      db.close();
      reject(request.error || new Error('Stories لوڈ نہیں ہو سکیں۔'));
    };
  });
}

async function deleteStory(id: string): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error || new Error('Story حذف نہیں ہوئی۔'));
    };
  });
}

export default function StoriesPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadStories();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function loadStories() {
    try {
      setLoading(true);
      const savedStories = await getStories();
      setStories(savedStories);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Stories لوڈ نہیں ہو سکیں۔'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    setError('');
    setMessage('');

    if (!file) return;

    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError('صرف تصویر یا ویڈیو منتخب کریں۔');
      event.target.value = '';
      return;
    }

    const maxSize = 50 * 1024 * 1024;

    if (file.size > maxSize) {
      setError('فائل 50 MB سے بڑی ہے۔ چھوٹی فائل منتخب کریں۔');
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
    setPreviewUrl(URL.createObjectURL(file));
    setTitle(file.name.replace(/\.[^/.]+$/, ''));

    if (mediaCheck.status === 'review_required') {
      setMessage(
        'فائل منتخب ہوگئی ہے، لیکن محفوظ کرنے سے پہلے بصری جانچ ضروری ہے۔'
      );
    }
  }

  function clearSelection() {
    setSelectedFile(null);
    setPreviewUrl('');
    setTitle('');
    setCaption('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSaveStory() {
    if (!selectedFile) {
      setError('پہلے تصویر یا ویڈیو منتخب کریں۔');
      return;
    }

    if (!title.trim()) {
      setError('Story کا عنوان لکھیں۔');
      return;
    }

    const textCheck = contentSafetyService.checkText(
      `${title} ${caption}`
    );

    if (textCheck.status === 'blocked') {
      setError(textCheck.message);
      return;
    }

    const mediaCheck = contentSafetyService.checkMedia(selectedFile);

    if (mediaCheck.status !== 'approved') {
      setError(
        'یہ Story ابھی محفوظ نہیں ہو سکتی۔ پہلے تصویر یا ویڈیو کی بصری جانچ ضروری ہے تاکہ نامناسب مواد روکا جا سکے۔'
      );
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const story: StoryItem = {
        id: `story_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: title.trim(),
        caption: caption.trim(),
        mediaName: selectedFile.name,
        mediaType: selectedFile.type.startsWith('video/')
          ? 'video'
          : 'image',
        createdAt: new Date().toISOString(),
        blob: selectedFile,
      };

      await saveStory(story);
      await loadStories();

      setMessage('Story اس موبائل میں کامیابی سے محفوظ ہوگئی ہے۔');
      clearSelection();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Story محفوظ نہیں ہو سکی۔'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStory(id: string) {
    const confirmed = window.confirm('کیا آپ یہ Story حذف کرنا چاہتے ہیں؟');

    if (!confirmed) return;

    try {
      await deleteStory(id);
      await loadStories();
      setMessage('Story حذف ہوگئی ہے۔');
      setError('');
    } catch {
      setError('Story حذف نہیں ہو سکی۔');
    }
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString();
  }

  return (
    <div className="min-h-screen bg-rose-50/50 dark:bg-zinc-950 pb-8">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-zinc-900/95 backdrop-blur border-b border-rose-100 dark:border-zinc-800 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-tr from-rose-600 to-pink-500 text-white">
            <Sparkles className="w-6 h-6" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Stories Studio
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Create • Preview • Save
            </p>
          </div>
        </div>
      </header>

      <main className="p-4 space-y-5">
        <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 p-4 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white mb-1">
            نئی Story بنائیں
          </h2>

          <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4">
            اپنے موبائل کی Gallery سے تصویر یا ویڈیو منتخب کریں۔
          </p>

          <div className="mb-4 rounded-xl bg-rose-50 dark:bg-zinc-800 p-3 text-xs leading-6">
            <strong>Family-Friendly Policy</strong>
            <p>
              تمام تصاویر اور ویڈیوز میں مکمل اور مناسب لباس ضروری ہے۔
              عریاں، نیم عریاں، جنسی یا نامناسب مواد کی اجازت نہیں۔
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleFileSelect}
          />

          {!previewUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-44 rounded-2xl border-2 border-dashed border-rose-300 dark:border-zinc-700 bg-rose-50/70 dark:bg-zinc-800/50 flex flex-col items-center justify-center gap-3 text-rose-600 dark:text-rose-400"
            >
              <div className="flex gap-3">
                <ImagePlus className="w-8 h-8" />
                <Video className="w-8 h-8" />
              </div>

              <span className="font-semibold">
                Gallery سے منتخب کریں
              </span>

              <span className="text-xs text-slate-500 dark:text-zinc-400">
                تصویر یا ویڈیو • زیادہ سے زیادہ 50 MB
              </span>
            </button>
          ) : (
            <div className="relative mx-auto w-full max-w-xs">
              <div className="aspect-[9/16] overflow-hidden rounded-2xl bg-black shadow-lg">
                {selectedFile?.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Story preview"
                    className="w-full h-full object-contain"
                  />
                )}

                <div className="absolute bottom-4 left-3 right-3 text-white pointer-events-none">
                  <p className="font-bold text-lg drop-shadow">
                    {title || 'Your Story'}
                  </p>
                  <p className="text-sm drop-shadow">
                    {caption}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={clearSelection}
                className="absolute -top-3 -right-3 rounded-full bg-red-600 text-white p-2 shadow-lg"
                aria-label="Remove selected file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-sm font-semibold mb-1 text-slate-700 dark:text-zinc-300">
                Story کا عنوان
              </label>

              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                placeholder="عنوان لکھیں..."
                className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1 text-slate-700 dark:text-zinc-300">
                تفصیل اور Hashtags
              </label>

              <textarea
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Story کی تفصیل یا #Hashtags لکھیں..."
                className="w-full resize-none rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-rose-400"
              />

              <p className="text-right text-xs text-slate-400 mt-1">
                {caption.length}/500
              </p>
            </div>

            <button
              type="button"
              disabled={!selectedFile || saving}
              onClick={handleSaveStory}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-500 text-white font-bold py-3.5 disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {saving ? 'محفوظ ہو رہی ہے...' : 'Story محفوظ کریں'}
            </button>
          </div>
        </section>

        {message && (
          <div className="flex items-start gap-2 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 p-3 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-400">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">
                محفوظ Stories
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                صرف اس موبائل میں محفوظ مواد
              </p>
            </div>

            <span className="rounded-full bg-rose-100 dark:bg-rose-500/15 px-3 py-1 text-sm font-bold text-rose-700 dark:text-rose-300">
              {stories.length}
            </span>
          </div>

          {loading ? (
            <div className="text-center py-8 text-sm text-slate-500">
              Stories لوڈ ہو رہی ہیں...
            </div>
          ) : stories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-rose-200 dark:border-zinc-700 p-8 text-center">
              <FileImage className="w-10 h-10 mx-auto mb-3 text-rose-400" />
              <p className="font-semibold text-slate-700 dark:text-zinc-300">
                ابھی کوئی Story محفوظ نہیں۔
              </p>
              <p className="text-xs text-slate-500 mt-1">
                پہلی Story بنانے کے لیے اوپر Gallery سے فائل منتخب کریں۔
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {stories.map((story) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  onDelete={handleDeleteStory}
                  formatDate={formatDate}
                />
              ))}
            </div>
          )}
        </section>

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p>
              فی الحال Stories صرف اسی موبائل میں محفوظ ہوتی ہیں۔
              Facebook پر خودکار اشاعت ابھی فعال نہیں ہے۔
              بصری جانچ کا نظام شامل ہونے تک نئی تصاویر اور ویڈیوز محفوظ نہیں ہوں گی۔
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function StoryCard({
  story,
  onDelete,
  formatDate,
}: {
  story: StoryItem;
  onDelete: (id: string) => void;
  formatDate: (date: string) => string;
}) {
  const [mediaUrl, setMediaUrl] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(story.blob);
    setMediaUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [story.blob]);

  return (
    <div className="flex gap-3 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 p-3">
      <div className="w-20 h-28 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0 flex items-center justify-center">
        {mediaUrl && story.mediaType === 'image' ? (
          <img
            src={mediaUrl}
            alt={story.title}
            className="w-full h-full object-cover"
          />
        ) : mediaUrl ? (
          <video
            src={mediaUrl}
            className="w-full h-full object-cover"
            muted
            playsInline
          />
        ) : (
          <FileImage className="w-7 h-7 text-zinc-400" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
          {story.title}
        </h3>

        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 line-clamp-2">
          {story.caption || story.mediaName}
        </p>

        <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-2">
          <Clock className="w-3 h-3" />
          <span>{formatDate(story.createdAt)}</span>
        </div>

        <div className="mt-2 flex items-center gap-1 text-[10px] text-green-600 dark:text-green-400">
          <CheckCircle2 className="w-3 h-3" />
          <span>Device میں محفوظ</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(story.id)}
        className="self-start p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
        aria-label="Delete story"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
