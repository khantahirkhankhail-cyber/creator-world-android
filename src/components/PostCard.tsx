import React, { useState } from 'react';
import { Globe, Heart, MessageSquare, Share2, Trash2 } from 'lucide-react';
import { PostItem } from '../types';
import { formatTimeLabel } from '../utils/formatters';

interface PostCardProps {
  post: PostItem;
  currentUserName: string;
  canDelete?: boolean;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDelete?: (postId: string) => void;
}

export default function PostCard({
  post,
  currentUserName,
  canDelete = false,
  onToggleLike,
  onAddComment,
  onDelete,
}: PostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [shareNote, setShareNote] = useState<string | null>(null);

  const handleShare = async () => {
    const textToCopy = post.caption;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        setShareNote('Copied');
      } else {
        setShareNote('Ready');
      }
    } catch {
      setShareNote('Unavailable');
    }
    setTimeout(() => setShareNote(null), 1600);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(post.id, commentText.trim());
    setCommentText('');
  };

  return (
    <article className="bg-white dark:bg-zinc-900 border border-rose-100/90 dark:border-zinc-800 rounded-2xl p-4 shadow-xs transition">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={post.authorAvatar}
            alt={post.authorName}
            className="w-10 h-10 rounded-full object-cover ring-2 ring-rose-200 dark:ring-rose-500/30 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                {post.authorName}
              </h3>
              {post.isDemo && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                  DEMO
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <span className="truncate">{post.authorUsername}</span>
              <span>•</span>
              <span>{post.createdAt}</span>
              {post.publishedToFacebook && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 font-medium">
                    <Globe className="w-3 h-3" /> FB
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {canDelete && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(post.id)}
            aria-label="Delete post"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-zinc-800 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-zinc-200 whitespace-pre-line">
        {post.caption}
      </p>

      {post.mediaUrl && post.mediaType === 'video' && (
        <div className="mt-3 overflow-hidden rounded-xl border border-rose-100 dark:border-zinc-800 bg-black">
          <video
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-80 object-contain"
          />
        </div>
      )}

      {post.mediaUrl && post.mediaType !== 'video' && (
        <div className="mt-3 overflow-hidden rounded-xl border border-rose-100 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-800">
          <img
            src={post.mediaUrl}
            alt={post.mediaName || 'Post attachment'}
            className="w-full max-h-80 object-cover"
            loading="lazy"
          />
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-rose-100/70 dark:border-zinc-800 flex items-center gap-5 text-xs text-slate-600 dark:text-zinc-400">
        <button
          type="button"
          onClick={() => onToggleLike(post.id)}
          className={`inline-flex items-center gap-1.5 font-medium transition ${
            post.likedByMe
              ? 'text-rose-600 dark:text-rose-400'
              : 'hover:text-rose-600 dark:hover:text-rose-400'
          }`}
        >
          <Heart
            className={`w-4 h-4 ${post.likedByMe ? 'fill-rose-600 dark:fill-rose-400' : ''}`}
          />
          <span>{post.likes}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition"
        >
          <MessageSquare className="w-4 h-4" />
          <span>{post.comments.length}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition"
        >
          <Share2 className="w-4 h-4" />
          <span>{shareNote || 'Copy'}</span>
        </button>
      </div>

      {showComments && (
        <div className="mt-3 pt-3 border-t border-rose-100/70 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Local Comments (DEMO / Device Only)</span>
            <span>{formatTimeLabel()}</span>
          </div>

          {post.comments.length === 0 ? (
            <p className="text-xs text-slate-400">No comments yet.</p>
          ) : (
            <div className="space-y-1.5">
              {post.comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-rose-50/60 dark:bg-zinc-800/70 px-3 py-2 text-xs"
                >
                  <span className="font-semibold">{c.author}: </span>
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex gap-2">
            <input
              type="text"
              placeholder={`Comment as ${currentUserName}...`}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="flex-1 rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-rose-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Post
            </button>
          </form>
        </div>
      )}
    </article>
  );
      }
      
