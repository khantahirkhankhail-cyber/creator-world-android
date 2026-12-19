import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Camera,
  Edit3,
  Facebook,
  Landmark,
  Settings,
} from 'lucide-react';

import { UserProfile } from '../types';
import { storageService } from '../services/storageService';
import { contentSafetyService } from '../services/contentSafetyService';
import {
  formatTimeLabel,
  normalizeHandle,
} from '../utils/formatters';
import PostCard from '../components/PostCard';

interface ProfilePageProps {
  user: UserProfile;
  onUpdateUser: (updated: UserProfile) => void;
}

export default function ProfilePage({
  user,
  onUpdateUser,
}: ProfilePageProps) {
  const [posts, setPosts] = useState(() =>
    storageService.getPosts()
  );

  const pagesCount = storageService.getFacebookPages().length;

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(user.name);
  const [usernameInput, setUsernameInput] = useState(user.username);
  const [bioInput, setBioInput] = useState(user.bio);

  const handleAvatarChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    try {
      if (!file.type.startsWith('image/')) {
        alert('صرف تصویر منتخب کریں۔');
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        alert('پروفائل تصویر کا سائز 10 MB سے کم ہونا چاہیے۔');
        return;
      }

      const safetyResult =
        contentSafetyService.checkMedia(file);

      if (safetyResult.status !== 'approved') {
        alert(
          'پروفائل تصویر ابھی محفوظ نہیں کی جا سکتی۔ ' +
          'Family-Friendly پالیسی کے مطابق تصویر کی بصری جانچ ضروری ہے۔'
        );
        return;
      }

      alert(
        'تصویر کی جانچ مکمل ہونے کے بعد ہی اسے پروفائل پر لگایا جا سکے گا۔'
      );

    } catch (error) {
      console.error('Profile image error:', error);
      alert('تصویر منتخب کرنے میں مسئلہ پیش آیا۔');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = (
    e: React.FormEvent
  ) => {
    e.preventDefault();

    const safetyResult =
      contentSafetyService.checkText(bioInput);

    if (safetyResult.status !== 'approved') {
      alert(
        'آپ کی بائیو Creator World کی Family-Friendly پالیسی کے مطابق نہیں۔'
      );
      return;
    }

    if (!nameInput.trim()) {
      alert('اپنا نام درج کریں۔');
      return;
    }

    if (!usernameInput.trim()) {
      alert('اپنا یوزرنیم درج کریں۔');
      return;
    }

    onUpdateUser({
      ...user,
      name: nameInput.trim(),
      username: normalizeHandle(usernameInput),
      bio: bioInput.trim(),
    });

    setEditing(false);

    alert('Profile updated successfully.');
  };

  const handleToggleLike = (postId: string) => {
    const updated = posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            likedByMe: !p.likedByMe,
            likes: p.likedByMe
              ? Math.max(0, p.likes - 1)
              : p.likes + 1,
          }
        : p
    );

    setPosts(updated);
    storageService.savePosts(updated);
  };

  const handleAddComment = (
    postId: string,
    text: string
  ) => {
    const safetyResult =
      contentSafetyService.checkText(text);

    if (safetyResult.status !== 'approved') {
      alert(
        'یہ تبصرہ Family-Friendly پالیسی کے خلاف ہے۔'
      );
      return;
    }

    if (!text.trim()) return;

    const updated = posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            comments: [
              ...p.comments,
              {
                id: `c-${Date.now()}`,
                author: user.name,
                text: text.trim(),
                createdAt: formatTimeLabel(),
              },
            ],
          }
        : p
    );

    setPosts(updated);
    storageService.savePosts(updated);
  };

  return (
    <div>
      {/* Cover Photo */}
      <div className="relative h-36 bg-gradient-to-r from-rose-500 to-pink-600">
        <img
          src={user.coverUrl}
          alt="Cover"
          className="w-full h-full object-cover opacity-80"
        />

        <Link
          to="/settings"
          aria-label="Profile settings"
          className="absolute top-3 right-3 p-2 rounded-full bg-black/45 text-white backdrop-blur-md"
        >
          <Settings className="w-4 h-4" />
        </Link>
      </div>

      <div className="px-4 pb-6">

        {/* Profile Picture */}
        <div className="relative -mt-12 flex items-end justify-between">
          <div className="relative">
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white dark:ring-zinc-900 shadow-md"
            />

            <label
              aria-label="Select profile picture"
              className="absolute -bottom-1.5 -right-1.5 p-2 rounded-xl bg-rose-600 text-white shadow cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!editing) {
                setNameInput(user.name);
                setUsernameInput(user.username);
                setBioInput(user.bio);
              }

              setEditing((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
          >
            <Edit3 className="w-3.5 h-3.5" />

            <span>
              {editing ? 'Cancel' : 'Edit Profile'}
            </span>
          </button>
        </div>

        {/* Profile Information */}
        <div className="mt-3">
          <h1 className="text-xl font-bold">
            {user.name}
          </h1>

          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {user.username} • Joined {user.joinedAt}
          </p>

          {editing ? (
            <form
              onSubmit={handleSaveProfile}
              className="mt-3 space-y-2.5"
            >
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) =>
                  setNameInput(e.target.value)
                }
                placeholder="Display name"
                className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              />

              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) =>
                  setUsernameInput(e.target.value)
                }
                placeholder="@username"
                className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              />

              <textarea
                rows={2}
                value={bioInput}
                onChange={(e) =>
                  setBioInput(e.target.value)
                }
                placeholder="Bio"
                className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-2.5 text-xs"
              />

              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
              >
                Save Changes
              </button>
            </form>
          ) : (
            <p className="mt-2 text-sm text-slate-700 dark:text-zinc-300">
              {user.bio}
            </p>
          )}
        </div>

        {/* Profile Statistics */}
        <div className="mt-4 grid grid-cols-2 gap-2 p-3 rounded-2xl bg-rose-50/80 dark:bg-zinc-800/70 text-center">
          <div>
            <p className="font-bold text-base">
              {posts.length}
            </p>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Local Feed Posts
            </p>
          </div>

          <div>
            <p className="font-bold text-base">
              {pagesCount}
            </p>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Connected FB Pages
            </p>
          </div>
        </div>

        <p className="mt-1.5 text-[11px] text-slate-400">
          Social follower/following counts are not faked or pulled from external networks.
        </p>

        {/* Quick Links */}
        <div className="mt-4 grid grid-cols-3 gap-2">

          <Link
            to="/facebook"
            className="flex flex-col items-center gap-1 p-3 rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold"
          >
            <Facebook className="w-5 h-5 text-blue-600" />
            <span>FB Pages</span>
          </Link>

          <Link
            to="/bank"
            className="flex flex-col items-center gap-1 p-3 rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold"
          >
            <Landmark className="w-5 h-5 text-emerald-600" />
            <span>DEMO Bank</span>
          </Link>

          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 p-3 rounded-2xl border border-rose-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold"
          >
            <BarChart3 className="w-5 h-5 text-rose-600" />
            <span>Dashboard</span>
          </Link>

        </div>

        {/* Local Posts */}
        <h2 className="mt-6 mb-3 text-sm font-bold">
          Posts in Local Storage
        </h2>

        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserName={user.name}
              onToggleLike={handleToggleLike}
              onAddComment={handleAddComment}
            />
          ))}
        </div>

      </div>
    </div>
  );
}
