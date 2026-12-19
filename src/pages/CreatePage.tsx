import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Facebook,
  Image as ImageIcon,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';

import { PostDraft, PostItem, UserProfile } from '../types';
import { storageService } from '../services/storageService';
import { metaGraphService } from '../services/metaGraphService';
import { contentSafetyService } from '../services/contentSafetyService';
import { readFileAsDataUrl } from '../utils/formatters';

interface CreatePageProps {
  user: UserProfile;
}

type PostMode = 'text' | 'image' | 'video';

export default function CreatePage({ user }: CreatePageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [postMode, setPostMode] = useState<PostMode>('text');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaName, setMediaName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [publishToFb, setPublishToFb] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState('');

  const [pages] = useState(() => storageService.getFacebookPages());

  const [drafts, setDrafts] = useState<PostDraft[]>(() =>
    storageService.getDrafts()
  );

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const resetForm = () => {
    setPostMode('text');
    setCaption('');
    setMediaUrl('');
    setMediaName('');
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Select image or video
  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');
    setMessage('');

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      setError('Please select an image or video file.');
      event.target.value = '';
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('File size must be less than 50 MB.');
      event.target.value = '';
      return;
    }

    const safetyResult = contentSafetyService.checkMedia(file);

    if (safetyResult.status === 'blocked') {
      setError(safetyResult.message);
      event.target.value = '';
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);

      setMediaUrl(dataUrl);
      setMediaName(file.name);
      setSelectedFile(file);
      setPostMode(isImage ? 'image' : 'video');

      if (safetyResult.status === 'review_required') {
        setMessage(
          'Media selected. Visual safety verification is still required before publishing.'
        );
      }
    } catch {
      setError('Could not read this file. Please try another file.');
      event.target.value = '';
    }
  };

  // Save draft locally
  const saveDraft = () => {
    setError('');
    setMessage('');

    if (!caption.trim() && !mediaUrl) {
      setError('Please write something or select a media file.');
      return;
    }

    const textSafety = contentSafetyService.checkText(caption);

    if (textSafety.status === 'blocked') {
      setError(textSafety.message);
      return;
    }

    const draft: PostDraft = {
      id: `draft-${Date.now()}`,
      caption: caption.trim(),
      mediaUrl: mediaUrl || undefined,
      mediaName: mediaName || undefined,
      mediaType: postMode === 'text' ? undefined : postMode,
      savedAt: new Date().toISOString(),
    };

    const updated = [draft, ...storageService.getDrafts()];

    storageService.saveDrafts(updated);
    setDrafts(updated);

    setMessage('Draft saved on this device. It has not been published.');
  };

  // Load draft
  const loadDraft = (draft: PostDraft) => {
    setCaption(draft.caption);
    setMediaUrl(draft.mediaUrl || '');
    setMediaName(draft.mediaName || '');
    setPostMode(draft.mediaType || 'text');
    setSelectedFile(null);

    setMessage('Draft loaded. Media requires safety verification before publishing.');
    setError('');
  };

  // Delete draft
  const deleteDraft = (id: string) => {
    const updated = drafts.filter((draft) => draft.id !== id);

    storageService.saveDrafts(updated);
    setDrafts(updated);

    setMessage('Draft deleted.');
    setError('');
  };

  // Publish post
  const handlePublish = async () => {
    setError('');
    setMessage('');

    if (!caption.trim() && !mediaUrl) {
      setError('Please write a caption or select media.');
      return;
    }

    // Check text safety
    const textSafety = contentSafetyService.checkText(caption);

    if (textSafety.status === 'blocked') {
      setError(textSafety.message);
      return;
    }

    // Block media until visual moderation is implemented
    if (mediaUrl || selectedFile) {
      setError(
        'تصویر یا ویڈیو ابھی بصری جانچ سے منظور نہیں ہوئی۔ Family-Friendly منظوری کے بغیر اسے Publish نہیں کیا جا سکتا۔'
      );
      return;
    }

    if (publishToFb && !selectedPageId) {
      setError('Please select a Facebook Page first.');
      return;
    }

    setLoading(true);

    try {
      let facebookPostId: string | undefined;

      if (publishToFb) {
        const page = pages.find(
          (item) => item.id === selectedPageId
        );

        if (!page) {
          setError('Selected Facebook Page was not found.');
          return;
        }

        const result = await metaGraphService.publishToPage({
          pageId: page.id,
          pageAccessToken: page.accessToken,
          message: caption.trim(),
        });

        if (!result.success) {
          setError(result.error || 'Facebook publishing failed.');
          return;
        }

        facebookPostId = result.postId;
      }

      const newPost: PostItem = {
        id: `post-${Date.now()}`,
        authorId: user.id,
        authorName: user.name,
        authorUsername: user.username,
        authorAvatar: user.avatarUrl,
        caption: caption.trim(),
        likes: 0,
        likedByMe: false,
        comments: [],
        createdAt: new Date().toISOString(),
        publishedToFacebook: publishToFb,
        fbPostId: facebookPostId,
      };

      storageService.addPost(newPost);

      setMessage(
        publishToFb
          ? 'Successfully published to Facebook and saved locally.'
          : 'Text post saved locally. It was not published to Facebook.'
      );

      resetForm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 pb-24">

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Create Post
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Create family-friendly content and manage Facebook Page posts.
        </p>
      </div>

      {message && (
        <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          <CheckCircle2 size={18} />

          <span>{message}</span>

          <button
            onClick={() => setMessage('')}
            className="ml-auto"
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

        <div className="mb-4 flex flex-wrap gap-2">

          <button
            onClick={() => setPostMode('text')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              postMode === 'text'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            Text
          </button>

          <button
            onClick={() => setPostMode('image')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              postMode === 'image'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <ImageIcon size={16} />
            Photo
          </button>

          <button
            onClick={() => setPostMode('video')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              postMode === 'video'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Video size={16} />
            Video
          </button>

        </div>

        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Caption
        </label>

        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="What would you like to share?"
          rows={5}
          className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-400"
        />

        {postMode !== 'text' && (
          <div className="mt-4 space-y-3">

            <input
              ref={fileInputRef}
              type="file"
              accept={postMode === 'image' ? 'image/*' : 'video/*'}
              onChange={handleFileSelect}
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-rose-300 bg-rose-50 p-5 text-sm font-semibold text-rose-700"
            >
              {postMode === 'image' ? (
                <ImageIcon size={20} />
              ) : (
                <Video size={20} />
              )}

              Choose {postMode === 'image' ? 'Photo' : 'Video'} from Gallery
            </button>

            {mediaName && (
              <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm">

                <span className="truncate">
                  {mediaName}
                </span>

                <button
                  onClick={() => {
                    setMediaUrl('');
                    setMediaName('');
                    setSelectedFile(null);

                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                    }
                  }}
                  className="ml-2 text-red-600"
                  aria-label="Remove media"
                >
                  <Trash2 size={18} />
                </button>

              </div>
            )}

            {mediaUrl && postMode === 'image' && (
              <img
                src={mediaUrl}
                alt="Selected preview"
                className="max-h-80 w-full rounded-xl object-contain"
              />
            )}

            {mediaUrl && postMode === 'video' && (
              <video
                src={mediaUrl}
                controls
                className="max-h-80 w-full rounded-xl bg-black"
              />
            )}

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Or use a public image/video URL
              </label>

              <input
                type="url"
                value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                onChange={(event) => {
                  setMediaUrl(event.target.value);
                  setMediaName('');
                  setSelectedFile(null);
                }}
                placeholder="https://example.com/media"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-400"
              />

              <p className="mt-1 text-xs text-slate-500">
                External media also requires safety verification before publishing.
              </p>
            </div>

          </div>
        )}

        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">

          <label className="flex cursor-pointer items-center gap-3">

            <input
              type="checkbox"
              checked={publishToFb}
              onChange={(event) => setPublishToFb(event.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />

            <Facebook className="text-blue-600" size={20} />

            <span className="text-sm font-semibold text-slate-800">
              Publish to Facebook Page
            </span>

          </label>

          {publishToFb && (
            <div className="mt-3">

              <label className="mb-2 block text-sm font-medium text-slate-700">
                Select Facebook Page
              </label>

              {pages.length > 0 ? (
                <select
                  value={selectedPageId}
                  onChange={(event) =>
                    setSelectedPageId(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                >
                  <option value="">Choose a Page</option>

                  {pages.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.name}
                    </option>
                  ))}

                </select>
              ) : (
                <p className="text-sm text-red-600">
                  No Facebook Page connected. Connect a Page first.
                </p>
              )}

            </div>
          )}

        </div>

        <div className="mt-5 flex flex-wrap gap-3">

          <button
            onClick={saveDraft}
            disabled={loading}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            <BookmarkPlus size={18} />
            Save Draft
          </button>

          <button
            onClick={handlePublish}
            disabled={loading}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Send size={18} />

            {loading ? 'Please wait...' : 'Create Post'}
          </button>

        </div>

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Saved Drafts ({drafts.length})
        </h2>

        {drafts.length === 0 ? (
          <p className="text-sm text-slate-500">
            No drafts saved yet.
          </p>
        ) : (
          <div className="space-y-3">

            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
              >

                <div className="min-w-0 flex-1">

                  <p className="truncate text-sm font-semibold text-slate-800">
                    {draft.caption || draft.mediaName || 'Media draft'}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {draft.mediaType || 'Text'} ·{' '}
                    {new Date(draft.savedAt).toLocaleString()}
                  </p>

                </div>

                <button
                  onClick={() => loadDraft(draft)}
                  className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                >
                  Open
                </button>

                <button
                  onClick={() => deleteDraft(draft.id)}
                  className="rounded-lg p-2 text-red-600"
                  aria-label="Delete draft"
                >
                  <Trash2 size={17} />
                </button>

              </div>
            ))}

          </div>
        )}

      </div>

    </div>
  );
}
