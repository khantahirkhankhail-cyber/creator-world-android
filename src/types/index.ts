export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  joinedAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  isDemo?: boolean;
  caption: string;
  mediaUrl?: string;
  mediaName?: string;
  mediaType?: 'image' | 'video';
  likes: number;
  likedByMe: boolean;
  comments: PostComment[];
  createdAt: string;
  publishedToFacebook?: boolean;
  fbPostId?: string;
}

export interface PostComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PostDraft {
  id: string;
  caption: string;
  mediaUrl?: string;
  mediaName?: string;
  mediaType?: 'image' | 'video';
  savedAt: string;
}

export interface ReelItem {
  id: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  isDemo?: boolean;
  caption: string;
  audioTitle: string;
  videoUrl: string;
  likes: number;
  likedByMe: boolean;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them';
  text: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  contactName: string;
  contactUsername: string;
  contactAvatar: string;
  isDemo?: boolean;
  unread: number;
  lastMessage: string;
  lastTimestamp: string;
  messages: ChatMessage[];
}

export interface BankLedgerEntry {
  id: string;
  title: string;
  source: 'DEMO Entry' | 'Local Note';
  amount: number;
  type: 'credit' | 'debit';
  isDemo: true;
  date: string;
}

export interface FacebookPageAccount {
  id: string;
  name: string;
  category: string;
  accessToken: string;
  pictureUrl: string;
  connectedAt: string;
}

export interface AppPreferences {
  privateProfileDemo: boolean;
  pushAlertsLocal: boolean;
}
