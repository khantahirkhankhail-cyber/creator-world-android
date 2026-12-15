import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkPlus,
  CheckCircle2,
  Facebook,
  FolderOpen,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';

import { PostDraft, PostItem, UserProfile } from '../types';
import { storageService } from '../services/storageService';
import { metaGraphService } from '../services/metaGraphService';
import {
  formatTimeLabel,
  readFileAsDataUrl,
} from '../utils/formatters';

interface CreatePageProps {
  user: UserProfile;
}

export default function CreatePage({ user }: CreatePageProps) {
  const navigate = useNavigate();

  const connectedPages = storageService.getFacebookPages();

  const [postMode, setPostMode] = useState<
    'text' | 'image' | 'video'
  >('text');

  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaName, setMediaName] = useState('');

  const [drafts, setDrafts] = useState<PostDraft[]>(() =>
    storageService.getDrafts()
  );

  const [publishToFb, setPublishToFb] = useState(
    connectedPages.length > 0
  );

  const [selectedPageId, setSelectedPageId] = useState(
    connectedPages[0]?.id || ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGalleryPick = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');

    if (!isVideo && !isImage) {
      setErrorMessage('Select an image or video file from your device.');
      e.target.value = '';
      return;
    }

    try {
      setErrorMessage(null);

      const dataUrl = await readFileAsDataUrl(file);

      setMediaUrl(dataUrl);
      setMediaName(file.name);
      setPostMode(isVideo ? 'video' : 'image');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to load gallery file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveDraft = () => {
    if (!caption.trim() && !mediaUrl) {
      setErrorMessage('Add text or media before saving a draft.');
      return;
    }

    const draft: PostDraft = {
      id: `draft-${Date.now()}`,
      caption: caption.trim(),
      mediaUrl: mediaUrl || undefined,
      mediaName: mediaName || undefined,
      mediaType: postMode === 'text' ? undefined : postMode,
      savedAt: formatTimeLabel(),
    };

    const updated = [draft, ...drafts];

    setDrafts(updated);
    storageService.saveDrafts(updated);

    setStatusMessage('Draft saved locally.');
    setErrorMessage(null);
  };

  const handleLoadDraft = (draft: PostDraft) => {
    setCaption(draft.caption);
    setMediaUrl(draft.mediaUrl || '');
    setMediaName(draft.mediaName || '');
    setPostMode(draft.mediaType || 'text');

    setStatusMessage('Draft loaded into editor.');
    setErrorMessage(null);
  };

  const handleDeleteDraft = (id: string) => {
    const updated = drafts.filter((d) => d.id !== id);

    setDrafts(updated);
    storageService.saveDrafts(updated);
  };

  const handlePublish = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();

    if (!caption.trim() && !mediaUrl) {
      setErrorMessage(
        'Write a caption or select media before publishing.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    let fbPostId: string | undefined;
    let publishedToFacebook = false;

    try {
      if (publishToFb) {
        const target = connectedPages.find(
          (p) => p.id === selectedPageId
        );

        if (!target || !target.accessToken) {
          throw new Error(
            'Select a connected Facebook Page with an access token.'
          );
        }

        const res = await metaGraphService.publishToPage({
          pageId: target.id,
          pageAccessToken: target.accessToken,
          message:
            caption.trim() ||
            mediaName ||
            'Post from Creator World',
          mediaUrl: mediaUrl || undefined,

          // Meta service uses photo/video terminology.
          mediaType:
            postMode === 'text'
              ? undefined
              : postMode === 'image'
                ? 'photo'
                : 'video',
        });

        if (!res.success) {
          throw new Error(
            `Facebook Graph API Error: ${res.error}`
          );
        }

        fbPostId = res.postId;
        publishedToFacebook = true;
      }

      const newPost: PostItem = {
        id: `post-${Date.now()}`,
        authorId: user.id,
        authorName: user.name,
        authorUsername: user.username,
        authorAvatar: user.avatarUrl,
        caption:
          caption.trim() ||
          mediaName ||
          'Media post',
        mediaUrl: mediaUrl || undefined,
        mediaName: mediaName || undefined,

        mediaType:
          postMode === 'text'
            ? undefined
            : postMode,

        likes: 0,
        likedByMe: false,
        comments: [],
        createdAt: formatTimeLabel(),
        publishedToFacebook,
        fbPostId,
        isDemo: false,
      };

      storageService.addPost(newPost);

      setStatusMessage(
        publishedToFacebook
          ? `Published to Facebook Page and saved to local feed.`
          : 'Saved to local feed only.'
      );

      setCaption('');
      setMediaUrl('');
      setMediaName('');
      setPostMode('text');

      setTimeout(() => {
        navigate('/');
      }, 900);

    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to publish post.';

      setErrorMessage(msg);

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 pt-safe space-y-5">

      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-rose-600 dark:text-rose-400" />
        <h1 className="text-xl font-bold">Create Post</h1>
      </div>

      <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-rose-100/80 dark:bg-zinc-800 text-xs font-semibold">

        {(['text', 'image', 'video'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setPostMode(m)}
            className={`py-2 rounded-lg capitalize transition ${
              postMode === m
                ? 'bg-white dark:bg-zinc-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            {m === 'image' ? 'Photo' : m} Post
          </button>
        ))}

      </div>

      <form onSubmit={handlePublish} className="space-y-4">

        <div className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3">

          <textarea
            rows={4}
            placeholder="Write caption..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full rounded-xl border border-rose-100 dark:border-zinc-800 bg-rose-50/40 dark:bg-zinc-950 p-3 text-sm outline-none focus:ring-2 focus:ring-rose-500 resize-none"
          />

          {postMode !== 'text' && (
            <div className="space-y-2">

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-zinc-700 bg-rose-50/60 dark:bg-zinc-800 text-xs font-semibold cursor-pointer">

                <FolderOpen className="w-4 h-4 text-rose-600" />

                <span>
                  Select {postMode === 'video' ? 'Video' : 'Photo'} from Android Gallery
                </span>

                <input
                  type="file"
                  accept={postMode === 'video' ? 'video/*' : 'image/*'}
                  onChange={handleGalleryPick}
                  className="hidden"
                />

              </label>

              {postMode === 'image' && (
                <input
                  type="url"
                  placeholder="Or paste HTTPS image URL for Facebook photo post"
                  value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                  onChange={(e) => {
                    setMediaUrl(e.target.value);
                    setMediaName('remote-image');
                  }}
                  className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              )}

            </div>
          )}

          {mediaUrl && postMode === 'image' && (
            <img
              src={mediaUrl}
              alt={mediaName || 'Selected preview'}
              className="w-full max-h-56 object-cover rounded-xl border border-rose-100 dark:border-zinc-800"
            />
          )}

          {mediaUrl && postMode === 'video' && (
            <video
              src={mediaUrl}
              controls
              playsInline
              className="w-full max-h-56 rounded-xl border border-rose-100 dark:border-zinc-800 bg-black"
            />
          )}

        </div>

        <div className="bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-500/20 rounded-2xl p-4">

          <div className="flex items-center justify-between">

            <div className="flex items-center gap-2">
              <Facebook className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-semibold">
                Publish to Facebook Page
              </span>
            </div>

            <input
              type="checkbox"
              checked={publishToFb}
              disabled={connectedPages.length === 0}
              onChange={(e) => setPublishToFb(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />

          </div>

          {connectedPages.length === 0 ? (

            <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
              No Facebook Page connected yet. Connect one in{' '}
              <button
                type="button"
                onClick={() => navigate('/facebook')}
                className="text-blue-600 dark:text-blue-400 font-semibold underline"
              >
                Facebook Page Manager
              </button>.
            </p>

          ) : (

            publishToFb && (
              <select
                value={selectedPageId}
                onChange={(e) => setSelectedPageId(e.target.value)}
                className="mt-3 w-full rounded-xl border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
              >
                {connectedPages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id})
                  </option>
                ))}
              </select>
            )

          )}

        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">

          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold py-3"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>Save Draft</span>
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-semibold py-3 shadow-md shadow-rose-500/25 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting ? 'Publishing...' : 'Publish'}
            </span>
          </button>

        </div>

      </form>

      <div className="space-y-2">

        <h2 className="text-sm font-bold">
          Saved Local Drafts ({drafts.length})
        </h2>

        {drafts.length === 0 ? (

          <p className="text-xs text-slate-400">
            No drafts saved.
          </p>

        ) : (

          drafts.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800"
            >

              <button
                type="button"
                onClick={() => handleLoadDraft(d)}
                className="text-left min-w-0 flex-1"
              >
                <p className="text-xs font-semibold truncate">
                  {d.caption || d.mediaName || 'Draft'}
                </p>

                <p className="text-[11px] text-slate-400">
                  Saved at {d.savedAt}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleDeleteDraft(d.id)}
                aria-label="Delete draft"
                className="p-1.5 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>

            </div>
          ))

        )}

      </div>

    </div>
  );
}
