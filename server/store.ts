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

export interface CreatorBankAccount {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
  updatedAt: string;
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
  bankAccount?: CreatorBankAccount;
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
  viewsByLocation?: Record<string, number>;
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

export interface PayoutDistributionItem {
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  creatorEmail: string;
  primaryLocation: string;
  eligibleViews: number;
  amountInr: number;
  bankAccountMasked?: string;
  bankName?: string;
  ifscCode?: string;
  accountHolderName?: string;
  status: 'distributed' | 'pending_bank_details';
}

export interface PayoutBatchRecord {
  id: string;
  initiatedFrom: 'admin' | 'studio';
  totalAmountInr: number;
  creatorCount: number;
  googlePayAuthRef: string;
  googlePayAuthorizedBy: string;
  authorizerUpiId: string;
  status: 'authorized_and_distributed';
  createdAt: string;
  distributions: PayoutDistributionItem[];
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
  payoutBatches?: PayoutBatchRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'storage');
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

const DEMO_CHANNEL_IDS = new Set([
  'user_hareram',
  'user_omedu',
  'user_hkgaming',
  'user_cineflow',
]);

const DEMO_VIDEO_IDS = new Set([
  'vid_phonk_mix',
  'vid_react_arch',
  'vid_esports_finals',
  'vid_cinema_gimbal',
  'vid_study_focus',
  'vid_synth_jam',
  'short_drift_4k',
  'short_bass_drop',
  'short_css_grid',
  'short_aim_peek',
]);

const DEMO_POST_IDS = new Set(['post_1', 'post_2', 'post_3']);
const DEMO_COMMENT_IDS = new Set(['cmt_1', 'cmt_2', 'cmt_3']);

function createInitialData(): DatabaseSchema {
  return {
    users: [],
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
    payoutBatches: [],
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

        const users = (parsed.users ?? [])
          .filter((u) => {
            const legacy = u as UserRecord & { isDemo?: boolean };
            if (legacy.isDemo || u.isSystemChannel || DEMO_CHANNEL_IDS.has(u.id)) {
              needsSave = true;
              return false;
            }
            return true;
          })
          .map((u) => {
            let nextUser: UserRecord = u;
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
              const cleanedHandle =
                nextUser.handle.replace(/@+/g, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32) ||
                'creator';
              nextUser = { ...nextUser, handle: cleanedHandle };
              needsSave = true;
            }
            return nextUser;
          });

        const validUserIds = new Set(users.map((u) => u.id));

        const rawVideos = Array.isArray(parsed.videos) ? parsed.videos : [];
        const videos = rawVideos.filter((v) => {
          if (DEMO_VIDEO_IDS.has(v.id) || DEMO_CHANNEL_IDS.has(v.channelId) || !validUserIds.has(v.channelId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const rawPosts = Array.isArray(parsed.posts) ? parsed.posts : [];
        const posts = rawPosts.filter((p) => {
          if (DEMO_POST_IDS.has(p.id) || DEMO_CHANNEL_IDS.has(p.channelId) || !validUserIds.has(p.channelId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const validVideoIds = new Set(videos.map((v) => v.id));
        const validPostIds = new Set(posts.map((p) => p.id));

        const rawComments = Array.isArray(parsed.comments) ? parsed.comments : [];
        const comments = rawComments.filter((c) => {
          if (DEMO_COMMENT_IDS.has(c.id) || DEMO_CHANNEL_IDS.has(c.userId)) {
            needsSave = true;
            return false;
          }
          if (c.targetType === 'video' && !validVideoIds.has(c.targetId)) {
            needsSave = true;
            return false;
          }
          if (c.targetType === 'post' && !validPostIds.has(c.targetId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const rawSubscriptions = Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [];
        const subscriptions = rawSubscriptions.filter((s) => {
          if (!validUserIds.has(s.subscriberId) || !validUserIds.has(s.channelId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const rawStreams = Array.isArray(parsed.streams) ? parsed.streams : [];
        const streams = rawStreams.filter((st) => {
          if (!validUserIds.has(st.channelId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const rawHistory = Array.isArray(parsed.history) ? parsed.history : [];
        const history = rawHistory.filter((h) => {
          if (!validUserIds.has(h.userId) || !validVideoIds.has(h.videoId)) {
            needsSave = true;
            return false;
          }
          return true;
        });

        const rawSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
        const sessions = rawSessions.filter((s) => {
          const rec = s as Partial<SessionRecord>;
          if (!rec.tokenHash || !rec.userId || !rec.expiresAt || !validUserIds.has(rec.userId)) {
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
          subscriptions,
          videos,
          comments,
          posts,
          streams,
          liveChat: parsed.liveChat ?? [],
          history,
          membershipPayments: parsed.membershipPayments ?? [],
          paymentConfig: parsed.paymentConfig ?? fallback.paymentConfig,
          membershipRequests: parsed.membershipRequests ?? [],
          notifications: parsed.notifications ?? [],
          payoutBatches: parsed.payoutBatches ?? [],
        };
        if (!parsed.paymentConfig || !parsed.membershipRequests || !parsed.payoutBatches || needsSave) {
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

  maskAccountNumber(raw?: string): string {
    const clean = (raw || '').replace(/\s+/g, '');
    if (clean.length <= 4) return clean ? `••••${clean}` : '';
    return `••••${clean.slice(-4)}`;
  }

  getLocationRpmRates(): Array<{ region: string; rpmInr: number }> {
    return [
      { region: 'United States', rpmInr: 75 },
      { region: 'United Kingdom / Canada / Australia', rpmInr: 55 },
      { region: 'UAE / Germany / Singapore / Japan', rpmInr: 40 },
      { region: 'India', rpmInr: 30 },
      { region: 'Global / Other', rpmInr: 20 },
    ];
  }

  getLocationRpmInr(locationRaw?: string): { normalizedLocation: string; rpmInr: number } {
    const raw = (locationRaw || '').trim();
    const low = raw.toLowerCase();
    if (!low || low === 'india' || low === 'in') {
      return { normalizedLocation: 'India', rpmInr: 30 };
    }
    if (low === 'united states' || low === 'usa' || low === 'us' || low === 'america') {
      return { normalizedLocation: 'United States', rpmInr: 75 };
    }
    if (low === 'united kingdom' || low === 'uk' || low === 'gb' || low === 'england') {
      return { normalizedLocation: 'United Kingdom', rpmInr: 55 };
    }
    if (low === 'canada' || low === 'ca') {
      return { normalizedLocation: 'Canada', rpmInr: 55 };
    }
    if (low === 'australia' || low === 'au') {
      return { normalizedLocation: 'Australia', rpmInr: 55 };
    }
    if (low === 'united arab emirates' || low === 'uae' || low === 'ae' || low === 'dubai') {
      return { normalizedLocation: 'UAE', rpmInr: 40 };
    }
    if (low === 'germany' || low === 'de') {
      return { normalizedLocation: 'Germany', rpmInr: 40 };
    }
    if (low === 'singapore' || low === 'sg') {
      return { normalizedLocation: 'Singapore', rpmInr: 40 };
    }
    if (low === 'japan' || low === 'jp') {
      return { normalizedLocation: 'Japan', rpmInr: 40 };
    }
    if (low === 'france' || low === 'fr') {
      return { normalizedLocation: 'France', rpmInr: 40 };
    }
    return { normalizedLocation: raw.slice(0, 60), rpmInr: 20 };
  }

  calculateCreatorEarnings(user: UserRecord) {
    const userVideos = this.data.videos.filter((v) => v.channelId === user.id);
    const locationMap = new Map<string, { location: string; views: number; rpmInr: number; earnedInr: number }>();
    let eligibleViews = 0;
    let claimedViews = 0;
    const fallbackLoc = user.settings?.location || 'India';

    for (const v of userVideos) {
      if (v.copyrightStatus === 'copyrighted') {
        claimedViews += v.views;
        continue;
      }
      eligibleViews += v.views;
      const byLoc = v.viewsByLocation || {};
      let trackedSum = 0;
      for (const [locKey, count] of Object.entries(byLoc)) {
        if (!Number.isFinite(count) || count <= 0) continue;
        trackedSum += count;
        const { normalizedLocation, rpmInr } = this.getLocationRpmInr(locKey);
        const curr = locationMap.get(normalizedLocation) || {
          location: normalizedLocation,
          views: 0,
          rpmInr,
          earnedInr: 0,
        };
        curr.views += count;
        curr.earnedInr = Number(((curr.views * curr.rpmInr) / 1000).toFixed(2));
        locationMap.set(normalizedLocation, curr);
      }

      const unallocated = Math.max(0, v.views - trackedSum);
      if (unallocated > 0) {
        const { normalizedLocation, rpmInr } = this.getLocationRpmInr(fallbackLoc);
        const curr = locationMap.get(normalizedLocation) || {
          location: normalizedLocation,
          views: 0,
          rpmInr,
          earnedInr: 0,
        };
        curr.views += unallocated;
        curr.earnedInr = Number(((curr.views * curr.rpmInr) / 1000).toFixed(2));
        locationMap.set(normalizedLocation, curr);
      }
    }

    const locationBreakdown = Array.from(locationMap.values()).sort(
      (a, b) => b.earnedInr - a.earnedInr || b.views - a.views
    );
    const grossEarnedInr = Number(
      locationBreakdown.reduce((sum, row) => sum + (row.views * row.rpmInr) / 1000, 0).toFixed(2)
    );

    const batches = this.data.payoutBatches || [];
    let alreadyPaidInr = 0;
    for (const b of batches) {
      for (const d of b.distributions) {
        if (
          d.creatorId === user.id &&
          (d.status === 'distributed' || d.status === 'pending_bank_details')
        ) {
          alreadyPaidInr += d.amountInr;
        }
      }
    }
    alreadyPaidInr = Number(alreadyPaidInr.toFixed(2));
    const netPayableInr = Number(Math.max(0, grossEarnedInr - alreadyPaidInr).toFixed(2));

    const bank = user.bankAccount;
    const hasBankAccount = Boolean(bank && bank.accountNumber && bank.ifscCode && bank.accountHolderName);

    return {
      creatorId: user.id,
      creatorName: user.name,
      creatorHandle: (user.handle || '').replace(/@+/g, ''),
      creatorEmail: user.email,
      creatorAvatar: user.avatarUrl,
      primaryLocation: this.getLocationRpmInr(fallbackLoc).normalizedLocation,
      isVerified: this.isUserVerified(user),
      eligibleViews,
      claimedViews,
      locationBreakdown,
      grossEarnedInr,
      alreadyPaidInr,
      netPayableInr,
      hasBankAccount,
      accountHolderName: bank?.accountHolderName || '',
      bankName: bank?.bankName || '',
      bankAccountMasked: hasBankAccount ? this.maskAccountNumber(bank?.accountNumber) : '',
      ifscCode: bank?.ifscCode || '',
      bankUpiId: bank?.upiId || '',
    };
  }

  getAllCreatorsEarningsSummary() {
    const creators = this.data.users.filter((u) => !u.isSystemChannel);
    const rows = creators
      .map((u) => this.calculateCreatorEarnings(u))
      .sort((a, b) => b.netPayableInr - a.netPayableInr || b.eligibleViews - a.eligibleViews);

    const totalGrossInr = Number(rows.reduce((s, r) => s + r.grossEarnedInr, 0).toFixed(2));
    const totalPayableInr = Number(rows.reduce((s, r) => s + r.netPayableInr, 0).toFixed(2));
    const totalDistributedInr = Number(rows.reduce((s, r) => s + r.alreadyPaidInr, 0).toFixed(2));

    return {
      creatorsEarnings: rows,
      totalGrossInr,
      totalPayableInr,
      totalDistributedInr,
      locationRpmRates: this.getLocationRpmRates(),
      payoutBatches: (this.data.payoutBatches || []).slice(0, 30),
    };
  }
}

export const store = new Store();
