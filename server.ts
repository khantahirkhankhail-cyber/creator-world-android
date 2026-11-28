import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  ensureLegacyBackupsAndPrivateVault,
  getPrivateAlinaAssetPath,
  claimLegacyAlinaDataForOwner,
  getDailyPhotos,
  saveSlotPhoto,
  updateSlotLookDetails,
  updateSlotPhotoDirect,
  deleteSlotPhoto,
  getAvailableDates,
  updateSlotCaption,
  getWorkspaceConfig,
  saveWorkspaceReferencePhoto,
  saveWorkspaceConsistencyLock,
  getDailyPosts,
  updateTextPost,
  getDailyStories,
  updateStory,
  updateScheduleItem,
  getDailyReels,
  saveReelVideo,
  deleteReelVideo,
  updateReelMetadata,
  readReelUploadReports,
  addReelUploadReport,
} from './serverStorage.ts';
import {
  registerUser,
  authenticateUser,
  getUserById,
  getUserBySessionToken,
  createMediaToken,
  verifyMediaToken,
  revokeSessionToken,
  updateUserProfile,
  changeUserPassword,
  updateUserSubscription,
  createOAuthState,
  consumeOAuthState,
  getUserMetaRaw,
  getUserMetaSanitized,
  saveUserMetaConnection,
  getActivePageCredentials,
  selectUserActivePage,
  setUserAutoPublish,
  disconnectUserMeta,
  getUserPublishLogs,
  addUserPublishLog,
  listAllUserIds,
  PublicUserProfile,
} from './serverUsers.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'cw_session';

// Ensure untouched backups & private Alina vault are initialized immediately on boot
ensureLegacyBackupsAndPrivateVault();

app.set('trust proxy', 1);

// Allow official Creator World Android Capacitor WebView origins + local dev origins
const ALLOWED_NATIVE_ORIGINS = new Set([
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const appOrigin = process.env.APP_URL ? process.env.APP_URL.replace(/\/+$/, '') : '';
  if (origin && (ALLOWED_NATIVE_ORIGINS.has(origin) || (appOrigin && origin === appOrigin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
});

app.use(express.json({ limit: '65mb' }));
app.use(express.urlencoded({ extended: true, limit: '65mb' }));

app.get('/api/health', (_req, res) => {
  return res.json({
    success: true,
    ok: true,
    app: 'Creator World',
    timestamp: new Date().toISOString(),
  });
});

app.get('/downloads/creator-world-debug.apk', (_req, res) => {
  const apkPath = path.join(__dirname, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({
      success: false,
      message: 'Debug APK has not been built yet.',
    });
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  return res.download(apkPath, 'creator-world-debug.apk');
});

app.get('/downloads/creator-world-source.zip', (_req, res) => {
  const zipPath = path.join(__dirname, 'exports', 'creator-world-source.zip');
  if (!fs.existsSync(zipPath)) {
    return res.status(404).json({
      success: false,
      message: 'Source export archive has not been generated yet.',
    });
  }
  res.setHeader('Content-Type', 'application/zip');
  return res.download(zipPath, 'creator-world-source.zip');
});

interface AuthenticatedRequest extends Request {
  user?: PublicUserProfile;
  sessionToken?: string;
}

// ==========================================
// HELPERS: COOKIES, AUTH & APP URL
// ==========================================
function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    if (k) result[k] = v;
  }
  return result;
}

function getSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isHttpsRequest(req: Request): boolean {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
  });
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = getSessionToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in to Creator World.',
    });
  }
  req.user = user;
  req.sessionToken = token || undefined;
  return next();
}

function requireAlinaOwner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user?.isAlinaOwner || req.user.workspaceMode !== 'alina_private') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Alina Rose is a private exclusive workspace accessible only to the owner account.',
    });
  }
  return next();
}

function resolveMediaViewer(req: Request): PublicUserProfile | null {
  const token = getSessionToken(req);
  if (token) {
    const user = getUserBySessionToken(token);
    if (user) return user;
  }
  const mt = typeof req.query.mt === 'string' ? req.query.mt : null;
  if (mt) {
    return verifyMediaToken(mt);
  }
  return null;
}

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

// Strictly block direct unauthenticated or cross-user access to legacy static Alina images
app.use('/src/assets/images', (req, res) => {
  const viewer = resolveMediaViewer(req);
  if (!viewer) {
    return res.status(401).json({ success: false, message: 'Authentication required to access private media.' });
  }
  if (!viewer.isAlinaOwner || viewer.workspaceMode !== 'alina_private') {
    return res.status(403).json({ success: false, message: 'Forbidden: Private Alina Rose media cannot be accessed by other users.' });
  }
  const filePath = getPrivateAlinaAssetPath(path.basename(req.path));
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Private media file not found.' });
  }
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
});

// Exclusive owner-only private Alina Rose media endpoint
app.get('/api/private-alina/media/:filename', (req, res) => {
  const viewer = resolveMediaViewer(req);
  if (!viewer) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (!viewer.isAlinaOwner || viewer.workspaceMode !== 'alina_private') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Alina Rose media is strictly restricted to the exclusive owner account.',
    });
  }
  const filePath = getPrivateAlinaAssetPath(req.params.filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Asset not found.' });
  }
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
});

// Protected per-user uploads route: users can ONLY access their own /uploads/<userId>/ folder
app.get('/uploads/:userScope/:filename', (req, res) => {
  const viewer = resolveMediaViewer(req);
  if (!viewer) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required to access uploaded media.',
    });
  }
  const safeViewerId = viewer.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const requestedScope = path.basename(req.params.userScope || '');
  const safeFilename = path.basename(req.params.filename || '');

  if (!requestedScope || requestedScope !== safeViewerId) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You do not have permission to access another user’s media files.',
    });
  }

  if (!safeFilename || safeFilename === '.' || safeFilename === '..') {
    return res.status(400).json({ success: false, message: 'Invalid filename.' });
  }

  const fullPath = path.join(__dirname, 'storage', 'uploads', safeViewerId, safeFilename);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return res.status(404).json({ success: false, message: 'Uploaded media file not found.' });
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(fullPath);
});

function getAppUrl(req?: Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && envUrl !== 'MY_APP_URL' && envUrl.startsWith('http')) {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return `http://localhost:${PORT}`;
}

function isMetaOAuthConfigured(): boolean {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ==========================================
// MULTI-USER AUTHENTICATION & ACCOUNT ROUTES
// ==========================================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, handle } = req.body;
  const result = registerUser({ name, email, password, handle });
  if (!result.success || !result.user || !result.sessionToken) {
    return res.status(400).json({ success: false, message: result.message });
  }
  if (result.user.isAlinaOwner) {
    claimLegacyAlinaDataForOwner(result.user.id);
  }
  setSessionCookie(req, res, result.sessionToken);
  return res.json({
    success: true,
    user: result.user,
    sessionToken: result.sessionToken,
    mediaToken: createMediaToken(result.user.id, result.user.workspaceMode),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const result = authenticateUser({ email, password });
  if (!result.success || !result.user || !result.sessionToken) {
    return res.status(401).json({ success: false, message: result.message });
  }
  if (result.user.isAlinaOwner) {
    claimLegacyAlinaDataForOwner(result.user.id);
  }
  setSessionCookie(req, res, result.sessionToken);
  return res.json({
    success: true,
    user: result.user,
    sessionToken: result.sessionToken,
    mediaToken: createMediaToken(result.user.id, result.user.workspaceMode),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getSessionToken(req);
  revokeSessionToken(token);
  clearSessionCookie(req, res);
  return res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
  const token = getSessionToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }
  if (user.isAlinaOwner) {
    claimLegacyAlinaDataForOwner(user.id);
  }
  return res.json({
    success: true,
    user,
    mediaToken: createMediaToken(user.id, user.workspaceMode),
  });
});

// Per-user Workspace Config (Reference Portrait & Brand Style Lock)
app.get('/api/workspace/config', requireAuth, (req: AuthenticatedRequest, res) => {
  const config = getWorkspaceConfig(req.user!.id, req.user!.workspaceMode);
  return res.json({ success: true, config });
});

app.post('/api/workspace/reference-photo', requireAuth, (req: AuthenticatedRequest, res) => {
  const { id, name, url, isCustom, uploadedAt } = req.body;
  if (url === undefined) {
    return res.status(400).json({ success: false, message: 'url is required.' });
  }
  const result = saveWorkspaceReferencePhoto(req.user!.id, req.user!.workspaceMode, {
    id,
    name: name || 'Creator Reference Portrait',
    url,
    isCustom: Boolean(isCustom),
    uploadedAt,
  });
  if (!result.success) {
    return res.status(403).json(result);
  }
  return res.json({ success: true, config: result.config });
});

app.post('/api/workspace/consistency-lock', requireAuth, (req: AuthenticatedRequest, res) => {
  const { wardrobe } = req.body;
  const config = saveWorkspaceConsistencyLock(req.user!.id, req.user!.workspaceMode, wardrobe || {});
  return res.json({ success: true, config });
});

// Exclusive Alina Rose Curated Preset Metadata (403 Forbidden for all non-owner accounts)
app.get('/api/alina/presets', requireAuth, requireAlinaOwner, (_req, res) => {
  return res.json({
    success: true,
    presetReferences: [
      {
        id: 'ref-default-portrait',
        name: 'Verified Editorial Studio Portrait (Recommended)',
        url: '/api/private-alina/media/alina_rose_portrait_1794102324574.jpg',
        isCustom: false,
        uploadedAt: 'Official Identity Master',
      },
      {
        id: 'ref-home-penthouse',
        name: 'Parisian Penthouse Day Shot',
        url: '/api/private-alina/media/alina_rose_home_1794102326242.jpg',
        isCustom: false,
        uploadedAt: 'Official Identity Master',
      },
      {
        id: 'ref-story-mirror',
        name: 'Boutique Dressing Mirror Selfie',
        url: '/api/private-alina/media/alina_rose_story_1794102327127.jpg',
        isCustom: false,
        uploadedAt: 'Official Identity Master',
      },
    ],
  });
});

app.post('/api/auth/update-profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, handle, bio } = req.body;
  const updated = updateUserProfile(req.user!.id, { name, handle, bio });
  if (!updated) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  return res.json({ success: true, user: updated });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = changeUserPassword(req.user!.id, currentPassword, newPassword);
  return res.status(result.success ? 200 : 400).json(result);
});

app.post('/api/subscription/update', requireAuth, (req: AuthenticatedRequest, res) => {
  const { plan, billingCycle } = req.body;
  if (plan !== 'free' && plan !== 'vip') {
    return res.status(400).json({ success: false, message: 'Invalid membership plan.' });
  }
  const updated = updateUserSubscription(req.user!.id, plan, billingCycle || null);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  return res.json({
    success: true,
    user: updated,
    message:
      plan === 'vip'
        ? 'VIP Membership activated! Ad-free experience and multi-page management unlocked.'
        : 'Switched to Free Plan. Standard ad-supported experience active.',
  });
});

// ==========================================
// OFFICIAL META FACEBOOK LOGIN & PAGES API
// ==========================================
app.get('/api/meta/status', requireAuth, (req: AuthenticatedRequest, res) => {
  const appUrl = getAppUrl(req);
  const metaState = getUserMetaSanitized(req.user!.id, isMetaOAuthConfigured());
  return res.json({
    success: true,
    metaState,
    callbackUrl: `${appUrl}/auth/facebook/callback`,
    oauthConfigured: isMetaOAuthConfigured(),
  });
});

app.get('/api/meta/oauth/url', requireAuth, (req: AuthenticatedRequest, res) => {
  const appUrl = getAppUrl(req);
  const redirectUri = `${appUrl}/auth/facebook/callback`;

  if (!isMetaOAuthConfigured()) {
    return res.status(400).json({
      success: false,
      oauthConfigured: false,
      redirectUri,
      message:
        'Meta Facebook App credentials (META_APP_ID and META_APP_SECRET) are not configured on the server yet. Add them in Settings > Secrets, or connect using an official Meta Page Access Token below.',
    });
  }

  const state = createOAuthState(req.user!.id, redirectUri);
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: redirectUri,
    state,
    response_type: 'code',
    scope: 'public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_metadata,read_insights',
  });

  const url = `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
  return res.json({ success: true, url, redirectUri });
});

async function handleFacebookOAuthCallback(req: Request, res: Response) {
  const code = req.query.code as string | undefined;
  const state = req.query.state as string | undefined;
  const oauthError = req.query.error_description || req.query.error;

  const sendPopupResponse = (type: 'META_OAUTH_SUCCESS' | 'META_OAUTH_ERROR', payload: Record<string, any>) => {
    const safeJson = JSON.stringify({ type, ...payload });
    res.send(`<!DOCTYPE html>
<html>
  <head><title>Creator World · Facebook Authorization</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 32px; text-align: center; background: #fff1f2; color: #0f172a;">
    <h3>${type === 'META_OAUTH_SUCCESS' ? 'Facebook Connected to Creator World' : 'Facebook Authorization Cancelled'}</h3>
    <p>${payload.message || 'You can close this window and return to Creator World.'}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${safeJson}, '*');
        setTimeout(() => window.close(), 400);
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  };

  if (oauthError) {
    return sendPopupResponse('META_OAUTH_ERROR', {
      message: String(oauthError),
    });
  }

  if (!code || !state) {
    return sendPopupResponse('META_OAUTH_ERROR', {
      message: 'Missing authorization code or state parameter from Facebook.',
    });
  }

  const storedState = consumeOAuthState(state);
  if (!storedState) {
    return sendPopupResponse('META_OAUTH_ERROR', {
      message: 'OAuth session expired or invalid CSRF state. Please try connecting again.',
    });
  }

  if (!isMetaOAuthConfigured()) {
    return sendPopupResponse('META_OAUTH_ERROR', {
      message: 'Server META_APP_ID / META_APP_SECRET not configured.',
    });
  }

  try {
    // 1. Exchange code for short-lived user access token
    const tokenParams = new URLSearchParams({
      client_id: process.env.META_APP_ID!,
      client_secret: process.env.META_APP_SECRET!,
      redirect_uri: storedState.redirectUri,
      code,
    });
    const tokenRes = await fetch(`https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`);
    const tokenData: any = await tokenRes.json();

    if (!tokenRes.ok || !tokenData.access_token) {
      return sendPopupResponse('META_OAUTH_ERROR', {
        message: tokenData?.error?.message || 'Failed to exchange code for Facebook access token.',
      });
    }

    let userToken: string = tokenData.access_token;
    let expiresInSeconds = Number(tokenData.expires_in) || 5184000;

    // 2. Exchange for long-lived user access token
    try {
      const llParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: process.env.META_APP_ID!,
        client_secret: process.env.META_APP_SECRET!,
        fb_exchange_token: userToken,
      });
      const llRes = await fetch(`https://graph.facebook.com/v21.0/oauth/access_token?${llParams.toString()}`);
      const llData: any = await llRes.json();
      if (llRes.ok && llData.access_token) {
        userToken = llData.access_token;
        expiresInSeconds = Number(llData.expires_in) || 5184000;
      }
    } catch {
      // Proceed with initial token if long-lived exchange isn't applicable
    }

    // 3. Fetch authorized Facebook User profile
    const meRes = await fetch(
      `https://graph.facebook.com/v21.0/me?fields=id,name,picture.type(large)&access_token=${encodeURIComponent(userToken)}`
    );
    const meData: any = await meRes.json();
    if (!meRes.ok || meData.error) {
      return sendPopupResponse('META_OAUTH_ERROR', {
        message: meData?.error?.message || 'Unable to read Facebook user profile.',
      });
    }

    // 4. Fetch authorized Facebook Pages managed by this user
    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,category,fan_count,followers_count,picture{url},tasks,access_token&access_token=${encodeURIComponent(userToken)}`
    );
    const pagesData: any = await pagesRes.json();
    if (!pagesRes.ok || pagesData.error) {
      return sendPopupResponse('META_OAUTH_ERROR', {
        message: pagesData?.error?.message || 'Unable to list authorized Facebook Pages.',
      });
    }

    const pagesList = Array.isArray(pagesData.data)
      ? pagesData.data.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || 'Facebook Page'),
          category: String(p.category || 'Creator Page'),
          followers: Number(p.followers_count || p.fan_count || 0),
          pictureUrl: p.picture?.data?.url || null,
          tasks: Array.isArray(p.tasks) ? p.tasks : [],
          accessToken: String(p.access_token || ''),
        })).filter((p: any) => p.accessToken.length > 0)
      : [];

    if (pagesList.length === 0) {
      return sendPopupResponse('META_OAUTH_ERROR', {
        message: 'No managed Facebook Pages with publishing access were returned for this account.',
      });
    }

    // 5. Store encrypted tokens strictly on the backend scoped to storedState.userId
    saveUserMetaConnection(storedState.userId, {
      authMethod: 'oauth',
      fbUserId: meData.id,
      fbUserName: meData.name,
      fbUserPicture: meData.picture?.data?.url || null,
      userAccessToken: userToken,
      pages: pagesList,
      expiresInSeconds,
    });

    return sendPopupResponse('META_OAUTH_SUCCESS', {
      pagesCount: pagesList.length,
      message: `Connected ${pagesList.length} Facebook Page(s) to your Creator World account.`,
    });
  } catch (err: any) {
    console.error('Facebook OAuth callback error:', err);
    return sendPopupResponse('META_OAUTH_ERROR', {
      message: err?.message || 'Unexpected server error during Facebook OAuth exchange.',
    });
  }
}

app.get(['/auth/facebook/callback', '/auth/facebook/callback/'], handleFacebookOAuthCallback);

// Connect via Official Meta User or Page Access Token (validated directly against Meta Graph API on backend)
app.post('/api/meta/connect-token', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (rawToken.length < 20) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid Meta Graph API User or Page Access Token.',
    });
  }

  try {
    // 1. Verify token against real Meta Graph API /me endpoint
    const meRes = await fetch(
      `https://graph.facebook.com/v21.0/me?fields=id,name,category,fan_count,followers_count,picture{url}&access_token=${encodeURIComponent(rawToken)}`
    );
    const meData: any = await meRes.json();

    if (!meRes.ok || meData.error) {
      return res.status(400).json({
        success: false,
        message: meData?.error?.message || 'Meta Graph API rejected this access token.',
      });
    }

    // 2. Check if this is a User Token with /me/accounts OR a direct Page Access Token
    let pagesList: any[] = [];
    let fbUserId: string | null = meData.id || null;
    let fbUserName: string | null = meData.name || null;
    let fbUserPicture: string | null = meData.picture?.data?.url || null;

    if (!meData.category) {
      const accountsRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,category,fan_count,followers_count,picture{url},tasks,access_token&access_token=${encodeURIComponent(rawToken)}`
      );
      const accountsData: any = await accountsRes.json();
      if (accountsRes.ok && Array.isArray(accountsData.data)) {
        pagesList = accountsData.data
          .map((p: any) => ({
            id: String(p.id),
            name: String(p.name || 'Facebook Page'),
            category: String(p.category || 'Creator Page'),
            followers: Number(p.followers_count || p.fan_count || 0),
            pictureUrl: p.picture?.data?.url || null,
            tasks: Array.isArray(p.tasks) ? p.tasks : [],
            accessToken: String(p.access_token || ''),
          }))
          .filter((p: any) => p.accessToken.length > 0);
      }
    }

    // Direct Page Token fallback (when /me itself represents a Page)
    if (pagesList.length === 0 && meData.category) {
      pagesList = [
        {
          id: String(meData.id),
          name: String(meData.name || 'Facebook Page'),
          category: String(meData.category || 'Creator Page'),
          followers: Number(meData.followers_count || meData.fan_count || 0),
          pictureUrl: meData.picture?.data?.url || null,
          tasks: ['CREATE_CONTENT', 'MODERATE'],
          accessToken: rawToken,
        },
      ];
      fbUserName = meData.name;
    }

    if (pagesList.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          'Token verified, but no managed Facebook Pages with pages_manage_posts access were found on this account.',
      });
    }

    saveUserMetaConnection(req.user!.id, {
      authMethod: 'token',
      fbUserId,
      fbUserName,
      fbUserPicture,
      userAccessToken: meData.category ? null : rawToken,
      pages: pagesList,
    });

    const sanitized = getUserMetaSanitized(req.user!.id, isMetaOAuthConfigured());
    return res.json({
      success: true,
      metaState: sanitized,
      message: `Successfully verified and connected ${pagesList.length} Facebook Page(s) securely on the backend.`,
    });
  } catch (err: any) {
    console.error('Meta connect-token error:', err);
    return res.status(500).json({
      success: false,
      message: err?.message || 'Failed to contact Meta Graph API v21.0.',
    });
  }
});

app.post('/api/meta/select-page', requireAuth, (req: AuthenticatedRequest, res) => {
  const { pageId } = req.body;
  if (!pageId) {
    return res.status(400).json({ success: false, message: 'pageId is required.' });
  }
  const rawMeta = getUserMetaRaw(req.user!.id);
  const targetIdx = rawMeta.pages.findIndex((p) => p.id === String(pageId));
  if (targetIdx === -1) {
    return res.status(403).json({
      success: false,
      message: 'This Facebook Page is not authorized for your account.',
    });
  }
  if (req.user!.plan !== 'vip' && targetIdx > 0) {
    return res.status(403).json({
      success: false,
      message: 'Multi-page switching is a VIP feature. Upgrade to VIP to manage additional Facebook Pages.',
    });
  }
  const ok = selectUserActivePage(req.user!.id, String(pageId));
  if (!ok) {
    return res.status(403).json({
      success: false,
      message: 'This Facebook Page is not authorized for your account.',
    });
  }
  return res.json({
    success: true,
    metaState: getUserMetaSanitized(req.user!.id, isMetaOAuthConfigured()),
  });
});

app.post('/api/meta/auto-publish', requireAuth, (req: AuthenticatedRequest, res) => {
  const enabled = Boolean(req.body?.enabled);
  const nextVal = setUserAutoPublish(req.user!.id, enabled);
  return res.json({
    success: true,
    autoPublishEnabled: nextVal,
    metaState: getUserMetaSanitized(req.user!.id, isMetaOAuthConfigured()),
  });
});

app.post('/api/meta/disconnect', requireAuth, (req: AuthenticatedRequest, res) => {
  disconnectUserMeta(req.user!.id);
  return res.json({
    success: true,
    metaState: getUserMetaSanitized(req.user!.id, isMetaOAuthConfigured()),
  });
});

// ==========================================
// REAL META GRAPH API PUBLISHER (FACEBOOK ONLY)
// ==========================================
function resolveMediaFileForUser(
  mediaUrl: string | null | undefined,
  userId: string,
  isAlinaOwner = false
): { buffer: Buffer; mimeType: string; filename: string } | null {
  if (!mediaUrl) return null;

  const cleanUrl = mediaUrl.split('?')[0];
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  let fullPath: string | null = null;

  if (cleanUrl.startsWith(`/uploads/${safeUser}/`)) {
    const fileName = path.basename(cleanUrl);
    fullPath = path.join(__dirname, 'storage', 'uploads', safeUser, fileName);
  } else if (
    isAlinaOwner &&
    (cleanUrl.startsWith('/api/private-alina/media/') || cleanUrl.startsWith('/src/assets/images/'))
  ) {
    fullPath = getPrivateAlinaAssetPath(path.basename(cleanUrl));
  }

  if (!fullPath || !fs.existsSync(fullPath)) return null;

  const buffer = fs.readFileSync(fullPath);
  const ext = path.extname(fullPath).toLowerCase();
  return {
    buffer,
    mimeType: MIME_MAP[ext] || 'application/octet-stream',
    filename: path.basename(fullPath),
  };
}

async function publishToFacebookPage(params: {
  userId: string;
  dateStr: string;
  contentType: 'photo' | 'text_post' | 'reel' | 'story';
  contentId: string;
  requestedPageId?: string;
}): Promise<{
  success: boolean;
  statusCode: number;
  facebookPostId?: string;
  permalink?: string;
  pageId?: string;
  pageName?: string;
  message: string;
}> {
  const { userId, dateStr, contentType, contentId, requestedPageId } = params;
  const ownerProfile = getUserById(userId);
  const workspaceMode = ownerProfile?.workspaceMode || 'creator_standard';
  const isAlinaOwner = Boolean(ownerProfile?.isAlinaOwner);
  const creds = getActivePageCredentials(userId, requestedPageId);

  // Locate item in user's isolated storage
  let itemTitle = contentId;
  let messageBody = '';
  let mediaUrl: string | null | undefined = null;
  let slotNumber = 1;

  if (contentType === 'photo') {
    const photo = getDailyPhotos(userId, dateStr, workspaceMode).find((p) => p.id === contentId);
    if (!photo) return { success: false, statusCode: 404, message: 'Photo item not found for this user.' };
    itemTitle = photo.title;
    slotNumber = photo.slotNumber;
    mediaUrl = photo.imageUrl;
    messageBody = `${photo.caption}${photo.engagementHook ? `\n\n${photo.engagementHook}` : ''}\n\n${(photo.hashtags || []).join(' ')}`.trim();
  } else if (contentType === 'text_post') {
    const post = getDailyPosts(userId, dateStr).find((p) => p.id === contentId);
    if (!post) return { success: false, statusCode: 404, message: 'Text post not found for this user.' };
    itemTitle = post.title;
    slotNumber = post.slotNumber;
    messageBody = `${post.text}${post.suggestedEngagement ? `\n\n${post.suggestedEngagement}` : ''}\n\n${(post.hashtags || []).join(' ')}`.trim();
  } else if (contentType === 'reel') {
    const reel = getDailyReels(userId, dateStr, workspaceMode).find((r) => r.id === contentId);
    if (!reel) return { success: false, statusCode: 404, message: 'Video item not found for this user.' };
    itemTitle = reel.title;
    slotNumber = reel.slotNumber;
    mediaUrl = reel.videoUrl;
    messageBody = `${reel.caption}\n\n${reel.description}\n\n${(reel.hashtags || []).join(' ')}`.trim();
  } else if (contentType === 'story') {
    const story = getDailyStories(userId, dateStr, workspaceMode).find((s) => s.id === contentId);
    if (!story) return { success: false, statusCode: 404, message: 'Story item not found for this user.' };
    itemTitle = story.title;
    slotNumber = story.slotNumber;
    mediaUrl = story.imageUrl;
    messageBody = story.caption;
  }

  if (!creds) {
    const msg = 'No connected Facebook Page found for your account. Connect your Facebook Page via Meta Facebook Login first.';
    addUserPublishLog(userId, {
      contentType,
      contentId,
      pageId: 'unconnected',
      pageName: 'Not Connected',
      title: itemTitle,
      status: 'failed',
      errorMessage: msg,
    });
    return { success: false, statusCode: 400, message: msg };
  }

  try {
    let fbResponse: globalThis.Response;

    if (contentType === 'text_post') {
      const body = new URLSearchParams({
        message: messageBody,
        access_token: creds.accessToken,
      });
      fbResponse = await fetch(`https://graph.facebook.com/v21.0/${creds.pageId}/feed`, {
        method: 'POST',
        body,
      });
    } else if (contentType === 'photo' || contentType === 'story') {
      const file = resolveMediaFileForUser(mediaUrl, userId, isAlinaOwner);
      if (!file) {
        const msg = 'No uploaded image file found for this photo slot. Upload an image first.';
        addUserPublishLog(userId, {
          contentType,
          contentId,
          pageId: creds.pageId,
          pageName: creds.pageName,
          title: itemTitle,
          status: 'failed',
          errorMessage: msg,
        });
        return { success: false, statusCode: 400, message: msg };
      }
      const form = new FormData();
      form.append('source', new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }), file.filename);
      form.append('caption', messageBody);
      form.append('access_token', creds.accessToken);
      fbResponse = await fetch(`https://graph.facebook.com/v21.0/${creds.pageId}/photos`, {
        method: 'POST',
        body: form,
      });
    } else {
      // Video / Reel publishing to Facebook Page
      const file = resolveMediaFileForUser(mediaUrl, userId, isAlinaOwner);
      if (!file) {
        const msg = 'No video file generated or uploaded for this slot yet. Generate or upload a video first.';
        addUserPublishLog(userId, {
          contentType,
          contentId,
          pageId: creds.pageId,
          pageName: creds.pageName,
          title: itemTitle,
          status: 'failed',
          errorMessage: msg,
        });
        return { success: false, statusCode: 400, message: msg };
      }
      const form = new FormData();
      form.append('source', new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }), file.filename);
      form.append('title', itemTitle);
      form.append('description', messageBody);
      form.append('access_token', creds.accessToken);
      fbResponse = await fetch(`https://graph.facebook.com/v21.0/${creds.pageId}/videos`, {
        method: 'POST',
        body: form,
      });
    }

    const fbData: any = await fbResponse.json();

    if (!fbResponse.ok || fbData.error) {
      const errMsg = fbData?.error?.message || `Meta Graph API error (HTTP ${fbResponse.status})`;
      if (contentType === 'photo') {
        updateSlotPhotoDirect(userId, dateStr, contentId, { status: 'failed' });
      } else if (contentType === 'text_post') {
        updateTextPost(userId, dateStr, contentId, { status: 'failed' });
      } else if (contentType === 'reel') {
        updateReelMetadata(userId, dateStr, slotNumber, {
          status: 'failed',
          uploadStatus: 'failed',
          uploadReportMessage: errMsg,
        });
      } else if (contentType === 'story') {
        updateStory(userId, dateStr, contentId, { status: 'failed' });
      }

      addUserPublishLog(userId, {
        contentType,
        contentId,
        pageId: creds.pageId,
        pageName: creds.pageName,
        title: itemTitle,
        status: 'failed',
        errorMessage: errMsg,
      });

      return { success: false, statusCode: 400, message: errMsg };
    }

    const fbPostId = String(fbData.post_id || fbData.id || '');
    const permalink = fbPostId ? `https://www.facebook.com/${fbPostId}` : `https://www.facebook.com/${creds.pageId}`;
    const metaPublished = {
      facebook: true,
      pageId: creds.pageId,
      pageName: creds.pageName,
      postId: fbPostId,
      permalink,
    };

    if (contentType === 'photo') {
      updateSlotPhotoDirect(userId, dateStr, contentId, { status: 'published', metaPublished });
    } else if (contentType === 'text_post') {
      updateTextPost(userId, dateStr, contentId, { status: 'published', metaPublished });
    } else if (contentType === 'reel') {
      updateReelMetadata(userId, dateStr, slotNumber, {
        status: 'published',
        uploadStatus: 'success',
        uploadReportMessage: `Published to Facebook Page "${creds.pageName}" (ID: ${fbPostId})`,
        metaPublished,
      });
      addReelUploadReport(userId, {
        slotNumber,
        reelTitle: itemTitle,
        action: 'publish',
        status: 'success',
        message: `Published to Facebook Page "${creds.pageName}" (Post ID: ${fbPostId}).`,
        platform: `Facebook · ${creds.pageName}`,
      });
    } else if (contentType === 'story') {
      updateStory(userId, dateStr, contentId, { status: 'published' });
    }

    addUserPublishLog(userId, {
      contentType,
      contentId,
      pageId: creds.pageId,
      pageName: creds.pageName,
      title: itemTitle,
      status: 'published',
      fbPostId,
      permalink,
    });

    return {
      success: true,
      statusCode: 200,
      facebookPostId: fbPostId,
      permalink,
      pageId: creds.pageId,
      pageName: creds.pageName,
      message: `Published to Facebook Page "${creds.pageName}" (ID: ${fbPostId}).`,
    };
  } catch (err: any) {
    const errMsg = err?.message || 'Network error contacting Meta Graph API v21.0';
    addUserPublishLog(userId, {
      contentType,
      contentId,
      pageId: creds.pageId,
      pageName: creds.pageName,
      title: itemTitle,
      status: 'failed',
      errorMessage: errMsg,
    });
    return { success: false, statusCode: 502, message: errMsg };
  }
}

app.post('/api/meta/publish', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { contentType, contentId, date, pageId } = req.body;
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;

  if (!contentType || !contentId) {
    return res.status(400).json({ success: false, message: 'contentType and contentId are required.' });
  }

  // Test ping verification: validates real Facebook Page credentials without creating a spam post
  if (contentType === 'handshake_test') {
    const creds = getActivePageCredentials(req.user!.id, pageId);
    if (!creds) {
      return res.status(400).json({
        success: false,
        message: 'No Facebook Page connected yet. Connect via Meta Facebook Login or apply a Page Access Token first.',
      });
    }
    try {
      const checkRes = await fetch(
        `https://graph.facebook.com/v21.0/${creds.pageId}?fields=id,name,fan_count,followers_count&access_token=${encodeURIComponent(creds.accessToken)}`
      );
      const checkData: any = await checkRes.json();
      if (!checkRes.ok || checkData.error) {
        return res.status(400).json({
          success: false,
          message: checkData?.error?.message || 'Meta Graph API rejected the active Page token.',
        });
      }
      return res.json({
        success: true,
        message: `Verified live Meta Graph API v21.0 connection for Page "${checkData.name}" (ID: ${checkData.id}).`,
        honestyDisclosure: `Live followers: ${Number(checkData.followers_count || checkData.fan_count || 0).toLocaleString()} · Ready for text, photo & video publishing.`,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        message: err?.message || 'Network error validating Meta Graph API connection.',
      });
    }
  }

  const result = await publishToFacebookPage({
    userId: req.user!.id,
    dateStr: targetDate,
    contentType,
    contentId,
    requestedPageId: pageId,
  });

  return res.status(result.statusCode).json(result);
});

app.get('/api/publish-logs', requireAuth, (req: AuthenticatedRequest, res) => {
  const logs = getUserPublishLogs(req.user!.id);
  return res.json({ success: true, logs });
});

app.get('/api/meta/insights', requireAuth, async (req: AuthenticatedRequest, res) => {
  const requestedPageId = req.query.pageId as string | undefined;
  const creds = getActivePageCredentials(req.user!.id, requestedPageId);
  if (!creds) {
    return res.json({
      success: true,
      insights: null,
      message: 'Connect a Facebook Page to view live Meta Graph API insights.',
    });
  }

  try {
    const pageRes = await fetch(
      `https://graph.facebook.com/v21.0/${creds.pageId}?fields=id,name,followers_count,fan_count&access_token=${encodeURIComponent(creds.accessToken)}`
    );
    const pageData: any = await pageRes.json();
    const followers = Number(pageData?.followers_count || pageData?.fan_count || 0);

    let impressions7d: number | null = null;
    let engagedUsers7d: number | null = null;
    let note = 'Live follower count retrieved from Meta Graph API.';

    try {
      const insRes = await fetch(
        `https://graph.facebook.com/v21.0/${creds.pageId}/insights?metric=page_impressions,page_post_engagements&period=week&access_token=${encodeURIComponent(creds.accessToken)}`
      );
      const insData: any = await insRes.json();
      if (insRes.ok && Array.isArray(insData.data)) {
        for (const metric of insData.data) {
          const latest = metric.values?.[metric.values.length - 1]?.value;
          if (metric.name === 'page_impressions' && typeof latest === 'number') impressions7d = latest;
          if (metric.name === 'page_post_engagements' && typeof latest === 'number') engagedUsers7d = latest;
        }
        note = 'Live weekly Page Insights fetched from Meta Graph API v21.0.';
      } else if (insData?.error?.message) {
        note = `Insights permission note: ${insData.error.message}`;
      }
    } catch {
      // Keep graceful note
    }

    return res.json({
      success: true,
      insights: {
        pageId: creds.pageId,
        pageName: pageData?.name || creds.pageName,
        followers,
        impressions7d,
        engagedUsers7d,
        reach7d: impressions7d,
        fetchedAt: new Date().toISOString(),
        source: 'meta_graph_api',
        note,
      },
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      message: err?.message || 'Could not retrieve Meta Page Insights.',
    });
  }
});

// ==========================================
// AI CAPTION & TEXT GENERATION (FREE TIER)
// ==========================================
app.post('/api/generate-captions', requireAuth, async (req, res) => {
  try {
    const { sceneContext, outfitColor, timeOfDay, contentType } = req.body;
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        caption: `A quiet moment in studio light. Savoring ${timeOfDay || 'today'} in ${outfitColor || 'blush-pink'} tones—intentional details set the cadence for every post. ✨`,
        hashtags: ['#CreatorWorld', '#FacebookCreator', '#EditorialStyle', '#QuietLuxury', '#OOTD'],
        engagementHook: 'What detail brings your creative look together today? 💬',
        source: 'system-preset',
      });
    }

    const prompt = `You are a creative social media director for Creator World.
Generate a Facebook Page caption for a ${contentType || 'photo'} during ${timeOfDay || 'the day'}.
Scene context: ${sceneContext || 'Studio portrait'}
Color palette: ${outfitColor || 'Blush Pink'}
Return clean JSON with keys: "caption" (2-3 sentences), "hashtags" (array of 6 hashtags starting with #), "engagementHook" (1 engaging question).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json({
      caption: parsed.caption || 'Intentional storytelling starts with clear visual harmony. ✨',
      hashtags: parsed.hashtags || ['#CreatorWorld', '#FacebookPage', '#EditorialStyle'],
      engagementHook: parsed.engagementHook || 'Which detail is your favorite today?',
      source: 'gemini-4-hydrogen',
    });
  } catch {
    return res.json({
      caption: 'Every morning begins with an intentional palette and soft sunlight. ✨',
      hashtags: ['#CreatorWorld', '#FacebookCreator', '#ChicAesthetics'],
      engagementHook: 'Coffee or matcha to start your creative day?',
      source: 'fallback',
    });
  }
});

app.post('/api/smart-caption-image', requireAuth, async (req, res) => {
  try {
    const { slotNumber, culture, outfit, jewelry, location, timeSlot } = req.body;
    const ai = getGenAI();
    const isPakistani = culture === 'pakistani';

    if (!ai) {
      return res.json({
        success: true,
        caption: isPakistani
          ? `Celebrating heritage craftsmanship today. Styled in ${outfit || 'embroidered silk'} with ${jewelry || 'heirloom jewelry'}. ✨`
          : `Clean lines and quiet luxury. Styled in ${outfit || 'tailored blush rose'} with ${jewelry || 'minimalist gold accents'}. ☕🕊️`,
        hashtags: isPakistani
          ? ['#CreatorWorld', '#PakistaniCouture', '#HeritageStyle', '#FacebookCreator', '#OOTD']
          : ['#CreatorWorld', '#TailoredChic', '#QuietLuxury', '#FacebookCreator', '#OOTD'],
        engagementHook: isPakistani
          ? 'Which detail do you love most: the embroidery or the jewelry?'
          : 'How would you style this look for your day?',
        source: 'smart-preset',
      });
    }

    const prompt = `Write an engaging English Facebook Page caption for Photo Slot #${slotNumber || 1} (${timeSlot || 'Daytime'}):
Culture: ${isPakistani ? 'Pakistani Couture' : 'Western Editorial'}
Outfit: ${outfit || 'Blush Rose Ensemble'}
Jewelry: ${jewelry || 'Fine rose gold'}
Location: ${location || 'Studio'}
Return valid JSON with: "caption", "hashtags" (6 hashtags), "engagementHook".`;

    const apiPromise = ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('API_TIMEOUT')), 4000)
    );
    const response: any = await Promise.race([apiPromise, timeoutPromise]);
    const parsed = JSON.parse(response.text || '{}');

    return res.json({
      success: true,
      caption: parsed.caption || 'Effortless style meets thoughtful storytelling. ✨',
      hashtags: parsed.hashtags || ['#CreatorWorld', '#FacebookCreator', '#OOTD'],
      engagementHook: parsed.engagementHook || 'Which detail is your favorite today?',
      source: 'gemini-4-hydrogen',
    });
  } catch {
    const isPakistani = req.body?.culture === 'pakistani';
    return res.json({
      success: true,
      caption: isPakistani
        ? `Celebrating heritage craftsmanship today in ${req.body?.outfit || 'embroidered blush silk'}. ✨`
        : `Clean lines and quiet luxury styled in ${req.body?.outfit || 'tailored blush rose'}. ☕🕊️`,
      hashtags: ['#CreatorWorld', '#FacebookCreator', '#StyleNotes', '#OOTD'],
      engagementHook: 'Which detail stands out most to you?',
      source: 'smart-preset',
    });
  }
});

// ==========================================
// PER-USER PHOTOS STORAGE ROUTES
// ==========================================
app.get('/api/daily-photos', requireAuth, (req: AuthenticatedRequest, res) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const dateStr = (req.query.date as string) || todayStr;
  const photos = getDailyPhotos(req.user!.id, dateStr, req.user!.workspaceMode);
  const uploadedCount = photos.filter((p) => p.imageUrl && p.imageUrl.length > 0).length;
  return res.json({ success: true, date: dateStr, photos, uploadedCount });
});

app.post('/api/upload-slot-photo', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, imageBase64, customDetails } = req.body;
  if (!slotNumber || !imageBase64) {
    return res.status(400).json({ success: false, message: 'slotNumber and imageBase64 are required.' });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const result = saveSlotPhoto(
    req.user!.id,
    targetDate,
    Number(slotNumber),
    imageBase64,
    customDetails,
    req.user!.workspaceMode
  );
  if (!result.success) {
    const code = result.message?.startsWith('Forbidden') ? 403 : 400;
    return res.status(code).json(result);
  }

  const allSlots = getDailyPhotos(req.user!.id, targetDate, req.user!.workspaceMode);
  const uploadedCount = allSlots.filter((p) => p.imageUrl && p.imageUrl.length > 0).length;
  return res.json({ success: true, date: targetDate, slot: result.slot, uploadedCount, allSlots });
});

app.post('/api/batch-upload-slot-photos', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, photos } = req.body;
  if (!Array.isArray(photos) || photos.length === 0) {
    return res.status(400).json({ success: false, message: 'photos array is required' });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const currentSlots = getDailyPhotos(req.user!.id, targetDate, req.user!.workspaceMode);
  const results: any[] = [];
  let emptyIdx = 0;

  for (const item of photos) {
    let targetSlotNum = item.slotNumber;
    if (!targetSlotNum) {
      while (emptyIdx < currentSlots.length && currentSlots[emptyIdx].imageUrl) emptyIdx++;
      if (emptyIdx < currentSlots.length) {
        targetSlotNum = currentSlots[emptyIdx].slotNumber;
        emptyIdx++;
      } else continue;
    }
    const saveRes = saveSlotPhoto(
      req.user!.id,
      targetDate,
      targetSlotNum,
      item.imageBase64,
      item.customDetails,
      req.user!.workspaceMode
    );
    results.push({ slotNumber: targetSlotNum, ...saveRes });
  }

  const updatedSlots = getDailyPhotos(req.user!.id, targetDate, req.user!.workspaceMode);
  return res.json({
    success: true,
    date: targetDate,
    results,
    allSlots: updatedSlots,
    uploadedCount: updatedSlots.filter((p) => p.imageUrl && p.imageUrl.length > 0).length,
  });
});

app.delete('/api/delete-slot-photo', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber } = req.body;
  if (!slotNumber) return res.status(400).json({ success: false, message: 'slotNumber is required.' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updatedSlot = deleteSlotPhoto(req.user!.id, targetDate, Number(slotNumber));
  if (!updatedSlot) return res.status(404).json({ success: false, message: 'Slot not found.' });
  const allSlots = getDailyPhotos(req.user!.id, targetDate, req.user!.workspaceMode);
  return res.json({
    success: true,
    date: targetDate,
    slot: updatedSlot,
    uploadedCount: allSlots.filter((p) => p.imageUrl && p.imageUrl.length > 0).length,
    allSlots,
  });
});

app.get('/api/available-dates', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ success: true, dates: getAvailableDates(req.user!.id) });
});

app.post('/api/update-slot-caption', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, caption, hashtags, engagementHook } = req.body;
  if (!slotNumber) return res.status(400).json({ success: false, message: 'slotNumber is required' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updated = updateSlotCaption(
    req.user!.id,
    targetDate,
    Number(slotNumber),
    caption || '',
    Array.isArray(hashtags) ? hashtags : [],
    engagementHook || ''
  );
  if (!updated) return res.status(404).json({ success: false, message: 'Slot not found' });
  return res.json({ success: true, slot: updated });
});

app.post('/api/update-slot-look', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, title, culture, outfit, jewelry, hairstyle, location } = req.body;
  if (!slotNumber) return res.status(400).json({ success: false, message: 'slotNumber is required' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updated = updateSlotLookDetails(
    req.user!.id,
    targetDate,
    Number(slotNumber),
    { title, culture, outfit, jewelry, hairstyle, location },
    req.user!.workspaceMode
  );
  if (!updated) return res.status(404).json({ success: false, message: 'Slot not found' });
  return res.json({ success: true, slot: updated });
});

app.post('/api/batch-generate-captions', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { date, slots } = req.body;
    const todayStr = new Date().toISOString().split('T')[0];
    const targetDate = date || todayStr;
    const targetSlots = Array.isArray(slots) ? slots : getDailyPhotos(req.user!.id, targetDate);
    const ai = getGenAI();

    let aiResults: any[] = [];
    if (ai) {
      try {
        const prompt = `Generate 10 unique, non-repeating English Facebook captions for Creator World photo slots:
${JSON.stringify(targetSlots.map((s: any) => ({ slotNumber: s.slotNumber, title: s.title, outfit: s.outfit, location: s.location })))}
Return valid JSON with key "results" containing 10 objects: { slotNumber, caption, hashtags (5 strings), engagementHook }.`;
        const apiPromise = ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const timeoutPromise = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 4500));
        const response: any = await Promise.race([apiPromise, timeoutPromise]);
        const parsed = JSON.parse(response.text || '{}');
        if (Array.isArray(parsed.results)) aiResults = parsed.results;
      } catch {
        // Fallback below
      }
    }

    const updatedSlots = targetSlots.map((slot: any) => {
      const match = aiResults.find((r) => r.slotNumber === slot.slotNumber);
      const nextCaption = match?.caption || slot.caption;
      const nextTags = Array.isArray(match?.hashtags) && match.hashtags.length > 0 ? match.hashtags : slot.hashtags;
      const nextHook = match?.engagementHook || slot.engagementHook;
      updateSlotCaption(req.user!.id, targetDate, slot.slotNumber, nextCaption, nextTags, nextHook);
      return { ...slot, caption: nextCaption, hashtags: nextTags, engagementHook: nextHook };
    });

    return res.json({ success: true, date: targetDate, slots: updatedSlots });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to batch generate captions' });
  }
});

// ==========================================
// PER-USER TEXT POSTS ROUTES
// ==========================================
app.get('/api/daily-posts', requireAuth, (req: AuthenticatedRequest, res) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = (req.query.date as string) || todayStr;
  return res.json({ success: true, date: targetDate, posts: getDailyPosts(req.user!.id, targetDate) });
});

app.post('/api/update-text-post', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, postId, title, text, hashtags, suggestedEngagement, status, scheduledTime } = req.body;
  if (!postId) return res.status(400).json({ success: false, message: 'postId is required.' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updated = updateTextPost(req.user!.id, targetDate, postId, {
    ...(title !== undefined ? { title } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(Array.isArray(hashtags) ? { hashtags } : {}),
    ...(suggestedEngagement !== undefined ? { suggestedEngagement } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(scheduledTime !== undefined ? { scheduledTime } : {}),
  });
  if (!updated) return res.status(404).json({ success: false, message: 'Post not found.' });
  return res.json({ success: true, post: updated });
});

app.post('/api/generate-text-posts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { date, dailyTheme, outfitColor } = req.body;
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const ai = getGenAI();

  let newPosts: any[] = [];
  if (ai) {
    try {
      const prompt = `Generate 4 unique Facebook Page text posts for Creator World. Theme: ${dailyTheme || 'Editorial Luxury'}, Color: ${outfitColor || 'Blush Pink'}.
Categories: 1. Morning Mindset, 2. Style Philosophy, 3. Audience Discussion, 4. Evening Reflection.
Return JSON with key "posts" as array of 4 objects: { title, text, hashtags, suggestedEngagement }.`;
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse(response.text || '{}');
      if (Array.isArray(parsed.posts)) newPosts = parsed.posts;
    } catch {
      // Fallback to stored
    }
  }

  const currentPosts = getDailyPosts(req.user!.id, targetDate);
  const finalizedPosts = currentPosts.map((cp, idx) => {
    const incoming = newPosts[idx];
    if (!incoming) return cp;
    const updated = {
      ...cp,
      title: incoming.title || cp.title,
      text: incoming.text || cp.text,
      hashtags: incoming.hashtags || cp.hashtags,
      suggestedEngagement: incoming.suggestedEngagement || cp.suggestedEngagement,
      status: 'scheduled' as const,
    };
    updateTextPost(req.user!.id, targetDate, cp.id, updated);
    return updated;
  });

  return res.json({ success: true, date: targetDate, posts: finalizedPosts });
});

// ==========================================
// PER-USER STORIES & SCHEDULE ROUTES
// ==========================================
app.get('/api/daily-stories', requireAuth, (req: AuthenticatedRequest, res) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = (req.query.date as string) || todayStr;
  return res.json({
    success: true,
    date: targetDate,
    stories: getDailyStories(req.user!.id, targetDate, req.user!.workspaceMode),
  });
});

app.post('/api/update-story', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, storyId, caption, timeSlot, interactiveData, status } = req.body;
  if (!storyId) return res.status(400).json({ success: false, message: 'storyId is required.' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updated = updateStory(
    req.user!.id,
    targetDate,
    storyId,
    {
      ...(caption !== undefined ? { caption } : {}),
      ...(timeSlot !== undefined ? { timeSlot } : {}),
      ...(interactiveData !== undefined ? { interactiveData } : {}),
      ...(status !== undefined ? { status } : {}),
    },
    req.user!.workspaceMode
  );
  if (!updated) return res.status(404).json({ success: false, message: 'Story not found.' });
  return res.json({ success: true, story: updated });
});

app.post('/api/schedule/update-item', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, itemType, itemId, scheduledDate, scheduledTime, status } = req.body;
  if (!itemType || !itemId) {
    return res.status(400).json({ success: false, message: 'itemType and itemId are required.' });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const success = updateScheduleItem(req.user!.id, targetDate, itemType, itemId, {
    scheduledDate,
    scheduledTime,
    status,
  });
  return res.json({ success, message: success ? 'Schedule item updated' : 'Item not found' });
});

// ==========================================
// PER-USER VIDEOS / REELS STUDIO ROUTES
// ==========================================
app.get('/api/daily-reels', requireAuth, (req: AuthenticatedRequest, res) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = (req.query.date as string) || todayStr;
  return res.json({
    success: true,
    date: targetDate,
    reels: getDailyReels(req.user!.id, targetDate, req.user!.workspaceMode),
    reports: readReelUploadReports(req.user!.id),
  });
});

app.post('/api/reels/upload-video', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, videoBase64, actionType, customDetails } = req.body;
  if (!slotNumber || !videoBase64) {
    return res.status(400).json({ success: false, message: 'slotNumber and videoBase64 are required.' });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const result = saveReelVideo(
    req.user!.id,
    targetDate,
    Number(slotNumber),
    videoBase64,
    actionType === 'upload' ? 'upload' : 'generate',
    customDetails,
    req.user!.workspaceMode
  );

  if (!result.success) {
    return res.status(result.duplicate ? 409 : 400).json({
      success: false,
      duplicate: result.duplicate,
      duplicateSlot: result.duplicateSlot,
      report: result.report,
      message: result.message || 'Failed to save video.',
    });
  }

  const reels = getDailyReels(req.user!.id, targetDate, req.user!.workspaceMode);
  const reports = readReelUploadReports(req.user!.id);
  return res.json({
    success: true,
    date: targetDate,
    reel: result.reel,
    report: result.report,
    reports,
    createdCount: reels.filter((r) => r.generated && r.videoUrl).length,
  });
});

app.delete('/api/reels/delete-video', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber } = req.body;
  if (!slotNumber) return res.status(400).json({ success: false, message: 'slotNumber is required.' });
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updatedReel = deleteReelVideo(req.user!.id, targetDate, Number(slotNumber));
  if (!updatedReel) return res.status(404).json({ success: false, message: 'Video slot not found.' });
  const reels = getDailyReels(req.user!.id, targetDate, req.user!.workspaceMode);
  return res.json({
    success: true,
    date: targetDate,
    reel: updatedReel,
    createdCount: reels.filter((r) => r.generated && r.videoUrl).length,
  });
});

app.post('/api/reels/update', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, updates } = req.body;
  if (!slotNumber || !updates) {
    return res.status(400).json({ success: false, message: 'slotNumber and updates are required.' });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;
  const updatedReel = updateReelMetadata(
    req.user!.id,
    targetDate,
    Number(slotNumber),
    updates,
    req.user!.workspaceMode
  );
  if (!updatedReel) return res.status(404).json({ success: false, message: 'Video slot not found.' });

  let report = null;
  if (updates.scheduledTime || updates.scheduledDate) {
    report = addReelUploadReport(req.user!.id, {
      slotNumber: Number(slotNumber),
      reelTitle: updatedReel.title,
      action: 'schedule',
      status: 'success',
      message: `Scheduled for ${updatedReel.scheduledDate} at ${updatedReel.scheduledTime}.`,
      platform: 'Facebook Publishing Calendar',
    });
  }

  return res.json({
    success: true,
    reel: updatedReel,
    report,
    reports: readReelUploadReports(req.user!.id),
  });
});

app.post('/api/reels/log-report', requireAuth, (req: AuthenticatedRequest, res) => {
  const { date, slotNumber, reelTitle, action, status, message, platform } = req.body;
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;

  if (slotNumber) {
    updateReelMetadata(
      req.user!.id,
      targetDate,
      Number(slotNumber),
      {
        uploadStatus: status === 'failed' ? 'failed' : 'success',
        uploadReportMessage: message,
        ...(status === 'failed' ? { status: 'failed' } : {}),
      },
      req.user!.workspaceMode
    );
  }

  const report = addReelUploadReport(req.user!.id, {
    slotNumber: Number(slotNumber) || 1,
    reelTitle: reelTitle || `Video #${slotNumber || 1}`,
    action: action || 'upload',
    status: status === 'failed' ? 'failed' : 'success',
    message: message || 'Operation logged',
    platform,
  });

  return res.json({
    success: true,
    report,
    reports: readReelUploadReports(req.user!.id),
    reels: getDailyReels(req.user!.id, targetDate, req.user!.workspaceMode),
  });
});

app.post('/api/reels/generate-scripts', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { date, reels } = req.body;
    const todayStr = new Date().toISOString().split('T')[0];
    const targetDate = date || todayStr;
    const targetReels = Array.isArray(reels)
      ? reels
      : getDailyReels(req.user!.id, targetDate, req.user!.workspaceMode);
    const ai = getGenAI();

    let aiResults: any[] = [];
    if (ai) {
      try {
        const prompt = `Generate 6 unique English Facebook video captions, descriptions, and hashtags for Creator World:
${JSON.stringify(targetReels.map((r: any) => ({ slotNumber: r.slotNumber, title: r.title, outfit: r.outfit, location: r.location })))}
Return valid JSON with key "results": [{ slotNumber, caption, description, hashtags (6 strings) }].`;
        const apiPromise = ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const timeoutPromise = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 4500));
        const response: any = await Promise.race([apiPromise, timeoutPromise]);
        const parsed = JSON.parse(response.text || '{}');
        if (Array.isArray(parsed.results)) aiResults = parsed.results;
      } catch {
        // Keep existing unique scripts
      }
    }

    const updatedReels = targetReels.map((reel: any) => {
      const match = aiResults.find((r) => r.slotNumber === reel.slotNumber);
      const newCaption = match?.caption || reel.caption;
      const newDescription = match?.description || reel.description;
      const newHashtags = Array.isArray(match?.hashtags) && match.hashtags.length > 0 ? match.hashtags : reel.hashtags;
      updateReelMetadata(
        req.user!.id,
        targetDate,
        reel.slotNumber,
        {
          caption: newCaption,
          description: newDescription,
          hashtags: newHashtags,
        },
        req.user!.workspaceMode
      );
      return { ...reel, caption: newCaption, description: newDescription, hashtags: newHashtags };
    });

    return res.json({ success: true, date: targetDate, reels: updatedReels });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to generate video scripts' });
  }
});

// ==========================================
// BACKGROUND FACEBOOK AUTO-SCHEDULER WORKER
// ==========================================
function parseTimeToMinutes(timeStr: string): number | null {
  const clean = String(timeStr || '').trim();
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let hh = parseInt(m12[1], 10);
    const mm = parseInt(m12[2], 10);
    const meridiem = m12[3].toUpperCase();
    if (meridiem === 'PM' && hh < 12) hh += 12;
    if (meridiem === 'AM' && hh === 12) hh = 0;
    return hh * 60 + mm;
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const hh = parseInt(m24[1], 10);
    const mm = parseInt(m24[2], 10);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) return hh * 60 + mm;
  }
  return null;
}

setInterval(async () => {
  try {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    for (const userId of listAllUserIds()) {
      const meta = getUserMetaRaw(userId);
      if (!meta.isConnected || !meta.autoPublishEnabled) continue;
      const profile = getUserById(userId);
      const workspaceMode = profile?.workspaceMode || 'creator_standard';

      for (const post of getDailyPosts(userId, todayStr)) {
        if (post.status === 'scheduled' && (!post.scheduledDate || post.scheduledDate === todayStr)) {
          const mins = parseTimeToMinutes(post.scheduledTime);
          if (mins !== null && nowMinutes >= mins) {
            await publishToFacebookPage({ userId, dateStr: todayStr, contentType: 'text_post', contentId: post.id });
          }
        }
      }

      for (const photo of getDailyPhotos(userId, todayStr, workspaceMode)) {
        if (photo.status === 'scheduled' && photo.generated && photo.imageUrl && (!photo.scheduledDate || photo.scheduledDate === todayStr)) {
          const mins = parseTimeToMinutes(photo.scheduledTime);
          if (mins !== null && nowMinutes >= mins) {
            await publishToFacebookPage({ userId, dateStr: todayStr, contentType: 'photo', contentId: photo.id });
          }
        }
      }

      for (const reel of getDailyReels(userId, todayStr, workspaceMode)) {
        if (reel.status === 'scheduled' && reel.generated && reel.videoUrl && reel.scheduledDate === todayStr) {
          const mins = parseTimeToMinutes(reel.scheduledTime);
          if (mins !== null && nowMinutes >= mins) {
            await publishToFacebookPage({ userId, dateStr: todayStr, contentType: 'reel', contentId: reel.id });
          }
        }
      }
    }
  } catch (err) {
    console.error('Scheduler loop error:', err);
  }
}, 30000);

// ==========================================
// START DEV OR PRODUCTION SERVER
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Creator World running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
