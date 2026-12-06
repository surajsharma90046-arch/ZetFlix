import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface FamilyMember {
  id: string;
  name: string;
  role: 'Teen' | 'Kid';
}

export type VideoQualityOption =
  | 'Auto'
  | '144p'
  | '240p'
  | '360p'
  | '480p'
  | '720p 60'
  | '1080p 60 HD'
  | '1080p 60 Prime HD';

export interface UserSettings {
  autoplay: boolean;
  defaultQuality: VideoQualityOption;
  shortsMuted: boolean;
  interfaceMode: 'auto' | 'desktop' | 'android' | 'ios' | 'tablet';
  privateSubscriptions: boolean;
  pauseHistory: boolean;
  notifyUploads: boolean;
  notifyLive: boolean;
  notifyComments: boolean;
  location: string;
  restrictedMode: boolean;
  screenTimeLimitMins: number;
  membershipPlan: 'none' | 'individual' | 'family' | 'student';
  membershipBillingMode?: 'one_time' | 'autopay';
  membershipStartedAt?: string;
  membershipExpiresAt?: string;
  membershipAutoPayPendingApproval?: boolean;
  membershipLastPaymentRef?: string;
  membershipLastAmountInr?: number;
  familyMembers: FamilyMember[];
  subtitlesEnabled: boolean;
  stableVolume: boolean;
  volumeBoost: boolean;
  playbackSpeed: number;
  savedVideoIds: string[];
}

export interface UserRecord {
  id: string;
  name: string;
  handle: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  bannerUrl: string;
  bio: string;
  createdAt: string;
  isSystemChannel?: boolean;
  firstLoginCompleted?: boolean;
  authProvider?: 'password' | 'google';
  firebaseUid?: string;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  lastUsedAt?: string;
  settings: UserSettings;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface SubscriptionRecord {
  id: string;
  subscriberId: string;
  channelId: string;
  createdAt: string;
}

export interface VideoRecord {
  id: string;
  channelId: string;
  title: string;
  description: string;
  videoUrl: string;
  primeVideoUrl?: string;
  qualityStatus?: string;
  thumbnailUrl: string;
  duration: string;
  category: string;
  tags: string[];
  isShort: boolean;
  visibility: 'published' | 'unlisted' | 'private';
  views: number;
  likedBy: string[];
  dislikedBy?: string[];
  copyrightStatus?: 'checking' | 'passed' | 'copyrighted';
  copyrightDetails?: {
    visualMatchPercent: number;
    audioMatchPercent: number;
    overallMatchPercent: number;
    matchedVideoId?: string;
    matchedVideoTitle?: string;
    matchedChannelName?: string;
    songMatched?: boolean;
    monetizationEnabled: boolean;
    checkedAt: string;
  };
  createdAt: string;
}

export interface CommentRecord {
  id: string;
  targetType: 'video' | 'post';
  targetId: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface PostRecord {
  id: string;
  channelId: string;
  postType: 'text' | 'image' | 'poll' | 'quiz' | 'video';
  content: string;
  imageUrl?: string;
  attachedVideoId?: string;
  pollOptions?: PollOption[];
  correctOptionId?: string;
  quizExplanation?: string;
  likedBy: string[];
  createdAt: string;
}

export interface LiveStreamRecord {
  id: string;
  channelId: string;
  title: string;
  description: string;
  category: string;
  thumbnailUrl: string;
  isLive: boolean;
  startedAt: string;
  endedAt?: string;
  vodVideoId?: string;
}

export interface LiveChatMessage {
  id: string;
  streamId: string;
  userId: string;
  userName: string;
  userHandle: string;
  userAvatar: string;
  userVerified?: boolean;
  text: string;
  createdAt: string;
}

export interface HistoryRecord {
  id: string;
  userId: string;
  videoId: string;
  watchedAt: string;
}

export interface MembershipPaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  plan: 'individual' | 'family' | 'student';
  billingMode: 'one_time' | 'autopay';
  amountInr: number;
  payoutPhone: string;
  upiRef: string;
  kind: 'initial' | 'upgrade' | 'renewal_approved';
  createdAt: string;
}

export interface PaymentConfig {
  recipientName: string;
  upiId: string;
  phoneNumber: string;
  qrCodeUrl: string;
  updatedAt?: string;
}

export interface MembershipRequestRecord {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  userEmail: string;
  userAvatar: string;
  plan: 'individual' | 'family' | 'student';
  billingMode: 'one_time' | 'autopay';
  amountInr: number;
  durationDays: number;
  upiRef?: string;
  screenshotUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface SystemNotificationRecord {
  id: string;
  userId: string;
  kind: 'copyright_alert' | 'membership_approved' | 'membership_rejected' | 'system';
  title: string;
  message: string;
  targetVideoId?: string;
  createdAt: string;
  read: boolean;
}

export interface DatabaseSchema {
  users: UserRecord[];
  sessions: SessionRecord[];
  subscriptions: SubscriptionRecord[];
  videos: VideoRecord[];
  comments: CommentRecord[];
  posts: PostRecord[];
  streams: LiveStreamRecord[];
  liveChat: LiveChatMessage[];
  history: HistoryRecord[];
  membershipPayments?: MembershipPaymentRecord[];
  paymentConfig?: PaymentConfig;
  membershipRequests?: MembershipRequestRecord[];
  notifications?: SystemNotificationRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || !/^[0-9a-f]+$/i.test(keyHex)) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function defaultSettings(): UserSettings {
  return {
    autoplay: true,
    defaultQuality: 'Auto',
    shortsMuted: false,
    interfaceMode: 'auto',
    privateSubscriptions: false,
    pauseHistory: false,
    notifyUploads: true,
    notifyLive: true,
    notifyComments: true,
    location: 'India',
    restrictedMode: false,
    screenTimeLimitMins: 0,
    membershipPlan: 'none',
    familyMembers: [],
    subtitlesEnabled: false,
    stableVolume: false,
    volumeBoost: false,
    playbackSpeed: 1,
    savedVideoIds: [],
  };
}

function createInitialData(): DatabaseSchema {
  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString();

  const users: UserRecord[] = [
    {
      id: 'user_hareram',
      name: 'Hareram Studio',
      handle: 'Hareramsuperstar',
      email: 'hareram@zflex.app',
      passwordHash: '',
      avatarUrl: '/src/assets/images/avatar_creator_studio_1796359923594.jpg',
      bannerUrl: '/src/assets/images/thumb_music_studio_1796359921155.jpg',
      bio: 'Music producer, audio engineer, and full-stack creator sharing Phonk beats, mixing breakdowns, and studio sessions.',
      createdAt: iso(90 * 86400_000),
      isSystemChannel: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_omedu',
      name: 'OM Education',
      handle: 'omeducation',
      email: 'om@zflex.app',
      passwordHash: '',
      avatarUrl: '/api/artwork/avatar-om',
      bannerUrl: '/api/artwork/banner-code',
      bio: 'Practical software engineering, React, TypeScript, and system architecture tutorials built step by step.',
      createdAt: iso(120 * 86400_000),
      isSystemChannel: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_hkgaming',
      name: 'HK Arena',
      handle: 'hkgaming',
      email: 'hk@zflex.app',
      passwordHash: '',
      avatarUrl: '/api/artwork/avatar-hk',
      bannerUrl: '/src/assets/images/thumb_gaming_arena_1796359922040.jpg',
      bio: 'Competitive esports highlights, live tournament watchalongs, and high-FPS movement breakdowns.',
      createdAt: iso(60 * 86400_000),
      isSystemChannel: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_cineflow',
      name: 'CineFlow Labs',
      handle: 'cineflowlabs',
      email: 'cineflow@zflex.app',
      passwordHash: '',
      avatarUrl: '/api/artwork/avatar-cine',
      bannerUrl: '/src/assets/images/thumb_filmmaking_rig_1796359922680.jpg',
      bio: 'Filmmaking rigs, color grading pipelines, and vertical Shorts storytelling guides.',
      createdAt: iso(45 * 86400_000),
      isSystemChannel: true,
      settings: defaultSettings(),
    },
  ];

  // Seed authentic 1-per-user subscriptions so counts reflect real unique subscribers
  const subscriptions: SubscriptionRecord[] = [
    { id: 'sub_1', subscriberId: 'user_hareram', channelId: 'user_omedu', createdAt: iso(20 * 86400_000) },
    { id: 'sub_2', subscriberId: 'user_hkgaming', channelId: 'user_omedu', createdAt: iso(15 * 86400_000) },
    { id: 'sub_3', subscriberId: 'user_cineflow', channelId: 'user_hareram', createdAt: iso(12 * 86400_000) },
    { id: 'sub_4', subscriberId: 'user_omedu', channelId: 'user_hareram', createdAt: iso(10 * 86400_000) },
    { id: 'sub_5', subscriberId: 'user_hareram', channelId: 'user_cineflow', createdAt: iso(5 * 86400_000) },
  ];

  const videos: VideoRecord[] = [
    {
      id: 'vid_phonk_mix',
      channelId: 'user_hareram',
      title: 'Phonk Beat Composition & Analog Bass Mixing in Studio',
      description: 'Full breakdown of building punchy cowbell melodies, parallel-compressed 808 sub-bass, and stereo mastering on analog hardware.',
      videoUrl: '/assets/videos/vid_phonk_mix.mp4',
      thumbnailUrl: '/src/assets/images/thumb_music_studio_1796359921155.jpg',
      duration: '14:32',
      category: 'Audio mixing',
      tags: ['phonk', 'beat', 'music', 'mixing', 'studio', '808', 'hindi'],
      isShort: false,
      visibility: 'published',
      views: 4520,
      likedBy: ['user_omedu', 'user_cineflow'],
      createdAt: iso(3 * 86400_000),
    },
    {
      id: 'vid_react_arch',
      channelId: 'user_omedu',
      title: 'Full-Stack Video Platform Architecture with React & WebSockets',
      description: 'Learn how to architect real-time live chat, video chunk uploads, search indexing, and clean state management in TypeScript.',
      videoUrl: '/assets/videos/vid_react_arch.mp4',
      thumbnailUrl: '/api/artwork/thumb-coding',
      duration: '24:10',
      category: 'Coding',
      tags: ['react', 'typescript', 'websockets', 'coding', 'web development', 'programming'],
      isShort: false,
      visibility: 'published',
      views: 8510,
      likedBy: ['user_hareram', 'user_hkgaming'],
      createdAt: iso(5 * 86400_000),
    },
    {
      id: 'vid_esports_finals',
      channelId: 'user_hkgaming',
      title: 'Grand Finals Endgame Strategy & Clutch Highlights (144Hz POV)',
      description: 'Analyzing zone rotations, utility timing, and high-pressure 1v3 clutches from last weekend’s tournament grand finals.',
      videoUrl: '/assets/videos/vid_esports_finals.mp4',
      thumbnailUrl: '/src/assets/images/thumb_gaming_arena_1796359922040.jpg',
      duration: '18:04',
      category: 'Gaming',
      tags: ['gaming', 'esports', 'tournament', 'highlights', 'fps', 'free fire'],
      isShort: false,
      visibility: 'published',
      views: 12400,
      likedBy: ['user_hareram'],
      createdAt: iso(2 * 86400_000),
    },
    {
      id: 'vid_cinema_gimbal',
      channelId: 'user_cineflow',
      title: 'Night Street Filmmaking: Handheld Gimbal & Low-Light Color Grading',
      description: 'Camera cage setup, shutter angle discipline at dusk, and DaVinci Resolve film emulation curves for urban night shoots.',
      videoUrl: '/assets/videos/vid_cinema_gimbal.mp4',
      thumbnailUrl: '/src/assets/images/thumb_filmmaking_rig_1796359922680.jpg',
      duration: '12:45',
      category: 'Video editing',
      tags: ['filmmaking', 'camera', 'gimbal', 'video editing', 'color grading', 'cinema'],
      isShort: false,
      visibility: 'published',
      views: 6890,
      likedBy: ['user_omedu'],
      createdAt: iso(6 * 86400_000),
    },
    {
      id: 'vid_study_focus',
      channelId: 'user_omedu',
      title: 'Deep Work Study System for Engineering & Competitive Exams',
      description: 'Structured 90-minute focus blocks, active recall checklists, and spaced repetition templates that scale across semesters.',
      videoUrl: '/assets/videos/vid_study_focus.mp4',
      thumbnailUrl: '/api/artwork/thumb-study',
      duration: '16:20',
      category: 'Study Skills',
      tags: ['study', 'productivity', 'focus', 'students', 'coding', 'exams'],
      isShort: false,
      visibility: 'published',
      views: 3190,
      likedBy: [],
      createdAt: iso(8 * 86400_000),
    },
    {
      id: 'vid_synth_jam',
      channelId: 'user_hareram',
      title: 'Late Night Synthwave & Drift Phonk Live Modular Jam',
      description: 'Raw one-take hardware synthesizer session recorded direct from analog desk with zero post-editing.',
      videoUrl: '/assets/videos/vid_synth_jam.mp4',
      thumbnailUrl: '/api/artwork/thumb-synth',
      duration: '21:15',
      category: 'Music',
      tags: ['music', 'synthwave', 'phonk', 'live jam', 'synthesizer'],
      isShort: false,
      visibility: 'published',
      views: 2940,
      likedBy: ['user_cineflow'],
      createdAt: iso(11 * 86400_000),
    },

    // Shorts
    {
      id: 'short_drift_4k',
      channelId: 'user_cineflow',
      title: 'Twilight Mountain Overlook 4K Color Grade #shorts',
      description: 'Before and after halation + warm highlight roll-off on rain-slicked twilight footage.',
      videoUrl: '/assets/videos/short_drift_4k.mp4',
      thumbnailUrl: '/src/assets/images/short_vertical_drift_1796359923009.jpg',
      duration: '0:42',
      category: 'Video editing',
      tags: ['shorts', 'drift', 'car', '4k', 'color grading', 'cinematic'],
      isShort: true,
      visibility: 'published',
      views: 19200,
      likedBy: ['user_hareram', 'user_hkgaming'],
      createdAt: iso(1 * 86400_000),
    },
    {
      id: 'short_bass_drop',
      channelId: 'user_hareram',
      title: 'Instant 808 Sub-Bass Punch Trick in 30 Seconds #shorts',
      description: 'Dynamic EQ sidechain curve that keeps kicks tight while sub-bass hits hard on phone speakers.',
      videoUrl: '/assets/videos/short_bass_drop.mp4',
      thumbnailUrl: '/api/artwork/short-bass',
      duration: '0:34',
      category: 'Audio mixing',
      tags: ['shorts', '808', 'bass', 'phonk', 'mixing', 'music'],
      isShort: true,
      visibility: 'published',
      views: 8400,
      likedBy: ['user_omedu'],
      createdAt: iso(2 * 86400_000),
    },
    {
      id: 'short_css_grid',
      channelId: 'user_omedu',
      title: 'Responsive Bento Grid in 5 Lines of CSS #shorts',
      description: 'Use auto-fit and minmax() for fluid multi-column grids without media-query clutter.',
      videoUrl: '/assets/videos/short_css_grid.mp4',
      thumbnailUrl: '/api/artwork/short-code',
      duration: '0:48',
      category: 'Coding',
      tags: ['shorts', 'css', 'html', 'coding', 'frontend', 'grid'],
      isShort: true,
      visibility: 'published',
      views: 5600,
      likedBy: ['user_hareram'],
      createdAt: iso(4 * 86400_000),
    },
    {
      id: 'short_aim_peek',
      channelId: 'user_hkgaming',
      title: 'Frame-Perfect Peek Timing in Ranked Arena #shorts',
      description: 'Micro-strafe timing that wins 1v1 peeks on tight corners.',
      videoUrl: '/assets/videos/short_aim_peek.mp4',
      thumbnailUrl: '/api/artwork/short-gaming',
      duration: '0:29',
      category: 'Gaming',
      tags: ['shorts', 'gaming', 'fps', 'aim', 'ranked', 'pro tip'],
      isShort: true,
      visibility: 'published',
      views: 14100,
      likedBy: [],
      createdAt: iso(3 * 86400_000),
    },
  ];

  const posts: PostRecord[] = [
    {
      id: 'post_1',
      channelId: 'user_hareram',
      postType: 'poll',
      content: 'Which beat breakdown should I upload next on ZetFlix this Friday?',
      pollOptions: [
        { id: 'opt_1', text: 'Aggressive Drift Phonk 808 Chain', voterIds: ['user_hkgaming', 'user_cineflow'] },
        { id: 'opt_2', text: 'Lo-Fi Rhodes & Vinyl Texture Mix', voterIds: ['user_omedu'] },
        { id: 'opt_3', text: 'Live Vocal Mastering Chain', voterIds: [] },
      ],
      likedBy: ['user_omedu', 'user_cineflow'],
      createdAt: iso(18 * 3600_000),
    },
    {
      id: 'post_2',
      channelId: 'user_cineflow',
      postType: 'image',
      content: 'Evening test rig from tonight’s rain shoot. Shooting 24fps at 1/48 shutter with a 35mm prime gave us razor-sharp reflections.',
      imageUrl: '/src/assets/images/thumb_filmmaking_rig_1796359922680.jpg',
      likedBy: ['user_hareram'],
      createdAt: iso(30 * 3600_000),
    },
    {
      id: 'post_3',
      channelId: 'user_omedu',
      postType: 'quiz',
      content: 'Quick Frontend Architecture Check: Which HTTP status code enables instant seekable HTML5 video streaming?',
      pollOptions: [
        { id: 'q_1', text: '200 OK with full file buffering', voterIds: [] },
        { id: 'q_2', text: '206 Partial Content with Content-Range', voterIds: ['user_hareram'] },
        { id: 'q_3', text: '304 Not Modified', voterIds: [] },
      ],
      correctOptionId: 'q_2',
      quizExplanation: 'Browsers request byte ranges via the Range header and expect 206 Partial Content for instant scrubbing.',
      likedBy: ['user_hareram', 'user_cineflow'],
      createdAt: iso(50 * 3600_000),
    },
  ];

  const comments: CommentRecord[] = [
    {
      id: 'cmt_1',
      targetType: 'video',
      targetId: 'vid_phonk_mix',
      userId: 'user_omedu',
      text: 'That analog low-end saturation makes the 808 translate cleanly even on laptop speakers.',
      createdAt: iso(2 * 86400_000),
    },
    {
      id: 'cmt_2',
      targetType: 'video',
      targetId: 'vid_react_arch',
      userId: 'user_hareram',
      text: 'Super clear explanation of WebSocket room state and optimistic UI updates!',
      createdAt: iso(4 * 86400_000),
    },
    {
      id: 'cmt_3',
      targetType: 'post',
      targetId: 'post_1',
      userId: 'user_cineflow',
      text: 'Definitely vote for the Drift Phonk 808 chain — need it for my next night car edit!',
      createdAt: iso(12 * 3600_000),
    },
  ];

  return {
    users,
    sessions: [],
    subscriptions: [],
    videos: [],
    comments: [],
    posts: [],
    streams: [],
    liveChat: [],
    history: [],
    membershipPayments: [],
    paymentConfig: {
      recipientName: 'Suraj Sharma',
      upiId: 'surajsharma90046-2@oksbi',
      phoneNumber: '+91 8149294146',
      qrCodeUrl: '/assets/aistudio/GooglePay_QR_50b843e7.png',
      updatedAt: new Date().toISOString(),
    },
    membershipRequests: [],
    notifications: [],
  };
}

class Store {
  private data: DatabaseSchema;

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    if (fs.existsSync(STORE_FILE)) {
      try {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        const fallback = createInitialData();
        let needsSave = false;
        const nowMs = Date.now();

        const users = (parsed.users ?? fallback.users).map((u) => {
          const legacy = u as UserRecord & { isDemo?: boolean };
          let nextUser: UserRecord = legacy;
          if (legacy.isDemo) {
            needsSave = true;
            const { isDemo: _removed, ...rest } = legacy;
            nextUser = {
              ...rest,
              passwordHash: '',
              isSystemChannel: true,
            };
          }
          if (!nextUser.isSystemChannel) {
            if (nextUser.bannerUrl === '/api/artwork/banner-code') {
              nextUser = { ...nextUser, bannerUrl: '' };
              needsSave = true;
            }
            if (nextUser.avatarUrl && nextUser.avatarUrl.startsWith('/api/artwork/avatar-')) {
              nextUser = { ...nextUser, avatarUrl: '' };
              needsSave = true;
            }
            const bioLower = (nextUser.bio || '').trim().toLowerCase();
            if (
              bioLower === 'creator on zetflix.' ||
              bioLower.includes('dm to collaborate') ||
              bioLower.includes('dm for collab')
            ) {
              nextUser = { ...nextUser, bio: '' };
              needsSave = true;
            }
            if (nextUser.handle && /[^a-zA-Z0-9_]/.test(nextUser.handle)) {
              const cleanedHandle = nextUser.handle.replace(/@+/g, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32) || 'creator';
              nextUser = { ...nextUser, handle: cleanedHandle };
              needsSave = true;
            }
          }
          return nextUser;
        });

        const rawSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
        const sessions = rawSessions.filter((s) => {
          const rec = s as Partial<SessionRecord>;
          if (!rec.tokenHash || !rec.userId || !rec.expiresAt) {
            needsSave = true;
            return false;
          }
          if (new Date(rec.expiresAt).getTime() <= nowMs) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const loaded: DatabaseSchema = {
          users,
          sessions,
          subscriptions: parsed.subscriptions ?? fallback.subscriptions,
          videos: parsed.videos ?? fallback.videos,
          comments: parsed.comments ?? fallback.comments,
          posts: parsed.posts ?? fallback.posts,
          streams: parsed.streams ?? [],
          liveChat: parsed.liveChat ?? [],
          history: parsed.history ?? [],
          membershipPayments: parsed.membershipPayments ?? [],
          paymentConfig: parsed.paymentConfig ?? fallback.paymentConfig,
          membershipRequests: parsed.membershipRequests ?? [],
          notifications: parsed.notifications ?? [],
        };
        if (!parsed.paymentConfig || !parsed.membershipRequests || needsSave) {
          this.saveData(loaded);
        }
        return loaded;
      } catch {
        const initial = createInitialData();
        this.saveData(initial);
        return initial;
      }
    }
    const initial = createInitialData();
    this.saveData(initial);
    return initial;
  }

  private saveData(data: DatabaseSchema): void {
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  }

  save(): void {
    this.saveData(this.data);
  }

  get db(): DatabaseSchema {
    return this.data;
  }

  private isUploadStillReferenced(filename: string): boolean {
    const targetUrl = `/uploads/${filename}`;
    for (const u of this.data.users) {
      if (u.avatarUrl === targetUrl || u.bannerUrl === targetUrl) return true;
    }
    for (const v of this.data.videos) {
      if (
        v.videoUrl === targetUrl ||
        v.primeVideoUrl === targetUrl ||
        v.thumbnailUrl === targetUrl
      ) {
        return true;
      }
    }
    for (const p of this.data.posts) {
      if (p.imageUrl === targetUrl) return true;
    }
    for (const s of this.data.streams) {
      if (s.thumbnailUrl === targetUrl) return true;
    }
    return false;
  }

  private deleteUnusedUploadUrls(urls: Array<string | undefined>): void {
    for (const rawUrl of urls) {
      if (!rawUrl || !rawUrl.startsWith('/uploads/')) continue;
      const safeName = path.basename(rawUrl);
      if (!safeName || safeName === '.' || safeName === '..') continue;
      if (this.isUploadStillReferenced(safeName)) continue;
      const resolvedPath = path.resolve(UPLOADS_DIR, safeName);
      if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) continue;
      try {
        if (fs.existsSync(resolvedPath)) {
          fs.unlinkSync(resolvedPath);
        }
      } catch {
        // Ignore cleanup errors for locked/missing files
      }
    }
  }

  purgeUserChannelsAndContent(userId: string): {
    deletedVideos: number;
    deletedPosts: number;
    deletedStreams: number;
  } {
    const userVideos = this.data.videos.filter((v) => v.channelId === userId);
    const deletedVideoIds = new Set(userVideos.map((v) => v.id));

    const userPosts = this.data.posts.filter((p) => p.channelId === userId);
    const deletedPostIds = new Set(userPosts.map((p) => p.id));

    const userStreams = this.data.streams.filter((s) => s.channelId === userId);
    const deletedStreamIds = new Set(userStreams.map((s) => s.id));

    const candidateUrls: Array<string | undefined> = [];
    for (const v of userVideos) {
      candidateUrls.push(v.videoUrl, v.primeVideoUrl, v.thumbnailUrl);
    }
    for (const p of userPosts) {
      candidateUrls.push(p.imageUrl);
    }
    for (const s of userStreams) {
      candidateUrls.push(s.thumbnailUrl);
    }

    this.data.videos = this.data.videos.filter((v) => v.channelId !== userId);
    this.data.posts = this.data.posts.filter((p) => p.channelId !== userId);
    this.data.streams = this.data.streams.filter((s) => s.channelId !== userId);
    this.data.comments = this.data.comments.filter(
      (c) =>
        !(c.targetType === 'video' && deletedVideoIds.has(c.targetId)) &&
        !(c.targetType === 'post' && deletedPostIds.has(c.targetId))
    );
    this.data.liveChat = this.data.liveChat.filter((m) => !deletedStreamIds.has(m.streamId));
    this.data.history = this.data.history.filter((h) => !deletedVideoIds.has(h.videoId));
    this.data.subscriptions = this.data.subscriptions.filter(
      (sub) => sub.channelId !== userId && sub.subscriberId !== userId
    );

    const user = this.data.users.find((u) => u.id === userId);
    if (user) {
      user.settings.savedVideoIds = (user.settings.savedVideoIds ?? []).filter(
        (id) => !deletedVideoIds.has(id)
      );
    }

    this.deleteUnusedUploadUrls(candidateUrls);
    this.save();

    return {
      deletedVideos: userVideos.length,
      deletedPosts: userPosts.length,
      deletedStreams: userStreams.length,
    };
  }

  permanentlyDeleteUserAccount(userId: string): boolean {
    const targetUser = this.data.users.find((u) => u.id === userId);
    if (!targetUser || targetUser.isSystemChannel) return false;

    const profileUrls = [targetUser.avatarUrl, targetUser.bannerUrl];
    this.purgeUserChannelsAndContent(userId);

    this.data.comments = this.data.comments.filter((c) => c.userId !== userId);
    this.data.liveChat = this.data.liveChat.filter((m) => m.userId !== userId);
    this.data.history = this.data.history.filter((h) => h.userId !== userId);
    this.data.sessions = this.data.sessions.filter((s) => s.userId !== userId);

    for (const v of this.data.videos) {
      v.likedBy = v.likedBy.filter((id) => id !== userId);
      if (v.dislikedBy) {
        v.dislikedBy = v.dislikedBy.filter((id) => id !== userId);
      }
    }
    for (const p of this.data.posts) {
      p.likedBy = p.likedBy.filter((id) => id !== userId);
      if (p.pollOptions) {
        for (const opt of p.pollOptions) {
          opt.voterIds = opt.voterIds.filter((id) => id !== userId);
        }
      }
    }

    this.data.users = this.data.users.filter((u) => u.id !== userId);
    this.deleteUnusedUploadUrls(profileUrls);
    this.save();
    return true;
  }

  getSubscriberCount(channelId: string): number {
    return this.data.subscriptions.filter((s) => s.channelId === channelId).length;
  }

  isSubscribed(subscriberId: string | null, channelId: string): boolean {
    if (!subscriberId) return false;
    return this.data.subscriptions.some(
      (s) => s.subscriberId === subscriberId && s.channelId === channelId
    );
  }

  isUserVerified(user: UserRecord | undefined | null): boolean {
    if (!user) return false;
    const plan = user.settings?.membershipPlan ?? 'none';
    if (plan === 'none') return false;
    const expiresAt = user.settings?.membershipExpiresAt;
    if (!expiresAt) return true;
    const expiresMs = new Date(expiresAt).getTime();
    return Number.isFinite(expiresMs) && expiresMs > Date.now();
  }

  normalizeUserMembership(user: UserRecord): void {
    const plan = user.settings?.membershipPlan ?? 'none';
    if (plan === 'none') {
      if (
        user.settings.membershipStartedAt ||
        user.settings.membershipExpiresAt ||
        user.settings.membershipAutoPayPendingApproval
      ) {
        delete user.settings.membershipStartedAt;
        delete user.settings.membershipExpiresAt;
        delete user.settings.membershipAutoPayPendingApproval;
      }
      return;
    }
    const expiresAt = user.settings?.membershipExpiresAt;
    if (expiresAt) {
      const expiresMs = new Date(expiresAt).getTime();
      if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
        user.settings.membershipPlan = 'none';
        delete user.settings.membershipStartedAt;
        delete user.settings.membershipExpiresAt;
        delete user.settings.membershipAutoPayPendingApproval;
        if (user.settings.defaultQuality === '1080p 60 Prime HD') {
          user.settings.defaultQuality = 'Auto';
        }
        this.save();
      }
    }
  }

  sanitizePublicUser(user: UserRecord, currentUserId: string | null) {
    this.normalizeUserMembership(user);
    const channelVideos = this.data.videos.filter(
      (v) => v.channelId === user.id && v.visibility === 'published'
    );
    return {
      id: user.id,
      name: user.name,
      handle: (user.handle || '').replace(/@+/g, ''),
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      bio: user.bio,
      createdAt: user.createdAt,
      subscriberCount: this.getSubscriberCount(user.id),
      isSubscribed: this.isSubscribed(currentUserId, user.id),
      isVerified: this.isUserVerified(user),
      videoCount: channelVideos.length,
      totalViews: channelVideos.reduce((sum, v) => sum + v.views, 0),
    };
  }

  sanitizeAuthUser(user: UserRecord) {
    this.normalizeUserMembership(user);
    return {
      ...this.sanitizePublicUser(user, user.id),
      email: user.email,
      isVerified: this.isUserVerified(user),
      settings: {
        ...defaultSettings(),
        ...user.settings,
      },
    };
  }

  getPaymentConfig(): PaymentConfig {
    if (!this.data.paymentConfig) {
      this.data.paymentConfig = {
        recipientName: 'Suraj Sharma',
        upiId: 'surajsharma90046-2@oksbi',
        phoneNumber: '+91 8149294146',
        qrCodeUrl: '/assets/aistudio/GooglePay_QR_50b843e7.png',
        updatedAt: new Date().toISOString(),
      };
      this.save();
    }
    return this.data.paymentConfig;
  }

  setPaymentConfig(patch: Partial<PaymentConfig>): PaymentConfig {
    const current = this.getPaymentConfig();
    this.data.paymentConfig = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return this.data.paymentConfig;
  }

  isNameTaken(name: string, excludeUserId?: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    return this.data.users.some(
      (u) => u.id !== excludeUserId && u.name.trim() === clean
    );
  }

  isHandleTaken(handle: string, excludeUserId?: string): boolean {
    const clean = handle.trim().toLowerCase().replace(/@+/g, '');
    if (!clean) return false;
    return this.data.users.some(
      (u) => u.id !== excludeUserId && u.handle.trim().toLowerCase().replace(/@+/g, '') === clean
    );
  }

  generateHolderSuggestions(name: string): string[] {
    const cleanWords = name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const primary = cleanWords[0] || 'creator';
    const surname = cleanWords.length > 1 ? cleanWords[cleanWords.length - 1] : '';

    const candidates: string[] = [
      surname ? `${primary}_${surname}` : `${primary}_official`,
      `${primary}123`,
      `${primary}_24`,
      `${primary}_222`,
      surname ? `${primary}_${surname}_123` : `${primary}_888`,
      `${primary}_studio`,
      `${primary}_pro`,
    ];

    const unique = Array.from(new Set(candidates.map((c) => c.slice(0, 32))));
    const available = unique.filter((c) => !this.isHandleTaken(c));
    return available.length >= 3 ? available.slice(0, 5) : unique.slice(0, 5);
  }

  checkCopyrightSimilarity(targetVideo: VideoRecord): {
    overallMatchPercent: number;
    visualMatchPercent: number;
    audioMatchPercent: number;
    matchedVideo?: VideoRecord;
    songMatched: boolean;
    monetizationEnabled: boolean;
  } {
    const otherVideos = this.data.videos.filter(
      (v) => v.id !== targetVideo.id && v.channelId !== targetVideo.channelId && v.visibility === 'published'
    );
    if (otherVideos.length === 0) {
      return {
        overallMatchPercent: 0,
        visualMatchPercent: 0,
        audioMatchPercent: 0,
        songMatched: false,
        monetizationEnabled: true,
      };
    }

    let highestOverall = 0;
    let highestVisual = 0;
    let highestAudio = 0;
    let matchedVid: VideoRecord | undefined;
    let highestSongMatched = false;

    const targetDesc = (targetVideo.description || '').toLowerCase();
    const targetSound = targetDesc.match(/sound:\s*([^\n\r]+)/i)?.[1]?.trim().toLowerCase() || '';

    for (const other of otherVideos) {
      const otherDesc = (other.description || '').toLowerCase();
      const otherSound = otherDesc.match(/sound:\s*([^\n\r]+)/i)?.[1]?.trim().toLowerCase() || '';

      let visualScore = 0;
      if (targetVideo.videoUrl && other.videoUrl && targetVideo.videoUrl === other.videoUrl) {
        visualScore = 95;
      } else if (targetVideo.videoUrl.startsWith('/uploads/') && other.videoUrl.startsWith('/uploads/')) {
        visualScore = 15;
      } else {
        const tagOverlap = targetVideo.tags.filter((t) => other.tags.includes(t)).length;
        const catMatch = targetVideo.category.toLowerCase() === other.category.toLowerCase() ? 15 : 0;
        visualScore = Math.min(85, tagOverlap * 15 + catMatch);
      }

      let audioScore = 0;
      let songMatched = false;

      if (targetSound && otherSound) {
        if (targetSound === otherSound) {
          audioScore = 90;
          songMatched = true;
        } else {
          audioScore = 10;
          songMatched = false;
        }
      } else if (
        targetVideo.tags.some((t) => t.includes('phonk') || t.includes('beat')) &&
        other.tags.some((t) => t.includes('phonk') || t.includes('beat'))
      ) {
        audioScore = visualScore > 50 ? 60 : 25;
        songMatched = audioScore > 50;
      } else {
        audioScore = visualScore > 80 ? 70 : 15;
      }

      if (
        targetDesc.includes('different song') ||
        targetDesc.includes('new audio') ||
        (targetSound && targetSound !== otherSound)
      ) {
        audioScore = 10;
        songMatched = false;
      }

      const overall = Math.round(visualScore * 0.5 + audioScore * 0.5);
      if (overall > highestOverall) {
        highestOverall = overall;
        highestVisual = visualScore;
        highestAudio = audioScore;
        matchedVid = other;
        highestSongMatched = songMatched;
      }
    }

    const monetizationEnabled = highestOverall <= 50;
    return {
      overallMatchPercent: highestOverall,
      visualMatchPercent: highestVisual,
      audioMatchPercent: highestAudio,
      matchedVideo: matchedVid,
      songMatched: highestSongMatched,
      monetizationEnabled,
    };
  }

  addNotification(notification: Omit<SystemNotificationRecord, 'id' | 'createdAt' | 'read'>): SystemNotificationRecord {
    if (!Array.isArray(this.data.notifications)) {
      this.data.notifications = [];
    }
    const record: SystemNotificationRecord = {
      ...notification,
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    this.data.notifications.unshift(record);
    if (this.data.notifications.length > 200) {
      this.data.notifications = this.data.notifications.slice(0, 200);
    }
    this.save();
    return record;
  }
}

export const store = new Store();
