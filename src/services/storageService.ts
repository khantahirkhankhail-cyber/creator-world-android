import {
  AppPreferences,
  BankLedgerEntry,
  Conversation,
  FacebookPageAccount,
  PostDraft,
  PostItem,
  ReelItem,
  ThemeMode,
  UserProfile,
} from '../types';

const KEYS = {
  USER: 'cw_v3_user',
  THEME: 'cw_v3_theme',
  POSTS: 'cw_v3_posts',
  DRAFTS: 'cw_v3_drafts',
  REELS: 'cw_v3_reels',
  CHATS: 'cw_v3_chats',
  BANK: 'cw_v3_bank',
  FB_PAGES: 'cw_v3_fb_pages',
  FB_TOKEN: 'cw_v3_fb_token',
  PREFS: 'cw_v3_prefs',
};

const DEMO_POSTS: PostItem[] = [
  {
    id: 'demo-post-1',
    authorId: 'demo-alina',
    authorName: 'Alina Rose',
    authorUsername: '@alinarose.official',
    authorAvatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    isDemo: true,
    caption: 'DEMO POST: Sample photo card layout for Facebook Page publishing preview.',
    mediaUrl:
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80',
    mediaName: 'demo-studio.jpg',
    mediaType: 'image',
    likes: 0,
    likedByMe: false,
    comments: [
      {
        id: 'demo-c-1',
        author: 'DEMO Reviewer',
        text: 'DEMO comment stored locally.',
        createdAt: 'DEMO',
      },
    ],
    createdAt: 'DEMO',
    publishedToFacebook: false,
  },
];

const DEMO_REELS: ReelItem[] = [
  {
    id: 'demo-reel-1',
    authorName: 'Alina Rose',
    authorUsername: '@alinarose.official',
    authorAvatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    isDemo: true,
    caption: 'DEMO REEL: Select a local video file from your device or test this sample clip.',
    audioTitle: 'DEMO Clip',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    likes: 0,
    likedByMe: false,
  },
];

const DEMO_CHATS: Conversation[] = [
  {
    id: 'demo-chat-1',
    contactName: 'Local Demo Thread',
    contactUsername: '@demo.inbox',
    contactAvatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    isDemo: true,
    unread: 1,
    lastMessage: 'DEMO: Local messages only — no backend messaging server connected.',
    lastTimestamp: 'DEMO',
    messages: [
      {
        id: 'demo-m-1',
        sender: 'them',
        text: 'DEMO: Messages typed here are saved locally on this device only.',
        timestamp: 'DEMO',
      },
    ],
  },
];

const DEMO_LEDGER: BankLedgerEntry[] = [
  {
    id: 'demo-tx-1',
    title: 'DEMO Coin / Reward Sample Entry (Not Real Money)',
    source: 'DEMO Entry',
    amount: 0,
    type: 'credit',
    isDemo: true,
    date: 'DEMO',
  },
];

const DEFAULT_PREFS: AppPreferences = {
  privateProfileDemo: false,
  pushAlertsLocal: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

export const storageService = {
  getTheme(): ThemeMode {
    const saved = localStorage.getItem(KEYS.THEME);
    return saved === 'dark' ? 'dark' : 'light';
  },

  setTheme(theme: ThemeMode): void {
    localStorage.setItem(KEYS.THEME, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },

  getUser(): UserProfile | null {
    return readJson<UserProfile | null>(KEYS.USER, null);
  },

  setUser(user: UserProfile): void {
    writeJson(KEYS.USER, user);
  },

  clearUser(): void {
    localStorage.removeItem(KEYS.USER);
  },

  getPosts(): PostItem[] {
    return readJson<PostItem[]>(KEYS.POSTS, DEMO_POSTS);
  },

  savePosts(posts: PostItem[]): void {
    writeJson(KEYS.POSTS, posts);
  },

  addPost(post: PostItem): PostItem[] {
    const updated = [post, ...this.getPosts()];
    this.savePosts(updated);
    return updated;
  },

  getDrafts(): PostDraft[] {
    return readJson<PostDraft[]>(KEYS.DRAFTS, []);
  },

  saveDrafts(drafts: PostDraft[]): void {
    writeJson(KEYS.DRAFTS, drafts);
  },

  getReels(): ReelItem[] {
    return readJson<ReelItem[]>(KEYS.REELS, DEMO_REELS);
  },

  saveReels(reels: ReelItem[]): void {
    writeJson(KEYS.REELS, reels);
  },

  getConversations(): Conversation[] {
    return readJson<Conversation[]>(KEYS.CHATS, DEMO_CHATS);
  },

  saveConversations(conversations: Conversation[]): void {
    writeJson(KEYS.CHATS, conversations);
  },

  getLedgerEntries(): BankLedgerEntry[] {
    return readJson<BankLedgerEntry[]>(KEYS.BANK, DEMO_LEDGER);
  },

  saveLedgerEntries(entries: BankLedgerEntry[]): void {
    writeJson(KEYS.BANK, entries);
  },

  getFacebookPages(): FacebookPageAccount[] {
    return readJson<FacebookPageAccount[]>(KEYS.FB_PAGES, []);
  },

  saveFacebookPages(pages: FacebookPageAccount[]): void {
    writeJson(KEYS.FB_PAGES, pages);
  },

  getFacebookUserToken(): string {
    return localStorage.getItem(KEYS.FB_TOKEN) || '';
  },

  setFacebookUserToken(token: string): void {
    localStorage.setItem(KEYS.FB_TOKEN, token);
  },

  getPreferences(): AppPreferences {
    return readJson<AppPreferences>(KEYS.PREFS, DEFAULT_PREFS);
  },

  savePreferences(prefs: AppPreferences): void {
    writeJson(KEYS.PREFS, prefs);
  },
};
