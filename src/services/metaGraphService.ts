import { FacebookPageAccount } from '../types';

// Facebook Graph API
const GRAPH_API_VERSION = 'v26.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export interface MetaPublishResult {
  success: boolean;
  postId?: string;
  error?: string;
}

type MetaApiError = {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
};

function getApiError(data: MetaApiError, fallback: string): string {
  return data.error?.message || fallback;
}

async function readResponse(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export const metaGraphService = {
  getApiVersion(): string {
    return GRAPH_API_VERSION;
  },

  // Facebook Pages حاصل کریں
  async fetchManagedPages(
    userAccessToken: string
  ): Promise<{
    pages: FacebookPageAccount[];
    error?: string;
  }> {
    const cleanToken = userAccessToken.trim();

    if (!cleanToken) {
      return {
        pages: [],
        error: 'Meta User Access Token درج کریں۔',
      };
    }

    try {
      const url =
        `${GRAPH_BASE}/me/accounts` +
        `?fields=id,name,category,access_token,picture{url}` +
        `&access_token=${encodeURIComponent(cleanToken)}`;

      const response = await fetch(url);
      const data = await readResponse(response);

      if (!response.ok || data.error) {
        return {
          pages: [],
          error: getApiError(
            data,
            'Meta نے Token کی درخواست قبول نہیں کی۔'
          ),
        };
      }

      const rawPages = Array.isArray(data.data) ? data.data : [];

      const pages: FacebookPageAccount[] = rawPages
        .filter(
          (item: any) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.name === 'string'
        )
        .map((item: any) => ({
          id: item.id,
          name: item.name,
          category: item.category || 'Facebook Page',
          accessToken: item.access_token || '',
          pictureUrl:
            item.picture?.data?.url || '',
          connectedAt: new Date().toLocaleDateString(),
        }));

      if (pages.length === 0) {
        return {
          pages: [],
          error:
            'اس Token کے ساتھ کوئی Facebook Page نہیں ملا۔ Permissions اور Page access چیک کریں۔',
        };
      }

      return { pages };
    } catch (error) {
      return {
        pages: [],
        error:
          error instanceof Error
            ? error.message
            : 'Facebook سے رابطہ نہیں ہو سکا۔ Internet چیک کریں۔',
      };
    }
  },

  // Gallery سے تصویر Facebook Page پر Publish کریں
  async publishImageFileToPage(params: {
    pageId: string;
    pageAccessToken: string;
    message: string;
    imageFile: File;
  }): Promise<MetaPublishResult> {
    const {
      pageId,
      pageAccessToken,
      message,
      imageFile,
    } = params;

    if (!pageId || !pageAccessToken) {
      return {
        success: false,
        error: 'Page ID یا Page Access Token موجود نہیں۔',
      };
    }

    if (!imageFile || !imageFile.type.startsWith('image/')) {
      return {
        success: false,
        error: 'درست تصویر منتخب کریں۔',
      };
    }

    const maxSize = 10 * 1024 * 1024;

    if (imageFile.size > maxSize) {
      return {
        success: false,
        error: 'تصویر 10 MB سے بڑی ہے۔ چھوٹی تصویر منتخب کریں۔',
      };
    }

    try {
      const form = new FormData();

      form.append('access_token', pageAccessToken);
      form.append('source', imageFile, imageFile.name);
      form.append(
        'caption',
        message.trim() || 'Posted from Creator World'
      );

      const response = await fetch(
        `${GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`,
        {
          method: 'POST',
          body: form,
        }
      );

      const data = await readResponse(response);

      if (!response.ok || data.error) {
        return {
          success: false,
          error: getApiError(
            data,
            'Facebook تصویر اپ لوڈ نہیں کر سکا۔'
          ),
        };
      }

      const postId = data.post_id || data.id;

      if (!postId) {
        return {
          success: false,
          error:
            'Meta نے کامیابی کی تصدیق کے لیے Post ID واپس نہیں دی۔',
        };
      }

      return {
        success: true,
        postId,
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'تصویر اپ لوڈ کرتے وقت Network Error آیا۔',
      };
    }
  },

  // Text یا Online Image URL سے Facebook Post کریں
  async publishToPage(params: {
    pageId: string;
    pageAccessToken: string;
    message: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
  }): Promise<MetaPublishResult> {
    const {
      pageId,
      pageAccessToken,
      message,
      mediaUrl,
      mediaType,
    } = params;

    if (!pageId || !pageAccessToken) {
      return {
        success: false,
        error: 'Page ID یا Page Access Token موجود نہیں۔',
      };
    }

    if (mediaType === 'video') {
      return {
        success: false,
        error:
          'Video Publishing ابھی اس فیچر میں فعال نہیں ہے۔',
      };
    }

    if (mediaUrl && mediaType === 'image') {
      if (
        !mediaUrl.startsWith('https://') &&
        !mediaUrl.startsWith('http://')
      ) {
        return {
          success: false,
          error: 'تصویر کا درست HTTP یا HTTPS URL درج کریں۔',
        };
      }
    }

    try {
      const hasImage =
        Boolean(mediaUrl) && mediaType === 'image';

      const endpoint = hasImage
        ? `${GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`
        : `${GRAPH_BASE}/${encodeURIComponent(pageId)}/feed`;

      const body = new URLSearchParams();

      body.set('access_token', pageAccessToken);

      if (hasImage && mediaUrl) {
        body.set('url', mediaUrl);
        body.set(
          'caption',
          message.trim() || 'Posted from Creator World'
        );
      } else {
        if (!message.trim()) {
          return {
            success: false,
            error: 'Facebook Post کا Text لکھیں۔',
          };
        }

        body.set('message', message.trim());
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type':
            'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      const data = await readResponse(response);

      if (!response.ok || data.error) {
        return {
          success: false,
          error: getApiError(
            data,
            'Facebook نے Post قبول نہیں کی۔'
          ),
        };
      }

      const postId = data.post_id || data.id;

      if (!postId) {
        return {
          success: false,
          error:
            'Meta نے کامیابی کی تصدیق کے لیے Post ID واپس نہیں دی۔',
        };
      }

      return {
        success: true,
        postId,
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Facebook پر Publish کرتے وقت Network Error آیا۔',
      };
    }
  },
};
