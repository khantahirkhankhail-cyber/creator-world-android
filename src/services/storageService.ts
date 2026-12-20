import type {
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
};

const DEFAULT_PREFERENCES: AppPreferences = {
  privateProfileDemo: false,
  pushAlertsLocal: true,
};

const readJson = <T>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('Storage error:', error);
  }
};

const getUserId = (): string | null => {
  const user = readJson<UserProfile | null>(KEYS.USER, null);
  return user?.id || null;
};

const userKey = (name: string): string => {
  const userId = getUserId();

  if (!userId) return '';

  return `cw_v3_${name}_${encodeURIComponent(userId)}`;
};

const readUserData = <T>(name: string, fallback: T): T => {
  const key = userKey(name);

  if (!key) return fallback;

  return readJson<T>(key, fallback);
};

const saveUserData = <T>(name: string, value: T): void => {
  const key = userKey(name);

  if (!key) return;

  writeJson(key, value);
};

export const storageService = {
  // Theme
  getTheme(): ThemeMode {
    return readJson<ThemeMode>(KEYS.THEME, 'light');
  },

  setTheme(theme: ThemeMode): void {
    writeJson(KEYS.THEME, theme);
  },

  // User account
  getUser(): UserProfile | null {
    return readJson<UserProfile | null>(KEYS.USER, null);
  },

  setUser(user: UserProfile): void {
    writeJson(KEYS.USER, user);
  },

  clearUser(): void {
    localStorage.removeItem(KEYS.USER);
  },

  // Posts
  getPosts(): PostItem[] {
    return readUserData<PostItem[]>('posts', []);
  },

  savePosts(posts: PostItem[]): void {
    saveUserData('posts', posts);
  },

  addPost(post: PostItem): void {
    const posts = this.getPosts();
    this.savePosts([post, ...posts]);
  },

  // Drafts
  getDrafts(): PostDraft[] {
    return readUserData<PostDraft[]>('drafts', []);
  },

  saveDrafts(drafts: PostDraft[]): void {
    saveUserData('drafts', drafts);
  },

  // Reels
  getReels(): ReelItem[] {
    return readUserData<ReelItem[]>('reels', []);
  },

  saveReels(reels: ReelItem[]): void {
    saveUserData('reels', reels);
  },

  // Conversations
  getConversations(): Conversation[] {
    return readUserData<Conversation[]>('chats', []);
  },

  saveConversations(conversations: Conversation[]): void {
    saveUserData('chats', conversations);
  },

  // Creator Bank
  getLedgerEntries(): BankLedgerEntry[] {
    return readUserData<BankLedgerEntry[]>('bank', []);
  },

  saveLedgerEntries(entries: BankLedgerEntry[]): void {
    saveUserData('bank', entries);
  },

  // Facebook Pages
  getFacebookPages(): FacebookPageAccount[] {
    return readUserData<FacebookPageAccount[]>('fb_pages', []);
  },

  saveFacebookPages(pages: FacebookPageAccount[]): void {
    saveUserData('fb_pages', pages);
  },

  // Facebook User Token
  getFacebookUserToken(): string | null {
    return readUserData<string | null>('fb_token', null);
  },

  setFacebookUserToken(token: string): void {
    saveUserData('fb_token', token);
  },

  // Preferences
  getPreferences(): AppPreferences {
    return readUserData<AppPreferences>(
      'prefs',
      DEFAULT_PREFERENCES
    );
  },

  savePreferences(preferences: AppPreferences): void {
    saveUserData('prefs', preferences);
  },
};
