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
  isDemo?: boolean;
  settings: UserSettings;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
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
  text: string;
  createdAt: string;
}

export interface HistoryRecord {
  id: string;
  userId: string;
  videoId: string;
  watchedAt: string;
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
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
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
      passwordHash: hashPassword('zflex123'),
      avatarUrl: '/src/assets/images/avatar_creator_studio_1796359923594.jpg',
      bannerUrl: '/src/assets/images/thumb_music_studio_1796359921155.jpg',
      bio: 'Music producer, audio engineer, and full-stack creator sharing Phonk beats, mixing breakdowns, and studio sessions.',
      createdAt: iso(90 * 86400_000),
      isDemo: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_omedu',
      name: 'OM Education',
      handle: 'omeducation',
      email: 'om@zflex.app',
      passwordHash: hashPassword('zflex123'),
      avatarUrl: '/api/artwork/avatar-om',
      bannerUrl: '/api/artwork/banner-code',
      bio: 'Practical software engineering, React, TypeScript, and system architecture tutorials built step by step.',
      createdAt: iso(120 * 86400_000),
      isDemo: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_hkgaming',
      name: 'HK Arena',
      handle: 'hkgaming',
      email: 'hk@zflex.app',
      passwordHash: hashPassword('zflex123'),
      avatarUrl: '/api/artwork/avatar-hk',
      bannerUrl: '/src/assets/images/thumb_gaming_arena_1796359922040.jpg',
      bio: 'Competitive esports highlights, live tournament watchalongs, and high-FPS movement breakdowns.',
      createdAt: iso(60 * 86400_000),
      isDemo: true,
      settings: defaultSettings(),
    },
    {
      id: 'user_cineflow',
      name: 'CineFlow Labs',
      handle: 'cineflowlabs',
      email: 'cineflow@zflex.app',
      passwordHash: hashPassword('zflex123'),
      avatarUrl: '/api/artwork/avatar-cine',
      bannerUrl: '/src/assets/images/thumb_filmmaking_rig_1796359922680.jpg',
      bio: 'Filmmaking rigs, color grading pipelines, and vertical Shorts storytelling guides.',
      createdAt: iso(45 * 86400_000),
      isDemo: true,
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
    subscriptions,
    videos,
    comments,
    posts,
    streams: [],
    liveChat: [],
    history: [],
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
        return {
          users: parsed.users ?? fallback.users,
          sessions: parsed.sessions ?? [],
          subscriptions: parsed.subscriptions ?? fallback.subscriptions,
          videos: parsed.videos ?? fallback.videos,
          comments: parsed.comments ?? fallback.comments,
          posts: parsed.posts ?? fallback.posts,
          streams: parsed.streams ?? [],
          liveChat: parsed.liveChat ?? [],
          history: parsed.history ?? [],
        };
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

  getSubscriberCount(channelId: string): number {
    return this.data.subscriptions.filter((s) => s.channelId === channelId).length;
  }

  isSubscribed(subscriberId: string | null, channelId: string): boolean {
    if (!subscriberId) return false;
    return this.data.subscriptions.some(
      (s) => s.subscriberId === subscriberId && s.channelId === channelId
    );
  }

  sanitizePublicUser(user: UserRecord, currentUserId: string | null) {
    const channelVideos = this.data.videos.filter(
      (v) => v.channelId === user.id && v.visibility === 'published'
    );
    return {
      id: user.id,
      name: user.name,
      handle: user.handle,
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      bio: user.bio,
      createdAt: user.createdAt,
      isDemo: Boolean(user.isDemo),
      subscriberCount: this.getSubscriberCount(user.id),
      isSubscribed: this.isSubscribed(currentUserId, user.id),
      videoCount: channelVideos.length,
      totalViews: channelVideos.reduce((sum, v) => sum + v.views, 0),
    };
  }

  sanitizeAuthUser(user: UserRecord) {
    return {
      ...this.sanitizePublicUser(user, user.id),
      email: user.email,
      settings: {
        ...defaultSettings(),
        ...user.settings,
      },
    };
  }
}

export const store = new Store();
