import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Facebook,
  KeyRound,
  RefreshCw,
  Send,
  Trash2,
  Unplug,
  ImagePlus,
  AlertCircle,
} from 'lucide-react';

import { FacebookPageAccount } from '../types';
import { storageService } from '../services/storageService';
import { metaGraphService } from '../services/metaGraphService';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

export default function FacebookManagerPage() {
  const [userToken, setUserToken] = useState(
    () => storageService.getFacebookUserToken()
  );

  const [pages, setPages] = useState<FacebookPageAccount[]>(
    () => storageService.getFacebookPages()
  );

  const [selectedPageId, setSelectedPageId] = useState(
    () => storageService.getFacebookPages()[0]?.id || ''
  );

  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');

  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedPage =
    pages.find((page) => page.id === selectedPageId) || null;

  // Preview URL کی پرانی فائل کو خودکار صاف کریں
  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // Facebook Pages لوڈ کریں
  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = userToken.trim();

    if (!trimmed) {
      setError('پہلے Meta User Access Token درج کریں۔');
      return;
    }

    setLoading(true);
    setError(null);
    setStatus(null);

    try {
      const result = await metaGraphService.fetchManagedPages(trimmed);

      if (result.error || !result.pages || result.pages.length === 0) {
        setError(result.error || 'کوئی Facebook Page نہیں ملا۔');
        return;
      }

      // صرف کامیاب کنکشن پر نیا Token محفوظ کریں
      storageService.setFacebookUserToken(trimmed);

      // نئے Pages محفوظ کریں
      storageService.saveFacebookPages(result.pages);

      setPages(result.pages);
      setSelectedPageId(result.pages[0].id);

      setStatus(
        `${result.pages.length} Facebook Page کامیابی سے لوڈ ہوگئے۔ API ${metaGraphService.getApiVersion()}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Facebook سے کنکشن نہیں ہو سکا۔'
      );
    } finally {
      setLoading(false);
    }
  };

  // صرف User Token ہٹائیں، محفوظ Pages برقرار رکھیں
  const handleDisconnect = () => {
    const confirmed = window.confirm(
      'کیا آپ Meta User Token ہٹانا چاہتے ہیں؟ محفوظ Facebook Pages برقرار رہیں گے۔'
    );

    if (!confirmed) return;

    storageService.setFacebookUserToken('');

    setUserToken('');

    setStatus(
      'User Token ہٹا دیا گیا ہے۔ آپ کے محفوظ Facebook Pages برقرار ہیں۔'
    );

    setError(null);
  };

  // کسی ایک Page کو ہٹائیں
  const handleRemovePage = (id: string) => {
    const page = pages.find((item) => item.id === id);

    if (!page) return;

    const confirmed = window.confirm(
      `کیا آپ ${page.name} کو اس موبائل کی فہرست سے ہٹانا چاہتے ہیں؟`
    );

    if (!confirmed) return;

    const updated = pages.filter((item) => item.id !== id);

    setPages(updated);
    storageService.saveFacebookPages(updated);

    if (selectedPageId === id) {
      setSelectedPageId(updated[0]?.id || '');
    }

    setStatus(`${page.name} محفوظ فہرست سے ہٹا دیا گیا ہے۔`);
    setError(null);
  };

  // موبائل Gallery سے تصویر منتخب کریں
  const handleImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    setError(null);
    setStatus(null);

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('صرف تصویر منتخب کریں۔');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError('تصویر 10 MB سے بڑی ہے۔ چھوٹی تصویر منتخب کریں۔');
      e.target.value = '';
      setImageFile(null);
      setImagePreview('');
      return;
    }

    setImageFile(file);
    setImageUrl('');
    setImagePreview(URL.createObjectURL(file));
  };

  // منتخب تصویر صاف کریں
  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
    setImageUrl('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Facebook Page پر Post کریں
  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedPage) {
      setError('پہلے Facebook Page منتخب کریں۔');
      return;
    }

    if (!selectedPage.accessToken) {
      setError(
        'اس Page کا Access Token دستیاب نہیں۔ دوبارہ Pages Connect کریں۔'
      );
      return;
    }

    if (!message.trim() && !imageUrl.trim() && !imageFile) {
      setError('Post کا Text لکھیں یا تصویر منتخب کریں۔');
      return;
    }

    if (imageFile && imageFile.size > MAX_IMAGE_SIZE) {
      setError('تصویر 10 MB سے بڑی ہے۔');
      return;
    }

    setPublishing(true);
    setError(null);
    setStatus(null);

    try {
      const result = imageFile
        ? await metaGraphService.publishImageFileToPage({
            pageId: selectedPage.id,
            pageAccessToken: selectedPage.accessToken,
            message: message.trim(),
            imageFile,
          })
        : await metaGraphService.publishToPage({
            pageId: selectedPage.id,
            pageAccessToken: selectedPage.accessToken,
            message: message.trim() || 'Posted from Creator World',
            mediaUrl: imageUrl.trim() || undefined,
            mediaType: imageUrl.trim() ? 'image' : undefined,
          });

      if (!result.success) {
        setError(result.error || 'Facebook پر Post نہیں ہو سکی۔');
        return;
      }

      setMessage('');
      clearImage();

      setStatus(
        `${selectedPage.name} پر Post کامیابی سے Publish ہوگئی۔ Post ID: ${
          result.postId || 'Meta نے ID واپس نہیں دی'
        }`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Facebook پر Publish کرتے وقت خرابی پیش آئی۔'
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen p-4 pt-safe pb-8 space-y-5 bg-rose-50/50 dark:bg-zinc-950">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-blue-600 text-white">
          <Facebook className="w-6 h-6" />
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Facebook Page Manager
          </h1>

          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Facebook Pages Only • No Instagram
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-3">
        <p className="text-xs text-blue-800 dark:text-blue-300">
          Meta Graph API {metaGraphService.getApiVersion()} استعمال ہو رہی ہے۔
          صرف ان Facebook Pages کو منظم کریں جن کی اجازت آپ کے پاس ہے۔
        </p>
      </div>

      {/* Connection Form */}
      <form
        onSubmit={handleConnect}
        className="bg-white dark:bg-zinc-900 border border-blue-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
      >
        <label className="flex items-center gap-2 text-sm font-bold text-blue-700 dark:text-blue-400">
          <KeyRound className="w-4 h-4" />
          Meta User Access Token
        </label>

        <input
          type="password"
          placeholder="Paste Meta User Access Token"
          value={userToken}
          onChange={(e) => setUserToken(e.target.value)}
          autoComplete="off"
          className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 py-3 text-xs outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-bold py-3 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
          />

          {loading ? 'Connecting...' : 'Connect & Load Facebook Pages'}
        </button>

        <button
          type="button"
          onClick={handleDisconnect}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-zinc-700 py-2.5 text-xs font-semibold"
        >
          <Unplug className="w-4 h-4" />
          Remove User Token
        </button>

        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          Token ہٹانے سے محفوظ Pages حذف نہیں ہوں گے۔ Meta App Secret
          کبھی بھی اس ایپ میں درج نہ کریں۔
        </p>
      </form>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Success Message */}
      {status && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}

      {/* Connected Pages */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Authorized Facebook Pages
          </h2>

          <span className="rounded-full bg-blue-100 dark:bg-blue-500/15 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
            {pages.length}
          </span>
        </div>

        {pages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-5 text-center">
            <Facebook className="w-8 h-8 mx-auto mb-2 text-slate-400" />

            <p className="text-xs text-slate-500 dark:text-zinc-400">
              ابھی کوئی Facebook Page محفوظ نہیں ہے۔
            </p>
          </div>
        ) : (
          pages.map((page) => (
            <div
              key={page.id}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-blue-100 dark:border-zinc-800"
            >
              <img
                src={page.pictureUrl}
                alt={page.name}
                className="w-12 h-12 rounded-full object-cover shrink-0"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {page.name}
                </p>

                <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                  {page.category}
                </p>

                <p className="text-[10px] text-slate-400 truncate">
                  Page ID: {page.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleRemovePage(page.id)}
                aria-label={`Remove ${page.name}`}
                className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </section>

      {/* Publishing Form */}
      {pages.length > 0 && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-zinc-900 border border-blue-100 dark:border-zinc-800 rounded-2xl p-4 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Publish to Facebook
          </h2>

          <div>
            <label className="block text-xs font-semibold mb-2">
              Select Facebook Page
            </label>

            <select
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-3 text-xs"
            >
              {pages.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2">
              Post Text
            </label>

            <textarea
              rows={4}
              maxLength={5000}
              placeholder="اپنی Facebook پوسٹ لکھیں..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 text-xs resize-none"
            />

            <p className="text-right text-[10px] text-slate-400">
              {message.length}/5000
            </p>
          </div>

          {/* Image Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold">
              <span className="inline-flex items-center gap-2">
                <ImagePlus className="w-4 h-4" />
                Choose Photo from Gallery
              </span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-3 text-xs"
            />

            {imagePreview && (
              <div className="space-y-2">
                <img
                  src={imagePreview}
                  alt="Selected photo preview"
                  className="max-h-64 w-full rounded-xl object-contain bg-black"
                />

                <button
                  type="button"
                  onClick={clearImage}
                  className="text-xs text-red-500 font-semibold"
                >
                  Remove Selected Photo
                </button>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              زیادہ سے زیادہ تصویر کا سائز 10 MB ہے۔
            </p>
          </div>

          {/* Online Image URL */}
          <div>
            <label className="block text-xs font-semibold mb-2">
              Or Online Image URL
            </label>

            <input
              type="url"
              placeholder="https://example.com/photo.jpg"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);

                if (e.target.value) {
                  setImageFile(null);
                  setImagePreview('');

                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-3 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={publishing}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-bold py-3.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />

            {publishing ? 'Publishing...' : 'Publish to Facebook Page'}
          </button>

          <p className="text-[10px] text-slate-500 dark:text-zinc-400">
            Facebook پر کامیاب اشاعت Meta API کی اجازت، Page Access Token
            اور متعلقہ Permissions پر منحصر ہے۔
          </p>
        </form>
      )}

      {/* Important Notice */}
      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-3">
        <p className="text-xs text-amber-800 dark:text-amber-300">
          نوٹ: یہ Facebook Page Manager ہے۔ Instagram شامل نہیں ہے۔
          محفوظ Page کا مطلب یہ نہیں کہ اس کا Token ہمیشہ فعال رہے گا۔
          Token Expire ہونے پر دوبارہ اجازت درکار ہو سکتی ہے۔
        </p>
      </div>
    </div>
  );
}
