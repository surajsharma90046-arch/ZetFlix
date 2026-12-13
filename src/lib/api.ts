import type {
  AudioTrackItem,
  AuthUser,
  ChannelProfile,
  CommentItem,
  HistoryItem,
  LiveChatMessage,
  LiveStreamItem,
  PostItem,
  SearchResults,
  PaymentConfig,
  MembershipRequest,
  NotificationItem,
  PayoutBatchItem,
  StudioEarningsResponse,
  UserSettings,
  VideoItem,
} from '../types';
import { handleStaticApiFallback } from './vercelFirebaseFallback';

const TOKEN_STORAGE_KEY = 'zetflix_session_token';

let inMemoryToken: string | null = (() => {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

export function getStoredToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  try {
    const fromStorage = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
    if (fromStorage) {
      inMemoryToken = fromStorage;
      return fromStorage;
    }
  } catch {
    // Ignore storage read error
  }
  return null;
}

export function setStoredToken(token: string | null): void {
  inMemoryToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write error
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'ZetFlix');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  const contentType = res.headers.get('content-type') || '';
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };

  const isStaticMissingBackend =
    url.startsWith('/api/') &&
    ((res.status === 404 && !data.error) ||
      res.status === 405 ||
      (res.ok && contentType.includes('text/html')));

  if (isStaticMissingBackend) {
    try {
      return await handleStaticApiFallback<T>(url, options);
    } catch (fallbackErr) {
      throw new ApiError(
        fallbackErr instanceof Error ? fallbackErr.message : 'Request failed',
        400
      );
    }
  }

  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code);
  }
  return data as T;
}

export const api = {
  getMe: () =>
    request<{ user: AuthUser | null; sessionToken: string | null }>('/api/auth/me'),

  firebaseSignIn: (idToken: string, replaceExisting = false) =>
    request<{
      token: string;
      user: AuthUser;
      isNewAccount?: boolean;
      replacedPrevious?: boolean;
    }>('/api/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({ idToken, replaceExisting }),
    }),

  continueWithEmail: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser; isNewAccount: boolean }>('/api/auth/continue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: { email: string; password: string; existingPassword?: string }) =>
    request<{ token: string; user: AuthUser; isNewAccount?: boolean; replacedPrevious?: boolean }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  login: (payload: { identifier: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyAccounts: () =>
    request<{ accounts: ChannelProfile[] }>('/api/auth/my-accounts'),

  createSubAccount: (payload: { name: string; handle?: string; avatarUrl?: string }) =>
    request<{ token: string; user: AuthUser; accounts: ChannelProfile[] }>(
      '/api/auth/create-subaccount',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  switchMyAccount: (accountId: string) =>
    request<{ token: string; user: AuthUser; accounts: ChannelProfile[] }>(
      '/api/auth/switch-my-account',
      {
        method: 'POST',
        body: JSON.stringify({ accountId }),
      }
    ),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: {
    name?: string;
    handle?: string;
    bio?: string;
    avatarUrl?: string;
    bannerUrl?: string;
  }) =>
    request<{ user: AuthUser }>('/api/account/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateSettings: (payload: Partial<UserSettings>) =>
    request<{ user: AuthUser }>('/api/account/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  checkoutMembership: (payload: {
    plan: 'individual' | 'family' | 'student';
    billingMode: 'one_time' | 'autopay';
    durationDays?: number;
    upiRef?: string;
  }) =>
    request<{ user: AuthUser; payoutPhone: string }>('/api/account/membership/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  requestRenewalNotice: () =>
    request<{ user: AuthUser }>('/api/account/membership/request-renewal-notice', {
      method: 'POST',
    }),

  respondRenewal: (payload: { approve: boolean; upiRef?: string }) =>
    request<{ approved: boolean; user: AuthUser }>('/api/account/membership/respond-renewal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/account/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  uploadFile: async (
    file: File,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal
  ): Promise<{
    url: string;
    primeUrl?: string;
    thumbnailUrl?: string;
    duration?: string;
    width?: number;
    height?: number;
    wasNormalUpscaledToHD?: boolean;
    qualityStatus?: string;
    mimeType: string;
    size: number;
  }> => {
    const token = getStoredToken();
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('Upload cancelled', 'AbortError'));
        return;
      }
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.withCredentials = true;
      xhr.timeout = 10 * 60 * 1000;
      xhr.setRequestHeader('X-Requested-With', 'ZetFlix');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      const handleAbortSignal = () => {
        xhr.abort();
      };
      signal?.addEventListener('abort', handleAbortSignal, { once: true });

      const cleanup = () => {
        signal?.removeEventListener('abort', handleAbortSignal);
      };

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        cleanup();
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(
            new Error(
              xhr.status === 413
                ? 'File is too large for upload (max 500MB).'
                : `Upload failed (${xhr.status || 'server error'})`
            )
          );
        }
      };
      xhr.onerror = () => {
        cleanup();
        reject(new Error('Network error during file upload'));
      };
      xhr.ontimeout = () => {
        cleanup();
        reject(new Error('Upload timed out. Please try a smaller video or faster connection.'));
      };
      xhr.onabort = () => {
        cleanup();
        reject(new DOMException('Upload cancelled', 'AbortError'));
      };
      const formData = new FormData();
      formData.append('file', file);
      xhr.send(formData);
    });
  },

  getVideos: (params?: {
    type?: 'video' | 'short';
    category?: string;
    channelId?: string;
    subscriptionsOnly?: boolean;
    includePrivate?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set('type', params.type);
    if (params?.category) qs.set('category', params.category);
    if (params?.channelId) qs.set('channelId', params.channelId);
    if (params?.subscriptionsOnly) qs.set('subscriptionsOnly', 'true');
    if (params?.includePrivate) qs.set('includePrivate', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ videos: VideoItem[] }>(`/api/videos${suffix}`);
  },

  publishVideo: (payload: {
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
  }) =>
    request<{ video: VideoItem }>('/api/videos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVideo: (
    id: string,
    payload: Partial<Pick<VideoItem, 'title' | 'description' | 'category' | 'visibility'>>
  ) =>
    request<{ video: VideoItem }>(`/api/videos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteVideo: (id: string) =>
    request<{ ok: boolean }>(`/api/videos/${id}`, { method: 'DELETE' }),

  recordView: (id: string, viewerLocation?: string) =>
    request<{ views: number }>(`/api/videos/${id}/view`, {
      method: 'POST',
      body: JSON.stringify(viewerLocation ? { viewerLocation } : {}),
    }),

  toggleVideoLike: (id: string) =>
    request<{ isLiked: boolean; likesCount: number; isDisliked: boolean; dislikesCount: number }>(
      `/api/videos/${id}/like`,
      { method: 'POST' }
    ),

  toggleVideoDislike: (id: string) =>
    request<{ isDisliked: boolean; dislikesCount: number; isLiked: boolean; likesCount: number }>(
      `/api/videos/${id}/dislike`,
      { method: 'POST' }
    ),

  toggleVideoSave: (id: string) =>
    request<{ isSaved: boolean; savedVideoIds: string[] }>(`/api/videos/${id}/save`, {
      method: 'POST',
    }),

  getVideoComments: (id: string) =>
    request<{ comments: CommentItem[] }>(`/api/videos/${id}/comments`),

  addVideoComment: (id: string, text: string) =>
    request<{ comment: CommentItem }>(`/api/videos/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  getChannels: () => request<{ channels: ChannelProfile[] }>('/api/channels'),

  getChannelDetail: (id: string) =>
    request<{
      channel: ChannelProfile;
      videos: VideoItem[];
      posts: PostItem[];
      streams: LiveStreamItem[];
    }>(`/api/channels/${id}`),

  toggleSubscribe: (channelId: string) =>
    request<{ subscribed: boolean; subscriberCount: number; channelId: string }>(
      `/api/channels/${channelId}/subscribe`,
      { method: 'POST' }
    ),

  getPosts: (params?: { channelId?: string; postType?: string }) => {
    const qs = new URLSearchParams();
    if (params?.channelId) qs.set('channelId', params.channelId);
    if (params?.postType) qs.set('postType', params.postType);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ posts: PostItem[] }>(`/api/posts${suffix}`);
  },

  createPost: (payload: {
    postType: PostItem['postType'];
    content: string;
    imageUrl?: string;
    attachedVideoId?: string;
    pollOptions?: string[];
    correctOptionIndex?: number;
    quizExplanation?: string;
  }) =>
    request<{ post: PostItem }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  votePost: (postId: string, optionId: string) =>
    request<{ post: PostItem }>(`/api/posts/${postId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),

  togglePostLike: (postId: string) =>
    request<{ isLiked: boolean; likesCount: number }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    }),

  getPostComments: (postId: string) =>
    request<{ comments: CommentItem[] }>(`/api/posts/${postId}/comments`),

  addPostComment: (postId: string, text: string) =>
    request<{ comment: CommentItem }>(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  deletePost: (postId: string) =>
    request<{ ok: boolean }>(`/api/posts/${postId}`, { method: 'DELETE' }),

  getStreams: (activeOnly = false) =>
    request<{ streams: LiveStreamItem[] }>(`/api/streams${activeOnly ? '?activeOnly=true' : ''}`),

  startStream: (payload: {
    title: string;
    description: string;
    category: string;
    thumbnailUrl?: string;
  }) =>
    request<{ stream: LiveStreamItem }>('/api/streams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  endStream: (
    streamId: string,
    payload: { recordingUrl?: string; duration?: string; publishVod?: boolean }
  ) =>
    request<{ stream: LiveStreamItem; vodVideo: VideoItem | null }>(`/api/streams/${streamId}/end`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getStreamChat: (streamId: string) =>
    request<{ messages: LiveChatMessage[] }>(`/api/streams/${streamId}/chat`),

  getHistory: () => request<{ history: HistoryItem[] }>('/api/history'),

  recordHistory: (videoId: string) =>
    request<{ ok: boolean }>('/api/history', {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    }),

  removeHistoryItem: (videoId: string) =>
    request<{ ok: boolean }>(`/api/history/${videoId}`, { method: 'DELETE' }),

  clearHistory: () => request<{ ok: boolean }>('/api/history', { method: 'DELETE' }),

  search: (query: string) =>
    request<SearchResults>(`/api/search?q=${encodeURIComponent(query)}`),

  getTrendingAudio: (genre = 'trending') =>
    request<{ genre: string; tracks: AudioTrackItem[] }>(
      `/api/audio/trending?genre=${encodeURIComponent(genre)}`
    ),

  searchAudioTracks: (query: string) =>
    request<{ query: string; tracks: AudioTrackItem[] }>(
      `/api/audio/search?q=${encodeURIComponent(query)}`
    ),

  getPaymentConfig: () =>
    request<{ config: PaymentConfig }>('/api/payment-config'),

  updatePaymentConfig: (payload: Partial<PaymentConfig>) =>
    request<{ config: PaymentConfig }>('/api/payment-config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitMembershipPayment: (payload: {
    plan: 'individual' | 'family' | 'student';
    billingMode?: 'one_time' | 'autopay';
    durationDays?: number;
    upiRef?: string;
    screenshotUrl: string;
  }) =>
    request<{ ok: boolean; request: MembershipRequest }>('/api/membership/submit-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminMembershipRequests: () =>
    request<{ requests: MembershipRequest[] }>('/api/admin/membership-requests'),

  reviewMembershipRequest: (id: string, action: 'approve' | 'reject', adminNotes?: string) =>
    request<{ ok: boolean; request: MembershipRequest }>(`/api/admin/membership-requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, adminNotes }),
    }),

  checkNameUniqueness: (name: string, forNew = false) =>
    request<{ name: string; available: boolean; error: string | null }>(
      `/api/account/check-name?name=${encodeURIComponent(name)}${forNew ? '&forNew=1' : ''}`
    ),

  getHolderSuggestions: (name: string) =>
    request<{ suggestions: string[] }>(
      `/api/account/holder-suggestions?name=${encodeURIComponent(name)}`
    ),

  getNotifications: () =>
    request<{ notifications: NotificationItem[] }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'POST' }),

  getStudioEarnings: () =>
    request<StudioEarningsResponse>('/api/studio/earnings'),

  updateBankDetails: (payload: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    upiId?: string;
  }) =>
    request<{
      ok: boolean;
      bankAccount: {
        accountHolderName: string;
        bankName: string;
        accountNumberMasked: string;
        ifscCode: string;
        upiId?: string;
        updatedAt: string;
      };
    }>('/api/account/bank-details', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  distributeStudioSalaries: (payload: { googlePayAuthRef: string; creatorIds?: string[] }) =>
    request<{ ok: boolean; batch: PayoutBatchItem }>('/api/studio/payouts/distribute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
