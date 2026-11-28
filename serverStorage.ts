import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { getUserDataDir, WorkspaceMode } from './serverUsers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORAGE_DIR = path.join(__dirname, 'storage');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const LEGACY_BACKUP_DIR = path.join(STORAGE_DIR, 'legacy-backup');
const PRIVATE_ALINA_ASSETS_DIR = path.join(STORAGE_DIR, 'private-alina', 'assets');
const SOURCE_ALINA_IMAGES_DIR = path.join(__dirname, 'src', 'assets', 'images');

if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(LEGACY_BACKUP_DIR)) fs.mkdirSync(LEGACY_BACKUP_DIR, { recursive: true });
if (!fs.existsSync(PRIVATE_ALINA_ASSETS_DIR)) fs.mkdirSync(PRIVATE_ALINA_ASSETS_DIR, { recursive: true });

function rewriteAlinaAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/src/assets/images/')) {
    return `/api/private-alina/media/${path.basename(url)}`;
  }
  return url;
}

export function getPrivateAlinaAssetPath(filename: string): string | null {
  const safeName = path.basename(filename || '');
  if (!safeName || safeName === '.' || safeName === '..') return null;
  const vaultPath = path.join(PRIVATE_ALINA_ASSETS_DIR, safeName);
  if (fs.existsSync(vaultPath)) return vaultPath;
  const legacySrcPath = path.join(SOURCE_ALINA_IMAGES_DIR, safeName);
  if (fs.existsSync(legacySrcPath)) return legacySrcPath;
  return null;
}

export function ensureLegacyBackupsAndPrivateVault(): {
  backedUpFiles: string[];
  privateAssetsCopied: string[];
} {
  const backedUpFiles: string[] = [];
  const privateAssetsCopied: string[] = [];

  const legacyFiles = [
    'photos-db.json',
    'reels-db.json',
    'posts-db.json',
    'stories-db.json',
    'reel-reports.json',
  ];

  for (const fname of legacyFiles) {
    const src = path.join(STORAGE_DIR, fname);
    const dest = path.join(LEGACY_BACKUP_DIR, fname);
    if (fs.existsSync(src) && !fs.existsSync(dest)) {
      try {
        fs.copyFileSync(src, dest);
        backedUpFiles.push(fname);
      } catch (err) {
        console.error(`Failed to back up legacy file ${fname}:`, err);
      }
    }
  }

  if (fs.existsSync(SOURCE_ALINA_IMAGES_DIR)) {
    try {
      const files = fs.readdirSync(SOURCE_ALINA_IMAGES_DIR);
      for (const file of files) {
        if (!/\.(jpg|jpeg|png|webp)$/i.test(file)) continue;
        const src = path.join(SOURCE_ALINA_IMAGES_DIR, file);
        const dest = path.join(PRIVATE_ALINA_ASSETS_DIR, file);
        if (!fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
          privateAssetsCopied.push(file);
        }
      }
    } catch (err) {
      console.error('Failed to populate private Alina asset vault:', err);
    }
  }

  return { backedUpFiles, privateAssetsCopied };
}

function getUserUploadsDir(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const dir = path.join(UPLOADS_DIR, safeId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getSafeUserId(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, '');
}

// ==========================================
// DAILY PHOTOS PERSISTENCE (PER-USER ISOLATED)
// ==========================================
export interface StoredSlotPhoto {
  id: string;
  slotNumber: number;
  timeSlot: string;
  title: string;
  culture: 'pakistani' | 'western';
  outfit: string;
  jewelry: string;
  hairstyle: string;
  location: string;
  aspectRatio: '9:16';
  generated: boolean;
  imageUrl: string | null;
  contentHash?: string | null;
  uploadedAt?: string | null;
  caption: string;
  hashtags: string[];
  engagementHook: string;
  prompt: string;
  status: 'published' | 'scheduled' | 'draft' | 'pending' | 'failed';
  scheduledTime: string;
  scheduledDate?: string;
  metaPublished?: {
    facebook?: boolean;
    pageId?: string;
    pageName?: string;
    postId?: string;
    permalink?: string;
  };
}

export function createDefaultSlotsForDate(
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredSlotPhoto[] {
  if (workspaceMode !== 'alina_private') {
    const standardSlots = [
      { n: 1, t: '08:00 AM', label: '08:00 AM · Morning Editorial', culture: 'western' as const, title: 'Slot #1 · Morning Studio Look', loc: 'Studio Space' },
      { n: 2, t: '09:30 AM', label: '09:30 AM · Heritage & Classic', culture: 'pakistani' as const, title: 'Slot #2 · Cultural Feature Look', loc: 'Heritage Courtyard' },
      { n: 3, t: '11:00 AM', label: '11:00 AM · Daytime Streetwear', culture: 'western' as const, title: 'Slot #3 · City Walk Editorial', loc: 'Downtown Avenue' },
      { n: 4, t: '12:30 PM', label: '12:30 PM · Midday Outfit Drop', culture: 'pakistani' as const, title: 'Slot #4 · Embroidered Collection', loc: 'Pavilion Terrace' },
      { n: 5, t: '02:15 PM', label: '02:15 PM · Afternoon Portrait', culture: 'western' as const, title: 'Slot #5 · Portrait Close-Up', loc: 'Minimalist Backdrop' },
      { n: 6, t: '04:00 PM', label: '04:00 PM · Lifestyle Feature', culture: 'western' as const, title: 'Slot #6 · Studio Lifestyle', loc: 'Lounge Interior' },
      { n: 7, t: '05:30 PM', label: '05:30 PM · Golden Hour Drop', culture: 'pakistani' as const, title: 'Slot #7 · Sunset Heritage Look', loc: 'Garden Courtyard' },
      { n: 8, t: '07:15 PM', label: '07:15 PM · Evening Showcase', culture: 'western' as const, title: 'Slot #8 · Evening Satin Look', loc: 'Rooftop Terrace' },
      { n: 9, t: '08:45 PM', label: '08:45 PM · Night Elegance', culture: 'pakistani' as const, title: 'Slot #9 · Festive Night Ensemble', loc: 'Evening Pavilion' },
      { n: 10, t: '10:00 PM', label: '10:00 PM · Nightcap Sign-Off', culture: 'western' as const, title: 'Slot #10 · Closing Studio Frame', loc: 'Home Studio' },
    ];
    return standardSlots.map((item) => ({
      id: `${dateStr}-slot-${item.n}`,
      slotNumber: item.n,
      timeSlot: item.label,
      title: item.title,
      culture: item.culture,
      outfit: 'Custom creator wardrobe ensemble',
      jewelry: 'Signature accessories',
      hairstyle: 'Signature studio styling',
      location: item.loc,
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: `Today’s curated 9:16 post in ${item.loc}. Sharing clean visuals and daily consistency with our Facebook Page community. ✨`,
      hashtags: ['#CreatorWorld', '#FacebookPage', '#ContentCreator', '#DailyDrop', '#OOTD'],
      engagementHook: 'Which detail in today’s post stands out most to you?',
      prompt: `Vertical 9:16 creator portrait at ${item.loc}.`,
      status: 'pending',
      scheduledTime: item.t,
      scheduledDate: dateStr,
    }));
  }

  return [
    {
      id: `${dateStr}-slot-1`,
      slotNumber: 1,
      timeSlot: '07:30 AM · Morning Awakening',
      title: 'Slot #1 · Royal Anarkali Dawn',
      culture: 'pakistani',
      outfit: 'Blush & gold raw silk Anarkali gown with zardozi embroidery & sheer net dupatta',
      jewelry: 'Kundan Polki choker with emerald drop beads, gold jhumkas, rose-gold watch',
      hairstyle: 'Cascading soft honey-caramel balayage waves',
      location: 'Heritage Mirror Courtyard',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Dawn breaks over the courtyard. Wrapped in blush raw silk and gold zardozi — setting an intentional tone for today. 🌸✨',
      hashtags: ['#CreatorWorld', '#PakistaniCouture', '#AnarkaliElegance', '#MorningAesthetic', '#OOTD'],
      engagementHook: 'What is your favorite traditional outfit silhouette?',
      prompt: 'Editorial vertical 9:16 portrait in raw silk Anarkali in soft morning light.',
      status: 'pending',
      scheduledTime: '07:30 AM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-2`,
      slotNumber: 2,
      timeSlot: '09:00 AM · City Tailoring Walk',
      title: 'Slot #2 · Avenue Tailoring',
      culture: 'western',
      outfit: 'Double-breasted blush-pink wool blazer with pressed cigarette trousers & ivory silk camisole',
      jewelry: '18k rose-gold wristwatch, layered medallion chain, micro-hoop earrings',
      hairstyle: 'Polished effortless blowout waves',
      location: 'Avenue Montaigne, Paris',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Soft tailoring on golden city avenues. When morning light meets clean lines, confidence becomes effortless. ✨☕',
      hashtags: ['#CreatorWorld', '#TailoredChic', '#BlushSuit', '#QuietLuxury', '#StreetStyle'],
      engagementHook: 'Do you prefer sharp tailoring or relaxed silhouettes for your morning?',
      prompt: 'Vertical 9:16 fashion portrait in tailored blush wool suit.',
      status: 'pending',
      scheduledTime: '09:00 AM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-3`,
      slotNumber: 3,
      timeSlot: '10:45 AM · Heritage Architecture',
      title: 'Slot #3 · Organza Peshwas Majesty',
      culture: 'pakistani',
      outfit: 'Rose-gold and blush organza Peshwas dress with gold tilla embroidery & hand-sewn pearls',
      jewelry: 'Antique gold filigree jhumkas, rose-gold watch, delicate pearl bangles',
      hairstyle: 'Side-swept glossy waves',
      location: 'Pavilion Courtyard',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'The whisper of pure organza under morning skies. Every fold and pearl placed with intentional artistry. 🕊️🌿',
      hashtags: ['#PeshwasDress', '#CreatorWorld', '#PakistaniFashion', '#HeritageGlow', '#DesiFashion'],
      engagementHook: 'Do you love traditional organza or heavy silk craftsmanship?',
      prompt: 'Vertical 9:16 portrait in embroidered organza Peshwas.',
      status: 'pending',
      scheduledTime: '10:45 AM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-4`,
      slotNumber: 4,
      timeSlot: '12:30 PM · Terrace Cafe Moment',
      title: 'Slot #4 · Penthouse Terrace Silk',
      culture: 'western',
      outfit: 'Champagne-blush silk satin slip dress layered with lightweight cream cashmere wrap',
      jewelry: 'Rose-gold link watch, 14k gold paperclip bracelet, delicate bar necklace',
      hairstyle: 'Sleek high-gloss low chignon bun',
      location: 'Rooftop Terrace overlooking City Skyline',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Afternoon sunlit espresso overlooking the rooftops. Pure silk, pure stillness. 🤍☕',
      hashtags: ['#CreatorWorld', '#SilkSlipDress', '#QuietGlamour', '#AfternoonAesthetic', '#FashionDiary'],
      engagementHook: 'Morning coffee or afternoon iced matcha?',
      prompt: 'Vertical 9:16 portrait in champagne-blush silk slip dress.',
      status: 'pending',
      scheduledTime: '12:30 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-5`,
      slotNumber: 5,
      timeSlot: '02:15 PM · Festive Courtyard',
      title: 'Slot #5 · Heirloom Silk Gharara',
      culture: 'pakistani',
      outfit: 'Rose-mauve pure silk Gharara set with hand-worked zardozi jaal & vintage gota trim',
      jewelry: 'Statement pearl maang tikka, heirloom jhumkas, rose-gold timepiece',
      hairstyle: 'Voluminous soft waves with delicate pearl hairpins',
      location: 'Historic Sandstone Arches',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Celebration of ancestral grace in hand-worked Gharara drapes. Golden afternoon sun brings out every shimmering metallic stitch. 🕌💫',
      hashtags: ['#GhararaLove', '#CreatorWorld', '#TraditionalGlamour', '#CoutureChronicles', '#HeritageStyle'],
      engagementHook: 'Which Pakistani heritage color palette is your all-time favorite?',
      prompt: 'Vertical 9:16 portrait in silk Gharara with zardozi jaal.',
      status: 'pending',
      scheduledTime: '02:15 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-6`,
      slotNumber: 6,
      timeSlot: '04:00 PM · Studio Living Suite',
      title: 'Slot #6 · Home Studio Lounge',
      culture: 'western',
      outfit: 'Blush-pink cashmere knit sweater paired with ivory pleated wide-leg trousers',
      jewelry: 'Rose-gold watch, layered medallion necklace, dainty bracelet',
      hairstyle: 'Relaxed loose waves',
      location: 'Creator Lounge Suite (Bouclé Sofa & Marble Hearth)',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Finding serenity indoors. Soft cashmere textures, fresh peonies, and afternoon shadows across the studio lounge. 🌸🕯️',
      hashtags: ['#CreatorAtHome', '#CreatorWorld', '#BoucleSofa', '#InteriorStyle', '#QuietLuxury'],
      engagementHook: 'What is your favorite detail of a cozy luxury living space?',
      prompt: 'Vertical 9:16 portrait in blush knit sweater and ivory trousers.',
      status: 'pending',
      scheduledTime: '04:00 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-7`,
      slotNumber: 7,
      timeSlot: '05:30 PM · Golden Hour Heritage',
      title: 'Slot #7 · Chikankari Sunset Sharara',
      culture: 'pakistani',
      outfit: 'Powder-blush shadow-work Chikankari georgette Sharara with mukaish stars',
      jewelry: 'Delicate pearl drop earrings, rose-gold watch, fine gold kadas',
      hairstyle: 'Half-up twisted caramel waves',
      location: 'Terraced Royal Garden Fountains',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Golden hour shadows lengthening across the garden fountains. Delicate Chikankari embroidery catching the sunset glow. 🌅',
      hashtags: ['#ChikankariLuxe', '#GoldenHour', '#ShararaSet', '#CreatorWorld', '#DesiCouture'],
      engagementHook: 'Do you love sunset garden photoshoots?',
      prompt: 'Vertical 9:16 portrait in Chikankari georgette Sharara.',
      status: 'pending',
      scheduledTime: '05:30 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-8`,
      slotNumber: 8,
      timeSlot: '07:15 PM · Twilight Evening',
      title: 'Slot #8 · Evening Couture Satin',
      culture: 'western',
      outfit: 'Sculpted dusty-rose liquid satin evening gown with delicate cowl neckline',
      jewelry: 'Drop freshwater pearl earrings, rose-gold watch, dainty chain bracelet',
      hairstyle: 'High-volume runway waves swept to one shoulder',
      location: 'City Gala Colonnade',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Stepping into evening hours under warm chandelier lights. Liquid satin that moves like water. 🌙💫',
      hashtags: ['#EveningGown', '#TwilightStyle', '#LiquidSatin', '#CreatorWorld', '#GalaReady'],
      engagementHook: 'Satin gown or tailored cocktail suit for an evening gala?',
      prompt: 'Vertical 9:16 portrait in dusty rose satin evening gown.',
      status: 'pending',
      scheduledTime: '07:15 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-9`,
      slotNumber: 9,
      timeSlot: '08:45 PM · Candlelit Heritage',
      title: 'Slot #9 · Velvet Angrakha Showcase',
      culture: 'pakistani',
      outfit: 'Deep blush silk velvet Angrakha dress with antique dabka & naqshi hand-work',
      jewelry: 'Heirloom Polki necklace with cascading pearl strands, traditional ring',
      hairstyle: 'Sleek center-parted regal waves',
      location: 'Candlelit Royal Haveli Pavilion',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'Candlelight and royal handloom silk velvet. Paying homage to timeless evening grandeur. 🏛️✨',
      hashtags: ['#VelvetAngrakha', '#PolkiJewelry', '#RoyalHaveli', '#CreatorWorld', '#CoutureNight'],
      engagementHook: 'Describe this royal evening look in just one emoji!',
      prompt: 'Vertical 9:16 portrait in velvet Angrakha with Polki jewelry.',
      status: 'pending',
      scheduledTime: '08:45 PM',
      scheduledDate: dateStr,
    },
    {
      id: `${dateStr}-slot-10`,
      slotNumber: 10,
      timeSlot: '10:00 PM · Nightcap Reflection',
      title: 'Slot #10 · Evening Cashmere Lounge',
      culture: 'western',
      outfit: 'Monochrome blush silk pajama set draped with a heavy cable-knit cashmere cardigan',
      jewelry: 'Rose-gold watch, delicate single gold bangle, micro diamond studs',
      hairstyle: 'Relaxed undone waves',
      location: 'Studio Marble Fireplace Hearth',
      aspectRatio: '9:16',
      generated: false,
      imageUrl: null,
      caption: 'The city quiets down. Warm tea, glowing hearth, reflecting on another productive day of creating. Rest well! 🕊️🌙',
      hashtags: ['#CreatorWorld', '#CashmereMoments', '#EveningReflection', '#GoodnightWorld'],
      engagementHook: 'What was your favorite creative moment from today?',
      prompt: 'Vertical 9:16 portrait in blush silk pajamas and cashmere cardigan.',
      status: 'pending',
      scheduledTime: '10:00 PM',
      scheduledDate: dateStr,
    },
  ];
}

function readPhotosDb(userId: string): Record<string, StoredSlotPhoto[]> {
  const filePath = path.join(getUserDataDir(userId), 'photos-db.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading user photos DB:', err);
  }
  return {};
}

function writePhotosDb(userId: string, db: Record<string, StoredSlotPhoto[]>): void {
  const filePath = path.join(getUserDataDir(userId), 'photos-db.json');
  try {
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing user photos DB:', err);
  }
}

export function computeImageHash(base64Data: string): string {
  const raw = base64Data.includes('base64,') ? base64Data.split('base64,')[1] : base64Data;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function getDailyPhotos(
  userId: string,
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredSlotPhoto[] {
  const db = readPhotosDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultSlotsForDate(dateStr, workspaceMode);
    writePhotosDb(userId, db);
  }
  return db[dateStr];
}

export function saveSlotPhoto(
  userId: string,
  dateStr: string,
  slotNumber: number,
  imageBase64: string,
  customDetails?: Partial<StoredSlotPhoto>,
  workspaceMode: WorkspaceMode = 'creator_standard'
): { success: boolean; slot?: StoredSlotPhoto; duplicate?: boolean; duplicateSlot?: number; message?: string } {
  const isPrivateRef =
    typeof imageBase64 === 'string' &&
    (imageBase64.startsWith('/src/assets/images/') || imageBase64.startsWith('/api/private-alina/'));
  if (isPrivateRef && workspaceMode !== 'alina_private') {
    return {
      success: false,
      message: 'Forbidden: Private Alina Rose brand assets are inaccessible to standard Creator World accounts.',
    };
  }

  const db = readPhotosDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultSlotsForDate(dateStr, workspaceMode);
  }

  const slots = db[dateStr];
  const targetIndex = slots.findIndex((s) => s.slotNumber === slotNumber);
  if (targetIndex === -1) {
    return { success: false, message: `Invalid slot number: ${slotNumber}` };
  }

  const hash = computeImageHash(imageBase64);
  const existingSlotWithHash = slots.find(
    (s) => s.slotNumber !== slotNumber && s.contentHash === hash && s.imageUrl
  );

  if (existingSlotWithHash) {
    return {
      success: false,
      duplicate: true,
      duplicateSlot: existingSlotWithHash.slotNumber,
      message: `Duplicate image detected! This exact image is already uploaded in Slot #${existingSlotWithHash.slotNumber}.`,
    };
  }

  let finalImageUrl = imageBase64;
  const userUploadsDir = getUserUploadsDir(userId);
  const safeUser = getSafeUserId(userId);

  if (imageBase64.startsWith('data:image')) {
    const extMatch = imageBase64.match(/data:image\/([a-zA-Z0-9]+);base64,/);
    const ext = extMatch ? extMatch[1].replace('jpeg', 'jpg') : 'jpg';
    const base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9]+;base64,/, '');
    const filename = `daily_${dateStr.replace(/-/g, '')}_slot${slotNumber}_${Date.now()}.${ext}`;
    const filePath = path.join(userUploadsDir, filename);

    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    finalImageUrl = `/uploads/${safeUser}/${filename}`;
  } else if (imageBase64.startsWith('/src/assets/images/')) {
    finalImageUrl = `/api/private-alina/media/${path.basename(imageBase64)}`;
  } else if (imageBase64.startsWith('/')) {
    finalImageUrl = imageBase64;
  }

  // Clean up previous uploaded disk file on replace if not used elsewhere on this date
  const prevUrl = slots[targetIndex].imageUrl;
  if (prevUrl && prevUrl !== finalImageUrl && prevUrl.startsWith(`/uploads/${safeUser}/`)) {
    const prevName = path.basename(prevUrl.split('?')[0]);
    const stillUsedElsewhere = slots.some(
      (s, idx) => idx !== targetIndex && s.imageUrl && path.basename(s.imageUrl.split('?')[0]) === prevName
    );
    if (!stillUsedElsewhere) {
      const prevPath = path.join(userUploadsDir, prevName);
      if (fs.existsSync(prevPath)) {
        try {
          fs.unlinkSync(prevPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }

  const updatedSlot: StoredSlotPhoto = {
    ...slots[targetIndex],
    ...customDetails,
    imageUrl: finalImageUrl,
    contentHash: hash,
    generated: true,
    status: slots[targetIndex].status === 'published' ? 'published' : 'scheduled',
    scheduledDate: customDetails?.scheduledDate || slots[targetIndex].scheduledDate || dateStr,
    uploadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  slots[targetIndex] = updatedSlot;
  writePhotosDb(userId, db);
  return { success: true, slot: updatedSlot };
}

export function updateSlotLookDetails(
  userId: string,
  dateStr: string,
  slotNumber: number,
  updates: Partial<Pick<StoredSlotPhoto, 'title' | 'culture' | 'outfit' | 'jewelry' | 'hairstyle' | 'location'>>,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredSlotPhoto | null {
  const db = readPhotosDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultSlotsForDate(dateStr, workspaceMode);
  }
  const slots = db[dateStr];
  const idx = slots.findIndex((s) => s.slotNumber === slotNumber);
  if (idx === -1) return null;

  slots[idx] = {
    ...slots[idx],
    ...(updates.title !== undefined ? { title: updates.title } : {}),
    ...(updates.culture !== undefined ? { culture: updates.culture } : {}),
    ...(updates.outfit !== undefined ? { outfit: updates.outfit } : {}),
    ...(updates.jewelry !== undefined ? { jewelry: updates.jewelry } : {}),
    ...(updates.hairstyle !== undefined ? { hairstyle: updates.hairstyle } : {}),
    ...(updates.location !== undefined ? { location: updates.location } : {}),
  };
  writePhotosDb(userId, db);
  return slots[idx];
}

export function updateSlotPhotoDirect(
  userId: string,
  dateStr: string,
  slotIdOrNumber: string | number,
  updates: Partial<StoredSlotPhoto>
): StoredSlotPhoto | null {
  const db = readPhotosDb(userId);
  if (!db[dateStr]) return null;
  const slots = db[dateStr];
  const idx = slots.findIndex(
    (s) => s.id === slotIdOrNumber || s.slotNumber === Number(slotIdOrNumber)
  );
  if (idx === -1) return null;
  slots[idx] = { ...slots[idx], ...updates };
  writePhotosDb(userId, db);
  return slots[idx];
}

export function deleteSlotPhoto(userId: string, dateStr: string, slotNumber: number): StoredSlotPhoto | null {
  const db = readPhotosDb(userId);
  if (!db[dateStr]) return null;

  const slots = db[dateStr];
  const targetIndex = slots.findIndex((s) => s.slotNumber === slotNumber);
  if (targetIndex === -1) return null;

  const current = slots[targetIndex];
  const safeUser = getSafeUserId(userId);
  if (current.imageUrl && current.imageUrl.startsWith(`/uploads/${safeUser}/`)) {
    const fileName = path.basename(current.imageUrl);
    const fullPath = path.join(getUserUploadsDir(userId), fileName);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (e) {
        console.warn('Could not remove file:', e);
      }
    }
  }

  slots[targetIndex] = {
    ...current,
    imageUrl: null,
    contentHash: null,
    generated: false,
    status: 'pending',
    uploadedAt: null,
  };

  writePhotosDb(userId, db);
  return slots[targetIndex];
}

export function updateSlotCaption(
  userId: string,
  dateStr: string,
  slotNumber: number,
  caption: string,
  hashtags: string[],
  engagementHook: string
): StoredSlotPhoto | null {
  const db = readPhotosDb(userId);
  if (!db[dateStr]) return null;

  const slots = db[dateStr];
  const targetIndex = slots.findIndex((s) => s.slotNumber === slotNumber);
  if (targetIndex === -1) return null;

  slots[targetIndex] = {
    ...slots[targetIndex],
    caption,
    hashtags,
    engagementHook,
  };

  writePhotosDb(userId, db);
  return slots[targetIndex];
}

export function getAvailableDates(userId: string): { date: string; uploadedCount: number }[] {
  const db = readPhotosDb(userId);
  const dates = Object.keys(db).sort().reverse();
  return dates.map((date) => {
    const count = db[date].filter((s) => s.imageUrl && s.imageUrl.length > 0).length;
    return { date, uploadedCount: count };
  });
}

// ==========================================
// DAILY TEXT POSTS PERSISTENCE (PER-USER)
// ==========================================
export interface StoredTextPost {
  id: string;
  slotNumber: number;
  type: 'Morning Mindset' | 'Style Philosophy' | 'Audience Discussion' | 'Evening Reflection';
  timeSlot: string;
  title: string;
  text: string;
  hashtags: string[];
  suggestedEngagement: string;
  status: 'published' | 'scheduled' | 'draft' | 'pending' | 'failed';
  scheduledTime: string;
  scheduledDate?: string;
  likes: number;
  comments: number;
  metaPublished?: {
    facebook?: boolean;
    pageId?: string;
    pageName?: string;
    postId?: string;
    permalink?: string;
  };
}

function createDefaultPosts(dateStr: string): StoredTextPost[] {
  return [
    {
      id: `${dateStr}-post-1`,
      slotNumber: 1,
      type: 'Morning Mindset',
      timeSlot: '08:15 AM · Morning Energy',
      title: 'Intentional Living & Creative Clarity',
      text: 'Good morning, creators. True presence is not about demanding attention; it is about showing up with clarity and consistency every single day. Starting today focused, grateful, and ready to build something unforgettable. 🌸✨',
      hashtags: ['#CreatorWorld', '#MorningMindset', '#IntentionalLiving', '#FacebookCreator'],
      suggestedEngagement: 'What intention are you setting for your morning?',
      status: 'pending',
      scheduledTime: '08:15 AM',
      scheduledDate: dateStr,
      likes: 0,
      comments: 0,
    },
    {
      id: `${dateStr}-post-2`,
      slotNumber: 2,
      type: 'Style Philosophy',
      timeSlot: '11:45 AM · Editorial Tips',
      title: 'The Power of Signature Visual Identity',
      text: 'Today’s creator insight: keep your visual palette cohesive across your weekly drops. Whether you share editorial portraits, studio stories, or quick lifestyle updates, recognizable tone builds instant audience trust. 🤍⌚',
      hashtags: ['#CreatorStrategy', '#VisualIdentity', '#BrandConsistency', '#QuietLuxury'],
      suggestedEngagement: 'Which color palette defines your creative brand right now?',
      status: 'pending',
      scheduledTime: '11:45 AM',
      scheduledDate: dateStr,
      likes: 0,
      comments: 0,
    },
    {
      id: `${dateStr}-post-3`,
      slotNumber: 3,
      type: 'Audience Discussion',
      timeSlot: '03:15 PM · Community Poll',
      title: 'Weekly Content Poll for Our Page',
      text: 'I want to hear from our community directly! For tomorrow’s Facebook Page series, which format should we prioritize first?\n\n1️⃣ Behind-the-scenes studio photos\n2️⃣ 9:16 vertical lifestyle video\n\nDrop 1 or 2 in the comments! 💬👇',
      hashtags: ['#CommunityPoll', '#CreatorWorld', '#FacebookPage', '#ContentCreation'],
      suggestedEngagement: 'Reply 1 or 2 — we read every single comment!',
      status: 'pending',
      scheduledTime: '03:15 PM',
      scheduledDate: dateStr,
      likes: 0,
      comments: 0,
    },
    {
      id: `${dateStr}-post-4`,
      slotNumber: 4,
      type: 'Evening Reflection',
      timeSlot: '08:30 PM · Nightcap Reflection',
      title: 'Evening Gratitude & Tomorrow’s Goals',
      text: 'Winding down after a full day of publishing, editing, and connecting with everyone here. Grateful for every comment, share, and encouraging message. Tomorrow brings fresh ideas—rest well tonight. 🕯️✨',
      hashtags: ['#EveningReflection', '#CreatorWorld', '#Gratitude', '#Goodnight'],
      suggestedEngagement: 'Share one win from your day in the comments below.',
      status: 'pending',
      scheduledTime: '08:30 PM',
      scheduledDate: dateStr,
      likes: 0,
      comments: 0,
    },
  ];
}

function readPostsDb(userId: string): Record<string, StoredTextPost[]> {
  const filePath = path.join(getUserDataDir(userId), 'posts-db.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading user posts DB:', err);
  }
  return {};
}

function writePostsDb(userId: string, db: Record<string, StoredTextPost[]>): void {
  const filePath = path.join(getUserDataDir(userId), 'posts-db.json');
  try {
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing user posts DB:', err);
  }
}

export function getDailyPosts(userId: string, dateStr: string): StoredTextPost[] {
  const db = readPostsDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultPosts(dateStr);
    writePostsDb(userId, db);
  }
  return db[dateStr];
}

export function updateTextPost(
  userId: string,
  dateStr: string,
  postId: string,
  updates: Partial<StoredTextPost>
): StoredTextPost | null {
  const db = readPostsDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultPosts(dateStr);
  }

  const posts = db[dateStr];
  const idx = posts.findIndex((p) => p.id === postId || p.slotNumber === updates.slotNumber);
  if (idx === -1) return null;

  posts[idx] = { ...posts[idx], ...updates };
  writePostsDb(userId, db);
  return posts[idx];
}

// ==========================================
// DAILY STORIES PERSISTENCE (PER-USER)
// ==========================================
export interface StoredStory {
  id: string;
  slotNumber: number;
  timeSlot: string;
  title: string;
  imageUrl: string;
  interactiveType: 'poll' | 'slider' | 'qa' | 'countdown' | 'quiz' | 'time' | 'location' | 'music';
  interactiveData: {
    question?: string;
    options?: string[];
    votes?: number[];
    sliderEmoji?: string;
    sliderValue?: number;
    locationName?: string;
    timeString?: string;
    songTitle?: string;
    artist?: string;
    countdownTitle?: string;
  };
  caption: string;
  status: 'published' | 'scheduled' | 'draft' | 'pending' | 'failed';
  views: number;
}

function createDefaultStories(
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredStory[] {
  const storyAsset = (fname: string) =>
    workspaceMode === 'alina_private' ? `/api/private-alina/media/${fname}` : '';
  return [
    {
      id: `${dateStr}-story-1`,
      slotNumber: 1,
      timeSlot: '07:45 AM',
      title: 'Morning Matcha & Studio Check-In',
      imageUrl: storyAsset('alina_rose_home_1794102326242.jpg'),
      interactiveType: 'poll',
      interactiveData: {
        question: "Today's creative vibe:",
        options: ['Editorial Silk 🌸', 'Cozy Minimal 🤍'],
        votes: [0, 0],
      },
      caption: 'First morning check-in on Creator World. Which mood fits your day?',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-2`,
      slotNumber: 2,
      timeSlot: '08:30 AM',
      title: 'Morning Window Sunrise',
      imageUrl: storyAsset('alina_rose_home_1794102326242.jpg'),
      interactiveType: 'time',
      interactiveData: { timeString: '08:30 AM' },
      caption: 'Soft golden light through the studio windows.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-3`,
      slotNumber: 3,
      timeSlot: '09:15 AM',
      title: 'Accessory Detail Macro',
      imageUrl: storyAsset('alina_rose_portrait_1794102324574.jpg'),
      interactiveType: 'slider',
      interactiveData: {
        question: 'Rose gold obsession level:',
        sliderEmoji: '😍',
        sliderValue: 90,
      },
      caption: 'Warm metals and clean minimalist styling.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-4`,
      slotNumber: 4,
      timeSlot: '10:45 AM',
      title: 'City Boulevard Walk',
      imageUrl: storyAsset('alina_rose_street_1794102325933.jpg'),
      interactiveType: 'location',
      interactiveData: { locationName: 'Place Vendôme, Paris' },
      caption: 'En route to our next creative shoot.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-5`,
      slotNumber: 5,
      timeSlot: '12:00 PM',
      title: 'Community Q&A Session',
      imageUrl: storyAsset('alina_rose_story_1794102327127.jpg'),
      interactiveType: 'qa',
      interactiveData: { question: 'Ask anything about our Facebook Page workflow!' },
      caption: 'Answering community questions over lunch.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-6`,
      slotNumber: 6,
      timeSlot: '01:30 PM',
      title: 'Studio Fitting Preview',
      imageUrl: storyAsset('alina_rose_story_1794102327127.jpg'),
      interactiveType: 'countdown',
      interactiveData: { countdownTitle: 'New Capsule Collection Drop' },
      caption: 'Sneak peek fitting behind the scenes.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-7`,
      slotNumber: 7,
      timeSlot: '03:15 PM',
      title: 'Afternoon Espresso Quiz',
      imageUrl: storyAsset('alina_rose_street_1794102325933.jpg'),
      interactiveType: 'quiz',
      interactiveData: {
        question: 'Favorite afternoon cafe pastry?',
        options: ['Rose-Raspberry Macaron', 'Pistachio Croissant', 'Vanilla Canelé'],
        votes: [0, 0, 0],
      },
      caption: 'Quick community quiz!',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-8`,
      slotNumber: 8,
      timeSlot: '05:30 PM',
      title: 'Terrace Sunset Playlist',
      imageUrl: storyAsset('alina_rose_portrait_1794102324574.jpg'),
      interactiveType: 'music',
      interactiveData: {
        songTitle: 'Golden Hour Terrace Acoustic',
        artist: 'Creator World Audio',
      },
      caption: 'Golden hour sunset playlist.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-9`,
      slotNumber: 9,
      timeSlot: '08:00 PM',
      title: 'Evening Gala Behind the Scenes',
      imageUrl: storyAsset('alina_rose_street_1794102325933.jpg'),
      interactiveType: 'poll',
      interactiveData: {
        question: 'Rate tonight’s look:',
        options: ['10/10 Iconic 🥂', 'Timeless Elegance ✨'],
        votes: [0, 0],
      },
      caption: 'Wrapping up evening photography.',
      status: 'pending',
      views: 0,
    },
    {
      id: `${dateStr}-story-10`,
      slotNumber: 10,
      timeSlot: '09:45 PM',
      title: 'Fireplace Goodnight Sign-Off',
      imageUrl: storyAsset('alina_rose_home_1794102326242.jpg'),
      interactiveType: 'qa',
      interactiveData: { question: 'Leave a goodnight wish! 💌' },
      caption: 'Lights dimmed, fire crackling. See you tomorrow!',
      status: 'pending',
      views: 0,
    },
  ];
}

function readStoriesDb(userId: string): Record<string, StoredStory[]> {
  const filePath = path.join(getUserDataDir(userId), 'stories-db.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading user stories DB:', err);
  }
  return {};
}

function writeStoriesDb(userId: string, db: Record<string, StoredStory[]>): void {
  const filePath = path.join(getUserDataDir(userId), 'stories-db.json');
  try {
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing user stories DB:', err);
  }
}

function createDefaultStoriesWithAssets(
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredStory[] {
  const stories = createDefaultStories(dateStr, workspaceMode);
  if (workspaceMode === 'alina_private') {
    return stories.map((s) => ({
      ...s,
      imageUrl: rewriteAlinaAssetUrl(s.imageUrl) || '',
    }));
  }
  return stories.map((s) => ({
    ...s,
    imageUrl: '',
  }));
}

export function getDailyStories(
  userId: string,
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredStory[] {
  const db = readStoriesDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultStoriesWithAssets(dateStr, workspaceMode);
    writeStoriesDb(userId, db);
  }
  return db[dateStr];
}

export function updateStory(
  userId: string,
  dateStr: string,
  storyId: string,
  updates: Partial<StoredStory>,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredStory | null {
  const db = readStoriesDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultStoriesWithAssets(dateStr, workspaceMode);
  }

  const stories = db[dateStr];
  const idx = stories.findIndex((s) => s.id === storyId || s.slotNumber === updates.slotNumber);
  if (idx === -1) return null;

  stories[idx] = { ...stories[idx], ...updates };
  writeStoriesDb(userId, db);
  return stories[idx];
}

// ==========================================
// UNIFIED SCHEDULE UPDATER (PER-USER)
// ==========================================
export function updateScheduleItem(
  userId: string,
  dateStr: string,
  itemType: 'photo' | 'post' | 'story' | 'reel',
  itemId: string,
  updates: {
    scheduledDate?: string;
    scheduledTime?: string;
    status?: 'published' | 'scheduled' | 'draft' | 'pending' | 'failed';
  }
): boolean {
  if (itemType === 'photo') {
    const db = readPhotosDb(userId);
    if (!db[dateStr]) return false;
    const item = db[dateStr].find((p) => p.id === itemId);
    if (!item) return false;
    if (updates.scheduledDate) item.scheduledDate = updates.scheduledDate;
    if (updates.scheduledTime) item.scheduledTime = updates.scheduledTime;
    if (updates.status) item.status = updates.status;
    writePhotosDb(userId, db);
    return true;
  } else if (itemType === 'post') {
    const db = readPostsDb(userId);
    if (!db[dateStr]) return false;
    const item = db[dateStr].find((p) => p.id === itemId);
    if (!item) return false;
    if (updates.scheduledDate) item.scheduledDate = updates.scheduledDate;
    if (updates.scheduledTime) item.scheduledTime = updates.scheduledTime;
    if (updates.status) item.status = updates.status;
    writePostsDb(userId, db);
    return true;
  } else if (itemType === 'story') {
    const db = readStoriesDb(userId);
    if (!db[dateStr]) return false;
    const item = db[dateStr].find((s) => s.id === itemId);
    if (!item) return false;
    if (updates.scheduledTime) item.timeSlot = updates.scheduledTime;
    if (updates.status) item.status = updates.status;
    writeStoriesDb(userId, db);
    return true;
  } else if (itemType === 'reel') {
    const db = readReelsDb(userId);
    if (!db[dateStr]) return false;
    const item = db[dateStr].find((r) => r.id === itemId);
    if (!item) return false;
    if (updates.scheduledDate) item.scheduledDate = updates.scheduledDate;
    if (updates.scheduledTime) item.scheduledTime = updates.scheduledTime;
    if (updates.status) item.status = updates.status;
    writeReelsDb(userId, db);
    return true;
  }
  return false;
}

// ==========================================
// DAILY FACEBOOK VIDEOS / REELS (PER-USER)
// ==========================================
export interface StoredReel {
  id: string;
  slotNumber: number;
  timeSlot: string;
  title: string;
  culture: 'pakistani' | 'western';
  outfit: string;
  hairstyle: string;
  accessories: string;
  location: string;
  musicId: string;
  musicTitle: string;
  musicArtist: string;
  durationSec: number;
  aspectRatio: '9:16';
  generated: boolean;
  videoUrl?: string | null;
  posterUrl?: string | null;
  contentHash?: string | null;
  caption: string;
  description: string;
  hashtags: string[];
  status: 'published' | 'scheduled' | 'draft' | 'pending' | 'failed';
  scheduledDate: string;
  scheduledTime: string;
  uploadStatus: 'idle' | 'success' | 'failed';
  uploadReportMessage?: string | null;
  identityAnchorLocked: boolean;
  views: number;
  likes: number;
  createdAt?: string | null;
  metaPublished?: {
    facebook?: boolean;
    pageId?: string;
    pageName?: string;
    postId?: string;
    permalink?: string;
  };
}

export interface StoredReelUploadLog {
  id: string;
  slotNumber: number;
  reelTitle: string;
  action: 'generate' | 'upload' | 'publish_meta' | 'schedule' | 'publish';
  status: 'success' | 'failed';
  message: string;
  timestamp: string;
  platform?: string;
}

export function createDefaultReelsForDate(
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredReel[] {
  const rawList: StoredReel[] = [
    {
      id: `${dateStr}-reel-1`,
      slotNumber: 1,
      timeSlot: '08:00 AM · Heritage Morning Video',
      title: 'Video #1 · Sunrise Anarkali Courtyard',
      culture: 'pakistani',
      outfit: 'Blush & gold raw silk Anarkali with zardozi embroidery & sheer net dupatta',
      hairstyle: 'Cascading honey-caramel waves with jasmine accents',
      accessories: 'Kundan Polki choker, emerald drop jhumkas & rose-gold watch',
      location: 'Historic Mirror Courtyard',
      musicId: 'track-lahore-sitar',
      musicTitle: 'Lahore Twilight Sitar-LoFi',
      musicArtist: 'Creator World Audio',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_pakistani_anarkali_1794182176154.jpg',
      contentHash: null,
      caption: 'Morning light dancing across antique zardozi silk in the historic courtyard. 🌸✨',
      description: 'Vertical Facebook video showcasing blush-pink raw silk Anarkali couture paired with heirloom Kundan Polki accents.',
      hashtags: ['#CreatorWorld', '#PakistaniCouture', '#FacebookReels', '#HeritageGlam', '#FashionVideo'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '08:00 AM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
    },
    {
      id: `${dateStr}-reel-2`,
      slotNumber: 2,
      timeSlot: '10:30 AM · City Runway Walk',
      title: 'Video #2 · Avenue Montaigne Walk',
      culture: 'western',
      outfit: 'Double-breasted blush wool blazer over ivory silk camisole & tailored trousers',
      hairstyle: 'Polished runway blowout with soft volume',
      accessories: '18k Rose-Gold 36mm link watch, micro-hoop earrings & layered chain',
      location: 'Avenue Montaigne Boulevard, Paris',
      musicId: 'track-montaigne-beat',
      musicTitle: 'Avenue Montaigne Runway Beat',
      musicArtist: 'Maison Sound Lab',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_western_blazer_1794182194289.jpg',
      contentHash: null,
      caption: 'Crisp tailoring and rhythmic steps down Avenue Montaigne. ☕🏙️',
      description: 'Street-style vertical Facebook video featuring structured blush tailoring and rose-gold accents.',
      hashtags: ['#ParisStreetStyle', '#CreatorWorld', '#TailoredChic', '#QuietLuxury', '#FacebookVideo'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '10:30 AM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
    },
    {
      id: `${dateStr}-reel-3`,
      slotNumber: 3,
      timeSlot: '01:00 PM · Studio Lifestyle',
      title: 'Video #3 · Morning Matcha Ritual',
      culture: 'western',
      outfit: 'Cream cashmere cardigan paired with champagne silk satin skirt',
      hairstyle: 'Relaxed undone morning waves',
      accessories: 'Dainty 14k gold paperclip bracelet & engraved medallion',
      location: 'Haussmann Studio Lounge (Bouclé Sofa & Hearth)',
      musicId: 'track-parisian-cafe',
      musicTitle: 'Parisian Morning Matcha Acoustic',
      musicArtist: 'Studio Trio',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_rose_home_1794102326242.jpg',
      contentHash: null,
      caption: 'Slow rituals inside the studio: warm matcha, curved bouclé textures, and cashmere comfort. 🤍🕊️',
      description: 'Intimate lifestyle video inside a luminous studio lounge showcasing slow creative rituals.',
      hashtags: ['#SlowLiving', '#CreatorWorld', '#CashmereStyle', '#StudioVlog', '#FacebookCreator'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '01:00 PM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
    },
    {
      id: `${dateStr}-reel-4`,
      slotNumber: 4,
      timeSlot: '04:00 PM · Heritage Motion',
      title: 'Video #4 · Heritage Gharara Walk',
      culture: 'pakistani',
      outfit: 'Hand-embellished rose-mauve silk Gharara with antique gota trim',
      hairstyle: 'Side-swept glossy waves with pearl maang tikka',
      accessories: 'Antique gold filigree jhumkas & rose-gold wristwatch',
      location: 'Historic Sandstone Arches & Garden',
      musicId: 'track-silk-runway',
      musicTitle: 'Silk Zardozi Ambient',
      musicArtist: 'Heritage Atelier',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_pakistani_gharara_1794182262324.jpg',
      contentHash: null,
      caption: 'Every fold of traditional silk Gharara catches the golden afternoon breeze. 🕌✨',
      description: 'Heritage couture showcase styled in hand-worked rose-mauve silk Gharara and antique filigree jhumkas.',
      hashtags: ['#GhararaCouture', '#CreatorWorld', '#PakistaniHeritage', '#FestiveVideo', '#SouthAsianFashion'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '04:00 PM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
    },
    {
      id: `${dateStr}-reel-5`,
      slotNumber: 5,
      timeSlot: '06:30 PM · Golden Hour Editorial',
      title: 'Video #5 · Sunset Terrace Silk Slip',
      culture: 'western',
      outfit: 'Sculpted dusty-rose liquid satin dress with cowl neckline',
      hairstyle: 'Sleek sculpted low chignon bun',
      accessories: 'Freshwater pearl drop earrings & rose-gold cuff',
      location: 'Sunset Rooftop Terrace',
      musicId: 'track-golden-piano',
      musicTitle: 'Golden Hour Terrace Piano',
      musicArtist: 'Lumière Keys',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_western_slipdress_1794182228217.jpg',
      contentHash: null,
      caption: 'Liquid satin catching the final blush rays over the rooftops. 🌅💫',
      description: 'Golden-hour transition video highlighting dusty-rose satin and luminous freshwater pearls.',
      hashtags: ['#GoldenHour', '#SilkSlipDress', '#CreatorWorld', '#EditorialVideo', '#EveningGlow'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '06:30 PM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
    },
    {
      id: `${dateStr}-reel-6`,
      slotNumber: 6,
      timeSlot: '09:00 PM · Candlelit Gala Showcase',
      title: 'Video #6 · Velvet Haveli Finale',
      culture: 'pakistani',
      outfit: 'Deep blush silk-velvet Angrakha with antique dabka gold work',
      hairstyle: 'Regal voluminous waves',
      accessories: 'Statement heirloom Polki collar necklace & rose-gold watch',
      location: 'Candlelit Royal Haveli Pavilion',
      musicId: 'track-velvet-lounge',
      musicTitle: 'Velvet Evening Gala Lounge',
      musicArtist: 'Nocturne Couture',
      durationSec: 6,
      aspectRatio: '9:16',
      generated: false,
      videoUrl: null,
      posterUrl: '/src/assets/images/alina_pakistani_peshwas_1794182210859.jpg',
      contentHash: null,
      caption: 'Candlelit chandeliers, antique dabka velvet, and a royal finale to close tonight’s drop. 🕯️👑',
      description: 'Evening gala finale video featuring deep blush silk-velvet Angrakha and heirloom Polki jewelry.',
      hashtags: ['#VelvetAngrakha', '#CreatorWorld', '#RoyalCouture', '#PolkiNecklace', '#EveningShowcase'],
      status: 'pending',
      scheduledDate: dateStr,
      scheduledTime: '09:00 PM',
      uploadStatus: 'idle',
      uploadReportMessage: null,
      identityAnchorLocked: true,
      views: 0,
      likes: 0,
      createdAt: null,
      metaPublished: undefined,
    },
  ];

  if (workspaceMode === 'alina_private') {
    return rawList.map((r) => ({
      ...r,
      posterUrl: rewriteAlinaAssetUrl(r.posterUrl),
    }));
  }

  return rawList.map((r) => ({
    ...r,
    posterUrl: null,
  }));
}

function readReelsDb(userId: string): Record<string, StoredReel[]> {
  const filePath = path.join(getUserDataDir(userId), 'reels-db.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading user reels DB:', err);
  }
  return {};
}

function writeReelsDb(userId: string, db: Record<string, StoredReel[]>): void {
  const filePath = path.join(getUserDataDir(userId), 'reels-db.json');
  try {
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing user reels DB:', err);
  }
}

export function getDailyReels(
  userId: string,
  dateStr: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredReel[] {
  const db = readReelsDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultReelsForDate(dateStr, workspaceMode);
    writeReelsDb(userId, db);
  }
  return db[dateStr];
}

export function readReelUploadReports(userId: string): StoredReelUploadLog[] {
  const filePath = path.join(getUserDataDir(userId), 'reel-reports.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Error reading user reel reports:', err);
  }
  return [];
}

export function addReelUploadReport(
  userId: string,
  log: Omit<StoredReelUploadLog, 'id' | 'timestamp'>
): StoredReelUploadLog {
  const filePath = path.join(getUserDataDir(userId), 'reel-reports.json');
  const reports = readReelUploadReports(userId);
  const entry: StoredReelUploadLog = {
    ...log,
    id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
  const updated = [entry, ...reports].slice(0, 50);
  try {
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing user reel reports:', err);
  }
  return entry;
}

export function saveReelVideo(
  userId: string,
  dateStr: string,
  slotNumber: number,
  videoBase64: string,
  actionType: 'generate' | 'upload' = 'generate',
  customDetails?: Partial<StoredReel>,
  workspaceMode: WorkspaceMode = 'creator_standard'
): { success: boolean; reel?: StoredReel; report?: StoredReelUploadLog; duplicate?: boolean; duplicateSlot?: number; message?: string } {
  const db = readReelsDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultReelsForDate(dateStr, workspaceMode);
  }

  const reels = db[dateStr];
  const targetIndex = reels.findIndex((r) => r.slotNumber === slotNumber);
  if (targetIndex === -1) {
    const report = addReelUploadReport(userId, {
      slotNumber,
      reelTitle: `Video #${slotNumber}`,
      action: actionType,
      status: 'failed',
      message: `Invalid video slot number: ${slotNumber}`,
    });
    return { success: false, report, message: report.message };
  }

  if (!videoBase64 || videoBase64.length < 100) {
    reels[targetIndex] = {
      ...reels[targetIndex],
      uploadStatus: 'failed',
      status: 'failed',
      uploadReportMessage: 'Empty or corrupted video payload rejected.',
    };
    writeReelsDb(userId, db);
    const report = addReelUploadReport(userId, {
      slotNumber,
      reelTitle: reels[targetIndex].title,
      action: actionType,
      status: 'failed',
      message: 'Empty or corrupted video payload rejected.',
    });
    return { success: false, reel: reels[targetIndex], report, message: report.message };
  }

  const hash = computeImageHash(videoBase64);
  if (actionType === 'upload') {
    const dupSlot = reels.find((r) => r.slotNumber !== slotNumber && r.contentHash === hash && r.videoUrl);
    if (dupSlot) {
      const report = addReelUploadReport(userId, {
        slotNumber,
        reelTitle: reels[targetIndex].title,
        action: 'upload',
        status: 'failed',
        message: `Duplicate video prevented! Already exists in Video Slot #${dupSlot.slotNumber}.`,
      });
      return {
        success: false,
        duplicate: true,
        duplicateSlot: dupSlot.slotNumber,
        report,
        message: report.message,
      };
    }
  }

  let finalVideoUrl = videoBase64;
  const userUploadsDir = getUserUploadsDir(userId);
  const safeUser = getSafeUserId(userId);

  if (videoBase64.startsWith('data:video')) {
    const extMatch = videoBase64.match(/data:video\/([a-zA-Z0-9]+)/);
    let ext = extMatch ? extMatch[1].toLowerCase() : 'webm';
    if (ext === 'quicktime') ext = 'mov';
    const base64Data = videoBase64.replace(/^data:video\/[a-zA-Z0-9.+_-]+(?:;[^,]*)?,/, '');
    const filename = `reel_${dateStr.replace(/-/g, '')}_slot${slotNumber}_${Date.now()}.${ext}`;
    const filePath = path.join(userUploadsDir, filename);

    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    finalVideoUrl = `/uploads/${safeUser}/${filename}`;
  }

  const reportMsg =
    actionType === 'generate'
      ? `9:16 Facebook Video rendered with ${customDetails?.musicTitle || reels[targetIndex].musicTitle} audio.`
      : `Video file uploaded and saved permanently to your Creator World vault.`;

  const updatedReel: StoredReel = {
    ...reels[targetIndex],
    ...customDetails,
    videoUrl: finalVideoUrl,
    contentHash: hash,
    generated: true,
    status: reels[targetIndex].status === 'published' ? 'published' : 'scheduled',
    uploadStatus: 'success',
    uploadReportMessage: reportMsg,
    identityAnchorLocked: true,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  reels[targetIndex] = updatedReel;
  writeReelsDb(userId, db);

  const report = addReelUploadReport(userId, {
    slotNumber,
    reelTitle: updatedReel.title,
    action: actionType,
    status: 'success',
    message: reportMsg,
    platform: 'Creator World Vault',
  });

  return { success: true, reel: updatedReel, report };
}

export function deleteReelVideo(userId: string, dateStr: string, slotNumber: number): StoredReel | null {
  const db = readReelsDb(userId);
  if (!db[dateStr]) return null;

  const reels = db[dateStr];
  const idx = reels.findIndex((r) => r.slotNumber === slotNumber);
  if (idx === -1) return null;

  const current = reels[idx];
  const safeUser = getSafeUserId(userId);
  if (current.videoUrl && current.videoUrl.startsWith(`/uploads/${safeUser}/`)) {
    const fullPath = path.join(getUserUploadsDir(userId), path.basename(current.videoUrl));
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (e) {
        console.warn('Could not delete reel video:', e);
      }
    }
  }

  reels[idx] = {
    ...current,
    videoUrl: null,
    contentHash: null,
    generated: false,
    status: 'pending',
    uploadStatus: 'idle',
    uploadReportMessage: null,
    createdAt: null,
  };

  writeReelsDb(userId, db);
  return reels[idx];
}

export function updateReelMetadata(
  userId: string,
  dateStr: string,
  slotNumber: number,
  updates: Partial<StoredReel>,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredReel | null {
  const db = readReelsDb(userId);
  if (!db[dateStr]) {
    db[dateStr] = createDefaultReelsForDate(dateStr, workspaceMode);
  }

  const reels = db[dateStr];
  const idx = reels.findIndex((r) => r.slotNumber === slotNumber);
  if (idx === -1) return null;

  if (
    workspaceMode !== 'alina_private' &&
    updates.posterUrl &&
    (updates.posterUrl.startsWith('/src/assets/images/') || updates.posterUrl.startsWith('/api/private-alina/'))
  ) {
    delete updates.posterUrl;
  } else if (workspaceMode === 'alina_private' && updates.posterUrl?.startsWith('/src/assets/images/')) {
    updates.posterUrl = rewriteAlinaAssetUrl(updates.posterUrl);
  }

  reels[idx] = {
    ...reels[idx],
    ...updates,
    identityAnchorLocked: true,
  };

  writeReelsDb(userId, db);
  return reels[idx];
}

// ==========================================
// LEGACY OWNER CLAIM (2026-11-09 PRESERVATION)
// ==========================================
export function claimLegacyAlinaDataForOwner(userId: string): {
  claimed: boolean;
  alreadyClaimed?: boolean;
  preservedPhotoDates: string[];
} {
  ensureLegacyBackupsAndPrivateVault();

  const userDir = getUserDataDir(userId);
  const markerPath = path.join(userDir, '.legacy-alina-claimed');
  if (fs.existsSync(markerPath)) {
    return { claimed: false, alreadyClaimed: true, preservedPhotoDates: [] };
  }

  const preservedPhotoDates: string[] = [];

  // 1. Photos DB (includes 2026-11-09 10 Alina Rose slots)
  const legacyPhotosPath = path.join(STORAGE_DIR, 'photos-db.json');
  if (fs.existsSync(legacyPhotosPath)) {
    try {
      const legacyPhotos = JSON.parse(fs.readFileSync(legacyPhotosPath, 'utf-8')) as Record<string, StoredSlotPhoto[]>;
      const userPhotos = readPhotosDb(userId);
      for (const [dateKey, slots] of Object.entries(legacyPhotos)) {
        if (!userPhotos[dateKey] && Array.isArray(slots)) {
          userPhotos[dateKey] = slots.map((s) => ({
            ...s,
            imageUrl: rewriteAlinaAssetUrl(s.imageUrl),
          }));
          preservedPhotoDates.push(dateKey);
        }
      }
      writePhotosDb(userId, userPhotos);
    } catch (err) {
      console.error('Error claiming legacy photos-db.json:', err);
    }
  }

  // 2. Reels DB
  const legacyReelsPath = path.join(STORAGE_DIR, 'reels-db.json');
  if (fs.existsSync(legacyReelsPath)) {
    try {
      const legacyReels = JSON.parse(fs.readFileSync(legacyReelsPath, 'utf-8')) as Record<string, StoredReel[]>;
      const userReels = readReelsDb(userId);
      for (const [dateKey, list] of Object.entries(legacyReels)) {
        if (!userReels[dateKey] && Array.isArray(list)) {
          userReels[dateKey] = list.map((r) => ({
            ...r,
            posterUrl: rewriteAlinaAssetUrl(r.posterUrl),
          }));
        }
      }
      writeReelsDb(userId, userReels);
    } catch (err) {
      console.error('Error claiming legacy reels-db.json:', err);
    }
  }

  // 3. Posts DB
  const legacyPostsPath = path.join(STORAGE_DIR, 'posts-db.json');
  if (fs.existsSync(legacyPostsPath)) {
    try {
      const legacyPosts = JSON.parse(fs.readFileSync(legacyPostsPath, 'utf-8')) as Record<string, StoredTextPost[]>;
      const userPosts = readPostsDb(userId);
      for (const [dateKey, list] of Object.entries(legacyPosts)) {
        if (!userPosts[dateKey] && Array.isArray(list)) {
          userPosts[dateKey] = list;
        }
      }
      writePostsDb(userId, userPosts);
    } catch (err) {
      console.error('Error claiming legacy posts-db.json:', err);
    }
  }

  // 4. Stories DB
  const legacyStoriesPath = path.join(STORAGE_DIR, 'stories-db.json');
  if (fs.existsSync(legacyStoriesPath)) {
    try {
      const legacyStories = JSON.parse(fs.readFileSync(legacyStoriesPath, 'utf-8')) as Record<string, StoredStory[]>;
      const userStories = readStoriesDb(userId);
      for (const [dateKey, list] of Object.entries(legacyStories)) {
        if (!userStories[dateKey] && Array.isArray(list)) {
          userStories[dateKey] = list.map((s) => ({
            ...s,
            imageUrl: rewriteAlinaAssetUrl(s.imageUrl) || '',
          }));
        }
      }
      writeStoriesDb(userId, userStories);
    } catch (err) {
      console.error('Error claiming legacy stories-db.json:', err);
    }
  }

  fs.writeFileSync(
    markerPath,
    JSON.stringify({ claimedAt: new Date().toISOString(), preservedPhotoDates }, null, 2),
    'utf-8'
  );
  return { claimed: true, preservedPhotoDates };
}

// ==========================================
// PER-USER WORKSPACE CONFIG (REFERENCE & THEME)
// ==========================================
export interface StoredReferencePhoto {
  id: string;
  url: string;
  name: string;
  isCustom: boolean;
  uploadedAt: string;
}

export interface StoredWorkspaceConfig {
  referencePhoto: StoredReferencePhoto;
  consistencyLock: {
    face: {
      name: string;
      seed: number;
      description: string;
      features: string[];
      eyeColor: string;
      hairColor: string;
      glow: string;
    };
    wardrobe: {
      themeName: string;
      colorName: string;
      colorHex: string;
      garment: string;
      wristwatch: string;
      bracelet: string;
      necklace: string;
      earrings: string;
    };
    interior: {
      location: string;
      architecture: string;
      sofa: string;
      table: string;
      fireplace: string;
      flooring: string;
      lighting: string;
    };
  };
}

function createDefaultWorkspaceConfig(workspaceMode: WorkspaceMode): StoredWorkspaceConfig {
  if (workspaceMode === 'alina_private') {
    return {
      referencePhoto: {
        id: 'ref-alina-default',
        name: 'Alina Rose Master Portrait',
        url: '/api/private-alina/media/alina_rose_portrait_1794102324574.jpg',
        isCustom: false,
        uploadedAt: 'Private Identity Master',
      },
      consistencyLock: {
        face: {
          name: 'Alina Rose Master Facial Anchor',
          seed: 9482014,
          description:
            '24-year-old high-fashion muse, soft hazel-amber eyes, defined feminine jawline, natural dewy skin glow, honey-caramel balayage wavy hair, natural rose-tinted lips.',
          features: [
            'Hazel-amber almond eyes with subtle natural cat-eye lash density',
            'Soft caramel & honey-blonde balayage loose waves parted slightly off-center',
            'Refined cheekbone structure with natural dewy glass-skin finish',
            'Natural subtle cupid bow lips with moisturizing rose-nude gloss',
          ],
          eyeColor: 'Hazel Amber',
          hairColor: 'Honey-Caramel Balayage',
          glow: 'Natural Dewy Satin Glow',
        },
        wardrobe: {
          themeName: 'Blush Rose Monochromatic Elegance',
          colorName: 'Blush Petal Rose',
          colorHex: '#EBB4B8',
          garment:
            'Tailored double-breasted blush-pink blazer with matching silk camisole and pressed trousers / knitwear',
          wristwatch: '18k Rose-Gold 36mm luxury Oyster link watch with sunburst blush dial',
          bracelet: 'Dainty 14k yellow-gold paperclip chain bracelet on right wrist',
          necklace: 'Layered delicate rose-gold bar necklace and engraved coin medallion',
          earrings: 'Minimalist 18k solid gold micro-hoop huggie earrings (12mm)',
        },
        interior: {
          location: 'Parisian Haussmannian Penthouse Suite (8th Arrondissement)',
          architecture: 'Tall French casement windows, crown plaster mouldings, warm white limewash walls',
          sofa: 'Custom curved Italian bouclé sofa in cream alabaster',
          table: 'Low monolithic Roman travertine stone coffee table with rounded chamfered corners',
          fireplace: 'Carved 19th-century Carrara white marble mantelpiece with gilded Louis-style mirror',
          flooring: 'Classic French herringbone aged honey oak parquet',
          lighting: 'Soft diffused natural Parisian morning light with warm alabaster wall sconces',
        },
      },
    };
  }

  return {
    referencePhoto: {
      id: 'ref-standard-empty',
      name: 'No Reference Portrait Uploaded',
      url: '',
      isCustom: false,
      uploadedAt: 'Upload your own brand portrait',
    },
    consistencyLock: {
      face: {
        name: 'Creator Brand Identity Anchor',
        seed: 1000001,
        description: 'Custom creator visual identity anchor configured by your account.',
        features: [
          'Consistent facial framing across vertical 9:16 uploads',
          'Balanced natural editorial lighting tone',
          'Cohesive daily color harmony across Facebook Page drops',
        ],
        eyeColor: 'Custom',
        hairColor: 'Custom',
        glow: 'Natural Studio Finish',
      },
      wardrobe: {
        themeName: 'Creator Brand Color Palette',
        colorName: 'Blush Petal Rose',
        colorHex: '#EBB4B8',
        garment: 'Custom seasonal creator wardrobe collection',
        wristwatch: 'Signature wristwatch or cuff',
        bracelet: 'Fine minimalist bracelet',
        necklace: 'Signature layered necklace',
        earrings: 'Clean minimalist earrings',
      },
      interior: {
        location: 'Creator Studio Backdrop',
        architecture: 'Minimalist architectural studio framing',
        sofa: 'Curated neutral seating',
        table: 'Minimalist accent surface',
        fireplace: 'Natural daylight setting',
        flooring: 'Warm hardwood flooring',
        lighting: 'Soft natural window lighting',
      },
    },
  };
}

function getWorkspaceConfigPath(userId: string): string {
  return path.join(getUserDataDir(userId), 'workspace-config.json');
}

export function getWorkspaceConfig(
  userId: string,
  workspaceMode: WorkspaceMode = 'creator_standard'
): StoredWorkspaceConfig {
  const filePath = getWorkspaceConfigPath(userId);
  const defaults = createDefaultWorkspaceConfig(workspaceMode);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as StoredWorkspaceConfig;
      // Enforce zero cross-leakage: non-owners never retain private Alina asset URLs
      if (
        workspaceMode !== 'alina_private' &&
        parsed.referencePhoto?.url &&
        (parsed.referencePhoto.url.startsWith('/src/assets/images/') ||
          parsed.referencePhoto.url.startsWith('/api/private-alina/'))
      ) {
        parsed.referencePhoto = defaults.referencePhoto;
      }
      return parsed;
    }
  } catch (err) {
    console.error('Error reading workspace config:', err);
  }
  try {
    fs.writeFileSync(filePath, JSON.stringify(defaults, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error creating workspace config:', err);
  }
  return defaults;
}

export function saveWorkspaceReferencePhoto(
  userId: string,
  workspaceMode: WorkspaceMode,
  payload: { id?: string; name: string; url: string; isCustom: boolean; uploadedAt?: string }
): { success: boolean; config?: StoredWorkspaceConfig; message?: string } {
  if (
    workspaceMode !== 'alina_private' &&
    (payload.url.startsWith('/src/assets/images/') || payload.url.startsWith('/api/private-alina/'))
  ) {
    return {
      success: false,
      message: 'Forbidden: Private Alina Rose reference portraits cannot be assigned to standard Creator World accounts.',
    };
  }

  const current = getWorkspaceConfig(userId, workspaceMode);
  let finalUrl = payload.url;
  const userUploadsDir = getUserUploadsDir(userId);
  const safeUser = getSafeUserId(userId);

  if (payload.url.startsWith('data:image')) {
    const extMatch = payload.url.match(/data:image\/([a-zA-Z0-9]+);base64,/);
    const ext = extMatch ? extMatch[1].replace('jpeg', 'jpg') : 'jpg';
    const base64Data = payload.url.replace(/^data:image\/[a-zA-Z0-9]+;base64,/, '');
    const filename = `ref_${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(userUploadsDir, filename), Buffer.from(base64Data, 'base64'));
    finalUrl = `/uploads/${safeUser}/${filename}`;
  } else if (payload.url.startsWith('/src/assets/images/') && workspaceMode === 'alina_private') {
    finalUrl = `/api/private-alina/media/${path.basename(payload.url)}`;
  }

  // Cleanup old custom reference file if replaced
  const oldUrl = current.referencePhoto?.url;
  if (oldUrl && oldUrl !== finalUrl && oldUrl.startsWith(`/uploads/${safeUser}/`)) {
    const oldPath = path.join(userUploadsDir, path.basename(oldUrl.split('?')[0]));
    if (fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // ignore
      }
    }
  }

  current.referencePhoto = {
    id: payload.id || `ref-${Date.now()}`,
    name: payload.name || 'Creator Reference Portrait',
    url: finalUrl,
    isCustom: Boolean(payload.isCustom),
    uploadedAt: payload.uploadedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  fs.writeFileSync(getWorkspaceConfigPath(userId), JSON.stringify(current, null, 2), 'utf-8');
  return { success: true, config: current };
}

export function saveWorkspaceConsistencyLock(
  userId: string,
  workspaceMode: WorkspaceMode,
  wardrobeUpdates: Partial<StoredWorkspaceConfig['consistencyLock']['wardrobe']>
): StoredWorkspaceConfig {
  const current = getWorkspaceConfig(userId, workspaceMode);
  current.consistencyLock = {
    ...current.consistencyLock,
    wardrobe: {
      ...current.consistencyLock.wardrobe,
      ...wardrobeUpdates,
    },
  };
  fs.writeFileSync(getWorkspaceConfigPath(userId), JSON.stringify(current, null, 2), 'utf-8');
  return current;
}
