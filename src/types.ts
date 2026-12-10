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
  membershipDurationDays?: number;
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

export interface ChannelProfile {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string;
  bannerUrl: string;
  bio: string;
  createdAt: string;
  subscriberCount: number;
  isSubscribed: boolean;
  isVerified?: boolean;
  videoCount: number;
  totalViews: number;
}

export interface AuthUser extends ChannelProfile {
  email: string;
  isVerified?: boolean;
  settings: UserSettings;
}

export interface VideoItem {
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
  likesCount: number;
  isLiked: boolean;
  dislikesCount?: number;
  isDisliked?: boolean;
  isSaved?: boolean;
  commentsCount: number;
  createdAt: string;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelSubscriberCount: number;
  channelVerified?: boolean;
  isSubscribed: boolean;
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
}

export interface PaymentConfig {
  recipientName: string;
  upiId: string;
  phoneNumber: string;
  qrCodeUrl: string;
  updatedAt?: string;
}

export interface MembershipRequest {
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

export interface CommentItem {
  id: string;
  targetType: 'video' | 'post';
  targetId: string;
  userId: string;
  text: string;
  createdAt: string;
  userName: string;
  userHandle: string;
  userAvatar: string;
  userVerified?: boolean;
}

export interface PollOptionView {
  id: string;
  text: string;
  votes: number;
}

export interface PostItem {
  id: string;
  channelId: string;
  postType: 'text' | 'image' | 'poll' | 'quiz' | 'video';
  content: string;
  imageUrl?: string;
  attachedVideo?: VideoItem;
  pollOptions?: PollOptionView[];
  totalVotes: number;
  userVotedOptionId: string | null;
  correctOptionId?: string;
  quizExplanation?: string;
  createdAt: string;
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelSubscriberCount: number;
  channelVerified?: boolean;
  isSubscribed: boolean;
  likesCount: number;
  isLiked: boolean;
  commentsCount: number;
}

export interface LiveStreamItem {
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
  channelName: string;
  channelHandle: string;
  channelAvatar: string;
  channelSubscriberCount: number;
  channelVerified?: boolean;
  isSubscribed: boolean;
  viewerCount: number;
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

export interface HistoryItem {
  id: string;
  watchedAt: string;
  video: VideoItem;
}

export interface SearchResults {
  query: string;
  videos: VideoItem[];
  shorts: VideoItem[];
  streams: LiveStreamItem[];
  posts: PostItem[];
  channels: ChannelProfile[];
}

export interface NotificationItem {
  id: string;
  kind: 'video' | 'short' | 'live' | 'post' | 'system';
  title: string;
  subtitle: string;
  thumbnailUrl?: string;
  avatarUrl?: string;
  createdAt: string;
  read: boolean;
  targetVideoId?: string;
  targetStreamId?: string;
  targetChannelId?: string;
  targetPanel?: 'memberships';
}

export type ActiveView =
  | 'home'
  | 'shorts'
  | 'live'
  | 'subscriptions'
  | 'posts'
  | 'search'
  | 'channel'
  | 'account'
  | 'settings';

export interface CreatorBankAccountInfo {
  accountHolderName: string;
  bankName: string;
  accountNumberMasked: string;
  ifscCode: string;
  upiId?: string;
  updatedAt?: string;
}

export interface LocationEarningBreakdown {
  location: string;
  views: number;
  rpmInr: number;
  earnedInr: number;
}

export interface CreatorEarningsItem {
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  creatorEmail: string;
  creatorAvatar: string;
  primaryLocation: string;
  isVerified: boolean;
  eligibleViews: number;
  claimedViews: number;
  locationBreakdown: LocationEarningBreakdown[];
  grossEarnedInr: number;
  alreadyPaidInr: number;
  netPayableInr: number;
  hasBankAccount: boolean;
  accountHolderName: string;
  bankName: string;
  bankAccountMasked: string;
  ifscCode: string;
  bankUpiId: string;
}

export interface PayoutDistributionEntry {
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

export interface PayoutBatchItem {
  id: string;
  initiatedFrom: 'admin' | 'studio';
  totalAmountInr: number;
  creatorCount: number;
  googlePayAuthRef: string;
  googlePayAuthorizedBy: string;
  authorizerUpiId: string;
  status: 'authorized_and_distributed';
  createdAt: string;
  distributions: PayoutDistributionEntry[];
}

export interface AdminPayoutOverview {
  creatorsEarnings: CreatorEarningsItem[];
  totalGrossInr: number;
  totalPayableInr: number;
  totalDistributedInr: number;
  locationRpmRates: Array<{ region: string; rpmInr: number }>;
  payoutBatches: PayoutBatchItem[];
}

export interface StudioEarningsResponse {
  myEarnings: CreatorEarningsItem;
  myPayoutHistory: Array<{
    batchId: string;
    amountInr: number;
    status: 'distributed' | 'pending_bank_details';
    googlePayAuthRef: string;
    bankAccountMasked?: string;
    bankName?: string;
    createdAt: string;
  }>;
  locationRpmRates: Array<{ region: string; rpmInr: number }>;
  isAdminOwner: boolean;
  paymentConfig: PaymentConfig;
  adminPayroll: AdminPayoutOverview | null;
}

export interface AudioTrackItem {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre?: string;
  durationSec: number;
  previewUrl: string;
  artworkUrl?: string;
  source: 'itunes' | 'creator';
}

