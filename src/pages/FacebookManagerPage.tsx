import React, { useState } from 'react';
import {
  CheckCircle2,
  Facebook,
  KeyRound,
  RefreshCw,
  Send,
  Trash2,
  Unplug,
} from 'lucide-react';
import { FacebookPageAccount } from '../types';
import { storageService } from '../services/storageService';
import { metaGraphService } from '../services/metaGraphService';

export default function FacebookManagerPage() {
  const [userToken, setUserToken] = useState(() => storageService.getFacebookUserToken());
  const [pages, setPages] = useState<FacebookPageAccount[]>(() =>
    storageService.getFacebookPages()
  );
  const [selectedPageId, setSelectedPageId] = useState(() => pages[0]?.id || '');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const selectedPage = pages.find((p) => p.id === selectedPageId) || null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatus(null);

    const trimmed = userToken.trim();
    storageService.setFacebookUserToken(trimmed);
    const result = await metaGraphService.fetchManagedPages(trimmed);

    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    setPages(result.pages);
    storageService.saveFacebookPages(result.pages);
    if (result.pages[0]) {
      setSelectedPageId(result.pages[0].id);
    }
    setStatus(
      `Loaded ${result.pages.length} Facebook Page(s) via Meta Graph API (${metaGraphService.getApiVersion()}).`
    );
  };

  const handleDisconnectAll = () => {
    storageService.setFacebookUserToken('');
    storageService.saveFacebookPages([]);
    setUserToken('');
    setPages([]);
    setSelectedPageId('');
    setStatus('Disconnected Facebook token and cleared stored Pages on this device.');
    setError(null);
  };

  const handleRemovePage = (id: string) => {
    const updated = pages.filter((p) => p.id !== id);
    setPages(updated);
    storageService.saveFacebookPages(updated);
    if (selectedPageId === id) {
      setSelectedPageId(updated[0]?.id || '');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage) {
      setError('Select a connected Facebook Page first.');
      return;
    }
    if (!message.trim() && !imageUrl.trim() && !imageFile) {
      setError('Enter post text, choose an image, or provide an image URL.');
      return;
    }

    setPublishing(true);
    setError(null);
    setStatus(null);

    const res = imageFile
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

    setPublishing(false);
    if (!res.success) {
      setError(res.error || 'Publishing failed.');
      return;
    }

    setMessage('');
    setImageUrl('');
    setImageFile(null);
    setImagePreview('');
    setStatus(`Published to ${selectedPage.name} (ID: ${res.postId || 'returned'}).`);
  };

  return (
    <div className="p-4 pt-safe space-y-5">
      <div className="flex items-center gap-2">
        <Facebook className="w-5 h-5 text-blue-600" />
        <h1 className="text-xl font-bold">Facebook Page Manager</h1>
      </div>

      <p className="text-xs text-slate-500 dark:text-zinc-400">
        Facebook Pages only (Meta Graph API {metaGraphService.getApiVersion()}). No Instagram integration. A full Facebook Login OAuth SDK flow is not bundled here; paste a Meta User Access Token from your Meta Developer app. Never put Meta App Secrets in frontend code—handle token exchange/refresh on a secure backend in production.
      </p>

      <form
        onSubmit={handleConnect}
        className="bg-white dark:bg-zinc-900 border border-blue-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
      >
        <label className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400">
          <KeyRound className="w-4 h-4" />
          <span>Meta User Access Token</span>
        </label>

        <input
          type="password"
          placeholder="Paste Meta User Access Token"
          value={userToken}
          onChange={(e) => setUserToken(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-xs font-semibold py-2.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Connecting...' : 'Connect & Load Pages'}</span>
          </button>

          <button
            type="button"
            onClick={handleDisconnectAll}
            className="inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold"
          >
            <Unplug className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      {status && (
        <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-bold">Authorized Facebook Pages ({pages.length})</h2>
        {pages.length === 0 ? (
          <p className="text-xs text-slate-400">No Facebook Pages stored yet.</p>
        ) : (
          pages.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={p.pictureUrl}
                  alt={p.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{p.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {p.category} • ID: {p.id} • Connected: {p.connectedAt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemovePage(p.id)}
                aria-label={`Remove ${p.name}`}
                className="p-2 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {pages.length > 0 && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
        >
          <h2 className="text-sm font-bold">Publish to Selected Page</h2>

          <select
            value={selectedPageId}
            onChange={(e) => setSelectedPageId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.id})
              </option>
            ))}
          </select>

          <textarea
            rows={3}
            placeholder="Text post message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 text-xs resize-none"
          />

          <div className="space-y-2">
            <label className="block text-xs font-semibold">Choose photo from phone gallery</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setImageFile(file);
                setImageUrl('');
                setImagePreview(file ? URL.createObjectURL(file) : '');
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            {imagePreview && <img src={imagePreview} alt="Selected upload preview" className="max-h-56 rounded-xl object-contain" />}
            <p className="text-[11px] text-slate-500">Image upload uses the selected original file (maximum 10 MB). Meta permissions and Page token must allow photo publishing.</p>
          </div>
          <input
            type="url"
            placeholder="Or enter an online photo URL (https://...)"
            value={imageUrl}
            onChange={(e) => { setImageUrl(e.target.value); if (e.target.value) { setImageFile(null); setImagePreview(''); } }}
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          />

          <button
            type="submit"
            disabled={publishing}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-xs font-semibold py-2.5 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish to Facebook Page'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
