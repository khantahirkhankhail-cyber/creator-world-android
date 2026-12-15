export interface ReelItem {
  id: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  isDemo?: boolean;
  caption: string;
  audioTitle: string;
  videoUrl: string;
  videoPosterUrl?: string;
  accentGradient?: string;
  likes: number;
  likedByMe: boolean;
}
