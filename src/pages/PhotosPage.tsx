import React, { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  ImagePlus,
  Trash2,
  X,
  ShieldCheck,
} from 'lucide-react';
import { contentSafetyService } from '../services/contentSafetyService';

interface PhotoItem {
  id: string;
  title: string;
  description: string;
  hashtags: string;
  fileName: string;
  dataUrl: string;
  createdAt: string;
}

const STORAGE_KEY = 'cw_photos_v1';
const DAILY_TARGET = 10;

export default function PhotosPage() {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setPhotos(JSON.parse(saved));
    } catch {
      setMessage('محفوظ تصاویر لوڈ نہیں ہو سکیں۔');
    }
  }, []);

  const savePhotos = (updated: PhotoItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setPhotos(updated);
    } catch {
      setMessage('فون کی اسٹوریج بھر گئی ہے۔ کچھ تصاویر حذف کریں۔');
    }
  };

  const todayCount = photos.filter(
    photo =>
      new Date(photo.createdAt).toDateString() ===
      new Date().toDateString()
  ).length;

  const handleSelect = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('صرف JPG، PNG یا WEBP تصاویر منتخب کریں۔');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage('تصویر کا سائز 5 MB سے کم ہونا چاہیے۔');
      event.target.value = '';
      return;
    }

    const safety = contentSafetyService.checkMedia(file);

    if (safety.status !== 'approved') {
      setMessage(
        'تصویر محفوظ نہیں کی جا سکتی۔ پہلے Family-Friendly بصری جانچ ضروری ہے۔'
      );
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setSelectedFile(file);
      setPreview(String(reader.result || ''));
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
      setDescription('');
      setHashtags('#CreatorWorld #Photography');
      setMessage('');
    };

    reader.onerror = () => {
      setMessage('تصویر کھولنے میں مسئلہ پیش آیا۔');
    };

    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSave = () => {
    if (!selectedFile || !preview) {
      setMessage('پہلے تصویر منتخب کریں۔');
      return;
    }

    if (todayCount >= DAILY_TARGET) {
      setMessage('آج کی 10 تصاویر کی حد مکمل ہو گئی ہے۔');
      return;
    }

    const textSafety = contentSafetyService.checkText(
      `${title} ${description} ${hashtags}`
    );

    if (textSafety.status !== 'approved') {
      setMessage('یہ تحریر Family-Friendly پالیسی کے خلاف ہے۔');
      return;
    }

    const mediaSafety = contentSafetyService.checkMedia(selectedFile);

    if (mediaSafety.status !== 'approved') {
      setMessage(
        'تصویر کی بصری جانچ ابھی مکمل نہیں۔ اس لیے اسے محفوظ نہیں کیا جا سکتا۔'
      );
      return;
    }

    const newPhoto: PhotoItem = {
      id: `photo-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      hashtags: hashtags.trim(),
      fileName: selectedFile.name,
      dataUrl: preview,
      createdAt: new Date().toISOString(),
    };

    savePhotos([newPhoto, ...photos]);

    setSelectedFile(null);
    setPreview('');
    setTitle('');
    setDescription('');
    setHashtags('');
    setMessage('تصویر کامیابی سے محفوظ ہو گئی۔');
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('کیا آپ یہ تصویر حذف کرنا چاہتے ہیں؟')) {
      return;
    }

    savePhotos(photos.filter(photo => photo.id !== id));
    setMessage('تصویر حذف کر دی گئی۔');
  };

  const handleDownload = (photo: PhotoItem) => {
    const link = document.createElement('a');
    link.href = photo.dataUrl;
    link.download = photo.fileName || 'CreatorWorld-Photo.png';
    link.click();
  };

  return (
    <div className="px-4 py-5 space-y-5">

      <div className="flex items-center gap-3">
        <div className="p-3 rounded-2xl bg-rose-100 dark:bg-zinc-800">
          <Camera className="w-6 h-6 text-rose-600" />
        </div>

        <div>
          <h1 className="text-xl font-bold">My Photos</h1>
          <p className="text-xs text-slate-500">
            Creator World Photo Studio
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-rose-50 dark:bg-zinc-800 p-4">
        <div className="flex justify-between items-center">
          <span className="font-semibold text-sm">
            Daily Photo Target
          </span>
          <span className="font-bold text-rose-600">
            {todayCount}/{DAILY_TARGET}
          </span>
        </div>

        <div className="h-2 mt-3 rounded-full bg-rose-200 dark:bg-zinc-700 overflow-hidden">
          <div
            className="h-full bg-rose-600 rounded-full"
            style={{
              width: `${Math.min(100, (todayCount / DAILY_TARGET) * 100)}%`,
            }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-rose-200 dark:border-zinc-700 p-4 space-y-3">

        <h2 className="font-bold text-sm">
          Upload Photo
        </h2>

        <label className="flex items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-rose-300 dark:border-zinc-600 cursor-pointer">
          <ImagePlus className="w-6 h-6 text-rose-600" />
          <span className="text-sm font-semibold">
            Select Photo From Gallery
          </span>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleSelect}
            className="hidden"
          />
        </label>

        {preview && (
          <div className="relative">
            <img
              src={preview}
              alt="Selected preview"
              className="w-full max-h-80 object-contain rounded-xl bg-black/5"
            />

            <button
              type="button"
              onClick={() => {
                setPreview('');
                setSelectedFile(null);
              }}
              className="absolute top-2 right-2 p-2 rounded-full bg-black/60 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Photo Title"
          className="w-full p-3 rounded-xl border border-rose-200 dark:border-zinc-700 bg-transparent text-sm"
        />

        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Photo Description"
          rows={3}
          className="w-full p-3 rounded-xl border border-rose-200 dark:border-zinc-700 bg-transparent text-sm"
        />

        <textarea
          value={hashtags}
          onChange={e => setHashtags(e.target.value)}
          placeholder="Hashtags"
          rows={2}
          className="w-full p-3 rounded-xl border border-rose-200 dark:border-zinc-700 bg-transparent text-sm"
        />

        <button
          type="button"
          onClick={handleSave}
          disabled={!selectedFile}
          className="w-full p-3 rounded-xl bg-rose-600 text-white font-bold text-sm disabled:opacity-40"
        >
          Save Photo
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Family-Friendly Content Policy
        </div>
      </div>

      {message && (
        <p className="p-3 rounded-xl bg-rose-50 dark:bg-zinc-800 text-sm">
          {message}
        </p>
      )}

      <div>
        <h2 className="font-bold text-base mb-3">
          My Photo Gallery ({photos.length})
        </h2>

        {photos.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">
            ابھی کوئی تصویر محفوظ نہیں ہے۔
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {photos.map(photo => (
              <div
                key={photo.id}
                className="rounded-xl overflow-hidden border border-rose-100 dark:border-zinc-700"
              >
                <img
                  src={photo.dataUrl}
                  alt={photo.title}
                  className="w-full h-36 object-cover"
                />

                <div className="p-2">
                  <p className="font-semibold text-xs truncate">
                    {photo.title}
                  </p>

                  <p className="text-[10px] text-slate-500 line-clamp-2">
                    {photo.description}
                  </p>

                  <div className="flex justify-between mt-2">
                    <button
                      type="button"
                      onClick={() => handleDownload(photo)}
                      className="p-2 rounded-lg bg-rose-50 dark:bg-zinc-800"
                      aria-label="Download photo"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(photo.id)}
                      className="p-2 rounded-lg bg-red-50 dark:bg-zinc-800 text-red-600"
                      aria-label="Delete photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
