import { FacebookPageAccount } from '../types';

// Meta Graph API v26.0 (released July 29, 2026)
const GRAPH_API_VERSION = 'v26.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export interface MetaPublishResult {
  success: boolean;
  postId?: string;
  error?: string;
}

export const metaGraphService = {
  getApiVersion(): string {
    return GRAPH_API_VERSION;
  },

  async fetchManagedPages(userAccessToken: string): Promise<{
    pages: FacebookPageAccount[];
    error?: string;
  }> {
    const cleanToken = userAccessToken.trim();
    if (!cleanToken) {
      return { pages: [], error: 'Enter a Meta User Access Token first.' };
    }

    try {
      const url = `${GRAPH_BASE}/me/accounts?fields=id,name,category,access_token,picture{url}&access_token=${encodeURIComponent(
        cleanToken
      )}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok || data.error) {
        return {
          pages: [],
          error: data.error?.message || 'Meta Graph API rejected the token request.',
        };
      }

      const rawPages: Array<{
        id: string;
        name: string;
        category?: string;
        access_token?: string;
        picture?: { data?: { url?: string } };
      }> = Array.isArray(data.data) ? data.data : [];

      const pages: FacebookPageAccount[] = rawPages.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category || 'Facebook Page',
        accessToken: item.access_token || '',
        pictureUrl:
          item.picture?.data?.url ||
          'https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=200&q=80',
        connectedAt: new Date().toLocaleDateString(),
      }));

      if (pages.length === 0) {
        return {
          pages: [],
          error: 'No Facebook Pages returned for this token.',
        };
      }

      return { pages };
    } catch (err) {
      return {
        pages: [],
        error: err instanceof Error ? err.message : 'Network error connecting to Meta Graph API.',
      };
    }
  },

  async publishToPage(params: {
    pageId: string;
    pageAccessToken: string;
    message: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
  }): Promise<MetaPublishResult> {
    const { pageId, pageAccessToken, message, mediaUrl, mediaType } = params;

    if (!pageId || !pageAccessToken) {
      return { success: false, error: 'Missing Page ID or Page Access Token.' };
    }

    if (mediaType === 'video') {
      return {
        success: false,
        error:
          'Direct video upload from a URL is not enabled in this client-only request; publish text or an HTTP/HTTPS image URL instead.',
      };
    }

    const hasRemoteImageUrl =
      Boolean(mediaUrl) &&
      mediaType === 'image' &&
      (mediaUrl!.startsWith('https://') || mediaUrl!.startsWith('http://'));

    try {
      const endpoint = hasRemoteImageUrl
        ? `${GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`
        : `${GRAPH_BASE}/${encodeURIComponent(pageId)}/feed`;

      const body = new URLSearchParams();
      body.set('access_token', pageAccessToken);

      if (hasRemoteImageUrl && mediaUrl) {
        body.set('url', mediaUrl);
        body.set('caption', message);
      } else {
        body.set('message', message);
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        return {
          success: false,
          error: data.error?.message || 'Meta Graph API rejected the post.',
        };
      }

      return {
        success: true,
        postId: data.post_id || data.id,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error publishing to Facebook Page.',
      };
    }
  },
};
