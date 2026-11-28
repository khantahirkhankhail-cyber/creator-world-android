import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORAGE_DIR = path.join(__dirname, 'storage');
const USER_DATA_ROOT = path.join(STORAGE_DIR, 'user-data');
const USERS_FILE = path.join(STORAGE_DIR, 'users.json');
const SESSIONS_FILE = path.join(STORAGE_DIR, 'sessions.json');
const OAUTH_STATES_FILE = path.join(STORAGE_DIR, 'oauth-states.json');
const SECRET_KEY_FILE = path.join(STORAGE_DIR, '.server-secret');

if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });
if (!fs.existsSync(USER_DATA_ROOT)) fs.mkdirSync(USER_DATA_ROOT, { recursive: true });

// ==========================================
// ENCRYPTION KEY & AES-256-GCM TOKEN VAULT
// ==========================================
function getEncryptionKey(): Buffer {
  const envSecret = process.env.SESSION_SECRET || process.env.META_APP_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  try {
    if (fs.existsSync(SECRET_KEY_FILE)) {
      const hex = fs.readFileSync(SECRET_KEY_FILE, 'utf-8').trim();
      if (hex.length === 64) return Buffer.from(hex, 'hex');
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_KEY_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return Buffer.from(generated, 'hex');
  } catch {
    return crypto.createHash('sha256').update('creator-world-fallback-dev-key').digest();
  }
}

export function encryptSecret(plainText: string): string {
  if (!plainText) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText: string): string {
  if (!cipherText || !cipherText.includes(':')) return '';
  try {
    const [ivHex, tagHex, dataHex] = cipherText.split(':');
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch (err) {
    console.error('Token decryption failed:', err);
    return '';
  }
}

// ==========================================
// USER ACCOUNTS & SESSIONS
// ==========================================
export type PlanType = 'free' | 'vip';
export type WorkspaceMode = 'alina_private' | 'creator_standard';

export const ALINA_OWNER_EMAIL = (
  process.env.OWNER_EMAIL || 'khantahirkhankhail@gmail.com'
)
  .trim()
  .toLowerCase();

export function resolveWorkspaceForEmail(email: string): {
  workspaceMode: WorkspaceMode;
  isAlinaOwner: boolean;
} {
  const normalized = (email || '').trim().toLowerCase();
  const isOwner = Boolean(normalized && normalized === ALINA_OWNER_EMAIL);
  return {
    workspaceMode: isOwner ? 'alina_private' : 'creator_standard',
    isAlinaOwner: isOwner,
  };
}

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  handle: string;
  bio: string;
  avatarUrl?: string | null;
  workspaceMode: WorkspaceMode;
  isAlinaOwner: boolean;
  plan: PlanType;
  billingCycle: 'monthly' | 'annual' | null;
  subscriptionStatus: 'active' | 'canceled';
  subscriptionUpdatedAt?: string | null;
  createdAt: string;
}

export type PublicUserProfile = Omit<StoredUserRecord, 'passwordHash'>;

interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

interface StoredOAuthState {
  state: string;
  userId: string;
  redirectUri: string;
  createdAt: number;
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(fallback)) {
        return (Array.isArray(parsed) ? parsed : fallback) as T;
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
      return fallback;
    }
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
  }
  return fallback;
}

function writeJson(filePath: string, data: unknown): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error(`Error writing ${filePath}:`, err);
  }
}

export function sanitizeUser(user: StoredUserRecord): PublicUserProfile {
  const { passwordHash: _omit, ...safe } = user;
  const resolved = resolveWorkspaceForEmail(user.email);
  return {
    ...safe,
    workspaceMode: resolved.workspaceMode,
    isAlinaOwner: resolved.isAlinaOwner,
  };
}

export function getUserById(userId: string): PublicUserProfile | null {
  if (!userId) return null;
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const user = users.find((u) => u.id === userId);
  return user ? sanitizeUser(user) : null;
}

export function createMediaToken(userId: string, workspaceMode: WorkspaceMode): string {
  const payloadObj = {
    uid: userId,
    wm: workspaceMode,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getEncryptionKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyMediaToken(token: string | undefined | null): PublicUserProfile | null {
  if (!token || !token.includes('.')) return null;
  try {
    const [payloadB64, sigB64] = token.split('.');
    if (!payloadB64 || !sigB64) return null;
    const expectedSig = crypto
      .createHmac('sha256', getEncryptionKey())
      .update(payloadB64)
      .digest('base64url');
    const sigBuf = Buffer.from(sigB64, 'utf-8');
    const expBuf = Buffer.from(expectedSig, 'utf-8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (!parsed?.uid || !parsed?.exp || Date.now() > Number(parsed.exp)) {
      return null;
    }
    const user = getUserById(String(parsed.uid));
    if (!user || user.workspaceMode !== parsed.wm) {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getUserDataDir(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const dir = path.join(USER_DATA_ROOT, safeId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function listAllUserIds(): string[] {
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  return users.map((u) => u.id);
}

export function registerUser(params: {
  name: string;
  email: string;
  password: string;
  handle?: string;
}): { success: boolean; user?: PublicUserProfile; sessionToken?: string; message?: string } {
  const name = (params.name || '').trim();
  const email = (params.email || '').trim().toLowerCase();
  const password = params.password || '';

  if (name.length < 2) {
    return { success: false, message: 'Please enter your full name (at least 2 characters).' };
  }
  if (!email.includes('@') || !email.includes('.')) {
    return { success: false, message: 'Please provide a valid email address.' };
  }
  if (password.length < 8) {
    return { success: false, message: 'Password must be at least 8 characters long.' };
  }

  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  if (users.some((u) => u.email === email)) {
    return { success: false, message: 'An account with this email already exists. Please sign in.' };
  }

  const rawHandle = (params.handle || name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator').slice(0, 24);
  const resolvedWorkspace = resolveWorkspaceForEmail(email);
  const newUser: StoredUserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    name,
    email,
    passwordHash: hashPassword(password),
    handle: `@${rawHandle}`,
    bio: resolvedWorkspace.isAlinaOwner
      ? 'Alina Rose — Private Luxury Fashion & Heritage Editorial Brand'
      : 'Facebook Creator & Digital Storyteller on Creator World',
    avatarUrl: null,
    workspaceMode: resolvedWorkspace.workspaceMode,
    isAlinaOwner: resolvedWorkspace.isAlinaOwner,
    plan: 'free',
    billingCycle: null,
    subscriptionStatus: 'active',
    subscriptionUpdatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeJson(USERS_FILE, users);
  getUserDataDir(newUser.id);

  const sessionToken = createSession(newUser.id);
  return { success: true, user: sanitizeUser(newUser), sessionToken };
}

export function authenticateUser(params: {
  email: string;
  password: string;
}): { success: boolean; user?: PublicUserProfile; sessionToken?: string; message?: string } {
  const email = (params.email || '').trim().toLowerCase();
  const password = params.password || '';
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const user = users.find((u) => u.email === email);

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { success: false, message: 'Invalid email or password.' };
  }

  const sessionToken = createSession(user.id);
  return { success: true, user: sanitizeUser(user), sessionToken };
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const sessions = readJson<StoredSession[]>(SESSIONS_FILE, []).filter((s) => s.expiresAt > now);
  sessions.push({
    tokenHash: hashSessionToken(rawToken),
    userId,
    createdAt: now,
    expiresAt: now + 7 * 24 * 60 * 60 * 1000, // 7 days
  });
  writeJson(SESSIONS_FILE, sessions);
  return rawToken;
}

export function getUserBySessionToken(rawToken: string | undefined | null): PublicUserProfile | null {
  if (!rawToken) return null;
  const now = Date.now();
  const sessions = readJson<StoredSession[]>(SESSIONS_FILE, []);
  const tokenHash = hashSessionToken(rawToken);
  const match = sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!match) return null;

  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const user = users.find((u) => u.id === match.userId);
  return user ? sanitizeUser(user) : null;
}

export function revokeSessionToken(rawToken: string | undefined | null): void {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  const sessions = readJson<StoredSession[]>(SESSIONS_FILE, []);
  writeJson(
    SESSIONS_FILE,
    sessions.filter((s) => s.tokenHash !== tokenHash)
  );
}

export function updateUserProfile(
  userId: string,
  updates: { name?: string; handle?: string; bio?: string }
): PublicUserProfile | null {
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const nextHandle = updates.handle
    ? updates.handle.startsWith('@')
      ? updates.handle.trim()
      : `@${updates.handle.trim()}`
    : users[idx].handle;

  users[idx] = {
    ...users[idx],
    name: updates.name?.trim() || users[idx].name,
    handle: nextHandle,
    bio: updates.bio !== undefined ? updates.bio.trim() : users[idx].bio,
  };
  writeJson(USERS_FILE, users);
  return sanitizeUser(users[idx]);
}

export function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): { success: boolean; message: string } {
  if (!newPassword || newPassword.length < 8) {
    return { success: false, message: 'New password must be at least 8 characters.' };
  }
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return { success: false, message: 'User not found.' };

  if (!verifyPassword(currentPassword, users[idx].passwordHash)) {
    return { success: false, message: 'Current password is incorrect.' };
  }

  users[idx].passwordHash = hashPassword(newPassword);
  writeJson(USERS_FILE, users);
  return { success: true, message: 'Password updated securely.' };
}

export function updateUserSubscription(
  userId: string,
  plan: PlanType,
  billingCycle: 'monthly' | 'annual' | null = null
): PublicUserProfile | null {
  const users = readJson<StoredUserRecord[]>(USERS_FILE, []);
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  users[idx] = {
    ...users[idx],
    plan,
    billingCycle: plan === 'vip' ? billingCycle || 'monthly' : null,
    subscriptionStatus: 'active',
    subscriptionUpdatedAt: new Date().toISOString(),
  };
  writeJson(USERS_FILE, users);
  return sanitizeUser(users[idx]);
}

// ==========================================
// OAUTH STATE (CSRF PROTECTION)
// ==========================================
export function createOAuthState(userId: string, redirectUri: string): string {
  const state = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  const states = readJson<StoredOAuthState[]>(OAUTH_STATES_FILE, []).filter(
    (s) => now - s.createdAt < 10 * 60 * 1000
  );
  states.push({ state, userId, redirectUri, createdAt: now });
  writeJson(OAUTH_STATES_FILE, states);
  return state;
}

export function consumeOAuthState(state: string): StoredOAuthState | null {
  const now = Date.now();
  const states = readJson<StoredOAuthState[]>(OAUTH_STATES_FILE, []);
  const match = states.find((s) => s.state === state && now - s.createdAt < 10 * 60 * 1000) || null;
  writeJson(
    OAUTH_STATES_FILE,
    states.filter((s) => s.state !== state && now - s.createdAt < 10 * 60 * 1000)
  );
  return match;
}

// ==========================================
// PER-USER ENCRYPTED META FACEBOOK STORAGE
// ==========================================
export interface EncryptedFacebookPage {
  id: string;
  name: string;
  category: string;
  followers: number;
  pictureUrl?: string | null;
  tasks?: string[];
  encryptedAccessToken: string;
}

export interface StoredUserMeta {
  isConnected: boolean;
  authMethod: 'oauth' | 'token' | null;
  fbUserId?: string | null;
  fbUserName?: string | null;
  fbUserPicture?: string | null;
  encryptedUserAccessToken?: string | null;
  pages: EncryptedFacebookPage[];
  activePageId: string | null;
  tokenExpiresAt?: number | null;
  autoPublishEnabled: boolean;
  grantedScopes: string[];
  lastWebhookPing: string;
}

function getUserMetaPath(userId: string): string {
  return path.join(getUserDataDir(userId), 'meta.json');
}

export function getUserMetaRaw(userId: string): StoredUserMeta {
  return readJson<StoredUserMeta>(getUserMetaPath(userId), {
    isConnected: false,
    authMethod: null,
    fbUserId: null,
    fbUserName: null,
    fbUserPicture: null,
    encryptedUserAccessToken: null,
    pages: [],
    activePageId: null,
    tokenExpiresAt: null,
    autoPublishEnabled: false,
    grantedScopes: [],
    lastWebhookPing: 'Not connected',
  });
}

export function getUserMetaSanitized(userId: string, oauthConfigured: boolean) {
  const raw = getUserMetaRaw(userId);
  const activePage = raw.pages.find((p) => p.id === raw.activePageId) || raw.pages[0] || null;
  const daysLeft = raw.tokenExpiresAt
    ? Math.max(0, Math.ceil((raw.tokenExpiresAt - Date.now()) / (24 * 60 * 60 * 1000)))
    : raw.isConnected
    ? 59
    : 0;

  const expectedScopes = [
    { name: 'Public Profile', scope: 'public_profile' },
    { name: 'List Authorized Pages', scope: 'pages_show_list' },
    { name: 'Manage & Publish Facebook Page Posts', scope: 'pages_manage_posts' },
    { name: 'Read Facebook Page Engagement', scope: 'pages_read_engagement' },
    { name: 'Read Page Insights & Analytics', scope: 'read_insights' },
  ];

  return {
    isConnected: raw.isConnected && Boolean(activePage),
    oauthConfigured,
    authMethod: raw.authMethod,
    fbUserId: raw.fbUserId || null,
    fbUserName: raw.fbUserName || null,
    fbUserPicture: raw.fbUserPicture || null,
    // NEVER return encryptedAccessToken or plain tokens to frontend!
    pages: raw.pages.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      followers: p.followers,
      pictureUrl: p.pictureUrl || null,
      tasks: p.tasks || [],
      isActive: activePage ? p.id === activePage.id : false,
    })),
    activePageId: activePage ? activePage.id : null,
    pageId: activePage ? activePage.id : '',
    pageName: activePage ? activePage.name : 'No Facebook Page Connected',
    pageCategory: activePage ? activePage.category : 'Connect via Meta Facebook Login',
    pageFollowers: activePage ? activePage.followers : 0,
    pagePictureUrl: activePage?.pictureUrl || null,
    tokenExpiresInDays: daysLeft,
    authProtocol: 'OAuth 2.0 (Official Meta Graph API v21.0)',
    autoPublishEnabled: raw.autoPublishEnabled,
    permissions: expectedScopes.map((s) => ({
      ...s,
      granted: raw.isConnected
        ? raw.grantedScopes.length === 0 || raw.grantedScopes.includes(s.scope)
        : false,
    })),
    lastWebhookPing: raw.lastWebhookPing,
  };
}

export function saveUserMetaConnection(
  userId: string,
  payload: {
    authMethod: 'oauth' | 'token';
    fbUserId?: string | null;
    fbUserName?: string | null;
    fbUserPicture?: string | null;
    userAccessToken?: string | null;
    pages: {
      id: string;
      name: string;
      category: string;
      followers: number;
      pictureUrl?: string | null;
      tasks?: string[];
      accessToken: string;
    }[];
    grantedScopes?: string[];
    expiresInSeconds?: number;
  }
) {
  const existing = getUserMetaRaw(userId);
  const encryptedPages: EncryptedFacebookPage[] = payload.pages.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category || 'Creator Page',
    followers: Number(p.followers) || 0,
    pictureUrl: p.pictureUrl || null,
    tasks: p.tasks || [],
    encryptedAccessToken: encryptSecret(p.accessToken),
  }));

  const nextActiveId =
    encryptedPages.find((p) => p.id === existing.activePageId)?.id ||
    encryptedPages[0]?.id ||
    null;

  const nextMeta: StoredUserMeta = {
    isConnected: encryptedPages.length > 0,
    authMethod: payload.authMethod,
    fbUserId: payload.fbUserId || null,
    fbUserName: payload.fbUserName || null,
    fbUserPicture: payload.fbUserPicture || null,
    encryptedUserAccessToken: payload.userAccessToken ? encryptSecret(payload.userAccessToken) : null,
    pages: encryptedPages,
    activePageId: nextActiveId,
    tokenExpiresAt: payload.expiresInSeconds
      ? Date.now() + payload.expiresInSeconds * 1000
      : Date.now() + 60 * 24 * 60 * 60 * 1000,
    autoPublishEnabled: existing.autoPublishEnabled,
    grantedScopes: payload.grantedScopes || [
      'public_profile',
      'pages_show_list',
      'pages_read_engagement',
      'pages_manage_posts',
      'read_insights',
    ],
    lastWebhookPing: `Verified ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
  };

  writeJson(getUserMetaPath(userId), nextMeta);
  return nextMeta;
}

export function getActivePageCredentials(userId: string, requestedPageId?: string): {
  pageId: string;
  pageName: string;
  accessToken: string;
} | null {
  const raw = getUserMetaRaw(userId);
  if (!raw.isConnected || raw.pages.length === 0) return null;
  const page = requestedPageId
    ? raw.pages.find((p) => p.id === requestedPageId)
    : raw.pages.find((p) => p.id === raw.activePageId) || raw.pages[0];
  if (!page) return null;
  const accessToken = decryptSecret(page.encryptedAccessToken);
  if (!accessToken) return null;
  return { pageId: page.id, pageName: page.name, accessToken };
}

export function selectUserActivePage(userId: string, pageId: string): boolean {
  const raw = getUserMetaRaw(userId);
  if (!raw.pages.some((p) => p.id === pageId)) return false;
  raw.activePageId = pageId;
  writeJson(getUserMetaPath(userId), raw);
  return true;
}

export function setUserAutoPublish(userId: string, enabled: boolean): boolean {
  const raw = getUserMetaRaw(userId);
  raw.autoPublishEnabled = enabled;
  writeJson(getUserMetaPath(userId), raw);
  return raw.autoPublishEnabled;
}

export function disconnectUserMeta(userId: string): void {
  writeJson(getUserMetaPath(userId), {
    isConnected: false,
    authMethod: null,
    fbUserId: null,
    fbUserName: null,
    fbUserPicture: null,
    encryptedUserAccessToken: null,
    pages: [],
    activePageId: null,
    tokenExpiresAt: null,
    autoPublishEnabled: false,
    grantedScopes: [],
    lastWebhookPing: 'Disconnected',
  });
}

// ==========================================
// PER-USER PUBLISH LOGS
// ==========================================
export interface StoredPublishLog {
  id: string;
  contentType: 'photo' | 'text_post' | 'reel' | 'story';
  contentId: string;
  pageId: string;
  pageName: string;
  title: string;
  status: 'published' | 'failed' | 'scheduled';
  fbPostId?: string | null;
  permalink?: string | null;
  errorMessage?: string | null;
  timestamp: string;
}

function getUserPublishLogsPath(userId: string): string {
  return path.join(getUserDataDir(userId), 'publish-logs.json');
}

export function getUserPublishLogs(userId: string): StoredPublishLog[] {
  return readJson<StoredPublishLog[]>(getUserPublishLogsPath(userId), []);
}

export function addUserPublishLog(
  userId: string,
  entry: Omit<StoredPublishLog, 'id' | 'timestamp'>
): StoredPublishLog {
  const logs = getUserPublishLogs(userId);
  const created: StoredPublishLog = {
    ...entry,
    id: `pub_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
  };
  writeJson(getUserPublishLogsPath(userId), [created, ...logs].slice(0, 150));
  return created;
}
