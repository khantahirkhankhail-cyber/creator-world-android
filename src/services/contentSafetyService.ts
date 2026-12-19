// Creator World - Family Friendly Content Safety
// Applies to Photos, Reels, Stories, Posts and AI content.

export type SafetyStatus =
  | 'approved'
  | 'blocked'
  | 'review_required';

export interface SafetyResult {
  status: SafetyStatus;
  message: string;
}

const BLOCKED_TERMS = [
  'nude',
  'nudity',
  'naked',
  'topless',
  'underwear',
  'lingerie',
  'porn',
  'pornography',
  'xxx',
  'sexually explicit',
  'explicit sexual',
  'bikini',
  'bikini photo',
  'adult content',
  'فحش',
  'عریاں',
  'نیم عریاں',
  'بے لباس',
  'ننگا',
  'ننگی',
  'فحش تصویر',
];

export const contentSafetyService = {
  checkText(text: string): SafetyResult {
    const normalized = (text || '').toLowerCase();

    const blocked = BLOCKED_TERMS.some(term =>
      normalized.includes(term)
    );

    if (blocked) {
      return {
        status: 'blocked',
        message:
          'یہ مواد Creator World کی Family-Friendly پالیسی کے خلاف ہے۔',
      };
    }

    return {
      status: 'approved',
      message: 'Text check passed.',
    };
  },

  checkMedia(file?: File): SafetyResult {
    if (!file) {
      return {
        status: 'blocked',
        message: 'تصویر یا ویڈیو منتخب کریں۔',
      };
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
    ];

    if (!allowedTypes.includes(file.type)) {
      return {
        status: 'blocked',
        message: 'یہ تصویر یا ویڈیو فارمیٹ اجازت یافتہ نہیں۔',
      };
    }

    // File type and name cannot confirm clothing or nudity.
    // Visual moderation must happen before publication.
    return {
      status: 'review_required',
      message:
        'اس تصویر یا ویڈیو کو شائع کرنے سے پہلے بصری جانچ ضروری ہے۔',
    };
  },

  checkContent(text: string, file?: File): SafetyResult {
    const textResult = this.checkText(text);

    if (textResult.status === 'blocked') {
      return textResult;
    }

    if (file) {
      return this.checkMedia(file);
    }

    return textResult;
  },
};
