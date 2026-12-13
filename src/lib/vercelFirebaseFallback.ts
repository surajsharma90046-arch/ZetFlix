import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updatePassword as firebaseUpdatePassword,
  updateProfile as firebaseUpdateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { CURATED_CUSTOM_TRACKS, filterAudioTracks } from './audioCatalog';
import type {
  AuthUser,
  ChannelProfile,
  CommentItem,
  HistoryItem,
  LiveStreamItem,
  NotificationItem,
  PaymentConfig,
  PostItem,
  SearchResults,
  UserSettings,
  VideoItem,
} from '../types';

const STATIC_STORE_KEY = 'zetflix_static_store_v1';
const TOKEN_STORAGE_KEY = 'zetflix_session_token';
const EXPLICIT_LOGOUT_KEY = 'zetflix_explicit_logout';

interface StaticStore {
  activeUserId: string | null;
  usersById: Record<string, AuthUser>;
  accountsByEmail: Record<string, string[]>;
  videos: VideoItem[];
  posts: PostItem[];
  streams: LiveStreamItem[];
  comments: CommentItem[];
  historyByUser: Record<string, HistoryItem[]>;
  likesByUser: Record<string, string[]>;
  dislikesByUser: Record<string, string[]>;
  subscriptionsByUser: Record<string, string[]>;
}

function defaultSettings(): UserSettings {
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
    stableVolume: true,
    volumeBoost: false,
    playbackSpeed: 1,
    savedVideoIds: [],
  };
}

function emptyStore(): StaticStore {
  return {
    activeUserId: null,
    usersById: {},
    accountsByEmail: {},
    videos: [],
    posts: [],
    streams: [],
    comments: [],
    historyByUser: {},
    likesByUser: {},
    dislikesByUser: {},
    subscriptionsByUser: {},
  };
}

function loadStore(): StaticStore {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STATIC_STORE_KEY) : null;
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<StaticStore>;
    return {
      ...emptyStore(),
      ...parsed,
      usersById: parsed.usersById || {},
      accountsByEmail: parsed.accountsByEmail || {},
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      streams: Array.isArray(parsed.streams) ? parsed.streams : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      historyByUser: parsed.historyByUser || {},
      likesByUser: parsed.likesByUser || {},
      dislikesByUser: parsed.dislikesByUser || {},
      subscriptionsByUser: parsed.subscriptionsByUser || {},
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store: StaticStore): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function sanitizeHandle(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
  return cleaned || 'zetflix_creator';
}

function createAutoIdentity(email: string, displayName?: string | null) {
  const localPart = email.split('@')[0] || 'creator';
  const name =
    (displayName || '').trim().slice(0, 60) ||
    localPart.replace(/[._-]+/g, ' ').trim() ||
    'ZetFlix Creator';
  const handle = sanitizeHandle(localPart.toLowerCase());
  return { name, handle };
}

function getActiveUser(store: StaticStore): AuthUser | null {
  if (store.activeUserId && store.usersById[store.activeUserId]) {
    return store.usersById[store.activeUserId];
  }
  return null;
}

function toChannelProfile(user: AuthUser, store: StaticStore, activeUserId: string | null): ChannelProfile {
  const subs = activeUserId ? store.subscriptionsByUser[activeUserId] || [] : [];
  const userVideos = store.videos.filter((v) => v.channelId === user.id);
  const totalViews = userVideos.reduce((acc, v) => acc + (v.views || 0), 0);
  return {
    id: user.id,
    name: user.name,
    handle: user.handle,
    avatarUrl: user.avatarUrl,
    bannerUrl: user.bannerUrl,
    bio: user.bio,
    createdAt: user.createdAt,
    subscriberCount: user.subscriberCount,
    isSubscribed: subs.includes(user.id),
    isVerified: user.isVerified ?? true,
    videoCount: userVideos.length,
    totalViews,
  };
}

function decorateVideo(v: VideoItem, store: StaticStore, activeUser: AuthUser | null): VideoItem {
  const uid = activeUser?.id || '';
  const likes = uid ? store.likesByUser[uid] || [] : [];
  const dislikes = uid ? store.dislikesByUser[uid] || [] : [];
  const subs = uid ? store.subscriptionsByUser[uid] || [] : [];
  const savedIds = activeUser?.settings?.savedVideoIds || [];
  return {
    ...v,
    isLiked: likes.includes(v.id),
    isDisliked: dislikes.includes(v.id),
    isSaved: savedIds.includes(v.id),
    isSubscribed: subs.includes(v.channelId),
  };
}

function mapFirebaseAuthError(err: unknown, fallbackMessage: string): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Please login instead.');
    case 'auth/weak-password':
      return new Error('Password must be at least 6 characters.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/operation-not-allowed':
      return new Error(
        'Email/password login is not enabled in Firebase Authentication. Please click "Continue with Google" above.'
      );
    case 'auth/too-many-requests':
      return new Error('Too many login attempts. Please wait a moment and try again.');
    case 'auth/network-request-failed':
      return new Error('Network error while connecting to Firebase. Please check your internet connection.');
    default:
      return err instanceof Error ? err : new Error(fallbackMessage);
  }
}

async function hydrateUserFromFirebase(
  fbUser: FirebaseUser,
  store: StaticStore
): Promise<{ user: AuthUser; isNewAccount: boolean }> {
  const cleanEmail = (fbUser.email || `${fbUser.uid}@zetflix.app`).trim().toLowerCase();
  const uid = fbUser.uid;
  const nowIso = new Date().toISOString();

  const existing = store.usersById[uid];
  let isNewAccount = !existing;

  let remoteProfile: Record<string, unknown> | null = null;
  let remotePrivate: Record<string, unknown> | null = null;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      remoteProfile = snap.data() as Record<string, unknown>;
      isNewAccount = false;
    }
  } catch {
    // Firestore read optional if offline or rules disallow
  }

  try {
    const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'account'));
    if (privSnap.exists()) {
      remotePrivate = privSnap.data() as Record<string, unknown>;
    }
  } catch {
    // Private account doc may not exist yet
  }

  const identity = createAutoIdentity(cleanEmail, fbUser.displayName);
  const baseSettings = {
    ...defaultSettings(),
    ...(existing?.settings || {}),
  };

  if (remotePrivate) {
    if (typeof remotePrivate.location === 'string') baseSettings.location = remotePrivate.location;
    if (typeof remotePrivate.autoplay === 'boolean') baseSettings.autoplay = remotePrivate.autoplay;
    if (typeof remotePrivate.subtitlesEnabled === 'boolean') {
      baseSettings.subtitlesEnabled = remotePrivate.subtitlesEnabled;
    }
    if (typeof remotePrivate.stableVolume === 'boolean') {
      baseSettings.stableVolume = remotePrivate.stableVolume;
    }
    if (typeof remotePrivate.volumeBoost === 'boolean') {
      baseSettings.volumeBoost = remotePrivate.volumeBoost;
    }
    if (typeof remotePrivate.shortsMuted === 'boolean') {
      baseSettings.shortsMuted = remotePrivate.shortsMuted;
    }
    if (typeof remotePrivate.playbackSpeed === 'number') {
      baseSettings.playbackSpeed = remotePrivate.playbackSpeed;
    }
    if (typeof remotePrivate.restrictedMode === 'boolean') {
      baseSettings.restrictedMode = remotePrivate.restrictedMode;
    }
    if (typeof remotePrivate.screenTimeLimitMins === 'number') {
      baseSettings.screenTimeLimitMins = remotePrivate.screenTimeLimitMins;
    }
    if (typeof remotePrivate.pauseHistory === 'boolean') {
      baseSettings.pauseHistory = remotePrivate.pauseHistory;
    }
    if (typeof remotePrivate.privateSubscriptions === 'boolean') {
      baseSettings.privateSubscriptions = remotePrivate.privateSubscriptions;
    }
    if (typeof remotePrivate.notifyUploads === 'boolean') {
      baseSettings.notifyUploads = remotePrivate.notifyUploads;
    }
    if (typeof remotePrivate.notifyLive === 'boolean') {
      baseSettings.notifyLive = remotePrivate.notifyLive;
    }
    if (typeof remotePrivate.notifyComments === 'boolean') {
      baseSettings.notifyComments = remotePrivate.notifyComments;
    }
    if (Array.isArray(remotePrivate.savedVideoIds)) {
      baseSettings.savedVideoIds = remotePrivate.savedVideoIds.map((id) => String(id));
    }
  }

  try {
    const subsSnap = await getDocs(query(collection(db, 'users', uid, 'subscriptions'), limit(100)));
    if (!subsSnap.empty) {
      const mergedSubs = new Set<string>(store.subscriptionsByUser[uid] || []);
      for (const sDoc of subsSnap.docs) {
        const sData = sDoc.data() as Record<string, unknown>;
        mergedSubs.add(String(sData.channelId || sDoc.id));
      }
      store.subscriptionsByUser[uid] = Array.from(mergedSubs);
    }
  } catch {
    // Ignore optional subscriptions read failure
  }

  const user: AuthUser = {
    id: uid,
    email: cleanEmail,
    name:
      (typeof remoteProfile?.name === 'string' && remoteProfile.name) ||
      existing?.name ||
      identity.name,
    handle:
      (typeof remoteProfile?.handle === 'string' && remoteProfile.handle) ||
      existing?.handle ||
      identity.handle,
    avatarUrl:
      (typeof remoteProfile?.avatarUrl === 'string' ? remoteProfile.avatarUrl : '') ||
      existing?.avatarUrl ||
      fbUser.photoURL ||
      '',
    bannerUrl:
      (typeof remoteProfile?.bannerUrl === 'string' ? remoteProfile.bannerUrl : '') ||
      existing?.bannerUrl ||
      '',
    bio:
      (typeof remoteProfile?.bio === 'string' ? remoteProfile.bio : '') ||
      existing?.bio ||
      '',
    createdAt: existing?.createdAt || nowIso,
    subscriberCount:
      typeof remoteProfile?.subscriberCount === 'number'
        ? remoteProfile.subscriberCount
        : existing?.subscriberCount || 0,
    isSubscribed: false,
    isVerified: fbUser.emailVerified || existing?.isVerified || false,
    videoCount: existing?.videoCount || 0,
    totalViews: existing?.totalViews || 0,
    settings: baseSettings,
  };

  store.usersById[uid] = user;
  const emailList = store.accountsByEmail[cleanEmail] || [];
  if (!emailList.includes(uid)) {
    store.accountsByEmail[cleanEmail] = [uid, ...emailList];
  }
  store.activeUserId = uid;
  saveStore(store);

  if (!remoteProfile) {
    setDoc(doc(db, 'users', uid), {
      uid,
      name: user.name.slice(0, 60),
      handle: sanitizeHandle(user.handle),
      avatarUrl: user.avatarUrl.slice(0, 500),
      bannerUrl: user.bannerUrl.slice(0, 500),
      bio: user.bio.slice(0, 60000),
      subscriberCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  return { user, isNewAccount };
}

async function fetchPublishedFirestoreVideos(): Promise<VideoItem[]> {
  try {
    const q = query(
      collection(db, 'videos'),
      where('visibility', '==', 'published'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        channelId: String(data.ownerId || ''),
        title: String(data.title || 'Untitled'),
        description: String(data.description || ''),
        videoUrl: String(data.videoUrl || ''),
        thumbnailUrl: String(data.thumbnailUrl || ''),
        duration: String(data.duration || '0:30'),
        category: String(data.category || 'Vlogs'),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        isShort: Boolean(data.isShort),
        visibility: (data.visibility as VideoItem['visibility']) || 'published',
        views: 0,
        likesCount: 0,
        isLiked: false,
        dislikesCount: 0,
        isDisliked: false,
        isSaved: false,
        commentsCount: 0,
        createdAt: new Date().toISOString(),
        channelName: 'ZetFlix Creator',
        channelHandle: 'zetflix_creator',
        channelAvatar: '',
        channelSubscriberCount: 0,
        channelVerified: true,
        isSubscribed: false,
      };
    });
  } catch {
    return [];
  }
}

export async function handleStaticApiFallback<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const parsedUrl = new URL(url, 'https://zetflix.local');
  const pathname = parsedUrl.pathname;
  const method = (options.method || 'GET').toUpperCase();
  const body =
    typeof options.body === 'string' && options.body
      ? (JSON.parse(options.body) as Record<string, unknown>)
      : {};

  const store = loadStore();

  if (typeof (auth as unknown as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
    await (auth as unknown as { authStateReady: () => Promise<void> }).authStateReady().catch(() => {});
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    let explicitLogout = false;
    try {
      explicitLogout = window.localStorage.getItem(EXPLICIT_LOGOUT_KEY) === '1';
    } catch {
      explicitLogout = false;
    }
    if (explicitLogout) {
      return { user: null, sessionToken: null } as T;
    }

    let active = getActiveUser(store);
    if (!active && auth.currentUser) {
      const hydrated = await hydrateUserFromFirebase(auth.currentUser, store);
      active = hydrated.user;
    }
    const token = active ? `fb_vercel_${active.id}` : null;
    if (token) {
      try {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // Ignore storage error
      }
    }
    return { user: active, sessionToken: token } as T;
  }

  if (pathname === '/api/auth/firebase' && method === 'POST') {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error('Google sign-in session expired. Please try signing in again.');
    }
    const replaceExisting = Boolean(body.replaceExisting);
    if (replaceExisting && fbUser.email) {
      const cleanEmail = fbUser.email.trim().toLowerCase();
      const oldIds = store.accountsByEmail[cleanEmail] || [];
      for (const oldId of oldIds) {
        delete store.usersById[oldId];
      }
      delete store.accountsByEmail[cleanEmail];
    }

    const { user, isNewAccount } = await hydrateUserFromFirebase(fbUser, store);
    const token = `fb_vercel_${user.id}`;
    try {
      window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // Ignore storage error
    }
    return {
      token,
      user,
      isNewAccount,
      replacedPrevious: replaceExisting,
    } as T;
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const identifier = String(body.identifier || '').trim();
    const password = String(body.password || '');
    if (!identifier || !password) {
      throw new Error('Email and password are required.');
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, identifier, password);
      const { user } = await hydrateUserFromFirebase(cred.user, store);
      const token = `fb_vercel_${user.id}`;
      try {
        window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // Ignore
      }
      return { token, user } as T;
    } catch (err) {
      throw mapFirebaseAuthError(err, 'Login failed.');
    }
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid Gmail or email address.');
    }
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const identity = createAutoIdentity(email);
      await firebaseUpdateProfile(cred.user, { displayName: identity.name }).catch(() => {});
      const { user } = await hydrateUserFromFirebase(cred.user, store);
      const token = `fb_vercel_${user.id}`;
      try {
        window.localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // Ignore
      }
      return { token, user, isNewAccount: true } as T;
    } catch (err) {
      throw mapFirebaseAuthError(err, 'Could not create account.');
    }
  }

  if (pathname === '/api/auth/continue' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const { user } = await hydrateUserFromFirebase(cred.user, store);
      return { token: `fb_vercel_${user.id}`, user, isNewAccount: false } as T;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/user-not-found') {
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          const { user } = await hydrateUserFromFirebase(cred.user, store);
          return { token: `fb_vercel_${user.id}`, user, isNewAccount: true } as T;
        } catch (regErr) {
          throw mapFirebaseAuthError(regErr, 'Authentication failed.');
        }
      }
      throw mapFirebaseAuthError(err, 'Authentication failed.');
    }
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    store.activeUserId = null;
    saveStore(store);
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.localStorage.setItem(EXPLICIT_LOGOUT_KEY, '1');
    } catch {
      // Ignore
    }
    await signOut(auth).catch(() => {});
    return { ok: true } as T;
  }

  if (pathname === '/api/auth/my-accounts' && method === 'GET') {
    const active = getActiveUser(store);
    if (!active) return { accounts: [] } as T;
    const ids = store.accountsByEmail[active.email.toLowerCase()] || [active.id];
    const accounts = ids
      .map((id) => store.usersById[id])
      .filter((u): u is AuthUser => Boolean(u))
      .map((u) => toChannelProfile(u, store, active.id));
    return { accounts } as T;
  }

  if (pathname === '/api/auth/create-subaccount' && method === 'POST') {
    const active = getActiveUser(store);
    if (!active) throw new Error('Please login first.');
    const name = String(body.name || '').trim().slice(0, 60) || 'New Channel';
    const handle = sanitizeHandle(String(body.handle || name));
    const avatarUrl = String(body.avatarUrl || '');
    const subId = `${active.id}_ch_${Date.now().toString(36)}`;
    const newAccount: AuthUser = {
      ...active,
      id: subId,
      name,
      handle,
      avatarUrl,
      bannerUrl: '',
      bio: '',
      createdAt: new Date().toISOString(),
      subscriberCount: 0,
      videoCount: 0,
      totalViews: 0,
    };
    store.usersById[subId] = newAccount;
    const emailKey = active.email.toLowerCase();
    const list = store.accountsByEmail[emailKey] || [active.id];
    store.accountsByEmail[emailKey] = [...list, subId];
    store.activeUserId = subId;
    saveStore(store);
    const token = `fb_vercel_${subId}`;
    const accounts = store.accountsByEmail[emailKey]
      .map((id) => store.usersById[id])
      .filter((u): u is AuthUser => Boolean(u))
      .map((u) => toChannelProfile(u, store, subId));
    return { token, user: newAccount, accounts } as T;
  }

  if (pathname === '/api/auth/switch-my-account' && method === 'POST') {
    const active = getActiveUser(store);
    if (!active) throw new Error('Please login first.');
    const targetId = String(body.accountId || '');
    const target = store.usersById[targetId];
    if (!target || target.email.toLowerCase() !== active.email.toLowerCase()) {
      throw new Error('Account not found.');
    }
    store.activeUserId = target.id;
    saveStore(store);
    const token = `fb_vercel_${target.id}`;
    const list = store.accountsByEmail[active.email.toLowerCase()] || [target.id];
    const accounts = list
      .map((id) => store.usersById[id])
      .filter((u): u is AuthUser => Boolean(u))
      .map((u) => toChannelProfile(u, store, target.id));
    return { token, user: target, accounts } as T;
  }

  if (pathname === '/api/account/profile' && method === 'PUT') {
    const active = getActiveUser(store);
    if (!active) throw new Error('Authentication required.');
    const updated: AuthUser = {
      ...active,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 60) : active.name,
      handle: typeof body.handle === 'string' && body.handle.trim() ? sanitizeHandle(body.handle) : active.handle,
      bio: typeof body.bio === 'string' ? body.bio.slice(0, 60000) : active.bio,
      avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : active.avatarUrl,
      bannerUrl: typeof body.bannerUrl === 'string' ? body.bannerUrl : active.bannerUrl,
    };
    store.usersById[active.id] = updated;
    saveStore(store);
    if (auth.currentUser && active.id === auth.currentUser.uid) {
      setDoc(
        doc(db, 'users', auth.currentUser.uid),
        {
          uid: auth.currentUser.uid,
          name: updated.name,
          handle: updated.handle,
          avatarUrl: updated.avatarUrl.slice(0, 500),
          bannerUrl: updated.bannerUrl.slice(0, 500),
          bio: updated.bio,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});
    }
    return { user: updated } as T;
  }

  if (pathname === '/api/account/settings' && method === 'PUT') {
    const active = getActiveUser(store);
    if (!active) throw new Error('Authentication required.');
    const updated: AuthUser = {
      ...active,
      settings: {
        ...active.settings,
        ...(body as Partial<UserSettings>),
      },
    };
    store.usersById[active.id] = updated;
    saveStore(store);
    if (auth.currentUser) {
      setDoc(
        doc(db, 'users', auth.currentUser.uid, 'private', 'account'),
        {
          uid: auth.currentUser.uid,
          email: auth.currentUser.email || updated.email,
          ...updated.settings,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});
    }
    return { user: updated } as T;
  }

  if (pathname === '/api/account/password' && method === 'PUT') {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    const newPassword = String(body.newPassword || '');
    await firebaseUpdatePassword(auth.currentUser, newPassword);
    return { ok: true } as T;
  }

  if (pathname === '/api/account/check-name' && method === 'GET') {
    const name = (parsedUrl.searchParams.get('name') || '').trim();
    return { name, available: name.length >= 2, error: name.length >= 2 ? null : 'Name is too short' } as T;
  }

  if (pathname === '/api/account/holder-suggestions' && method === 'GET') {
    const name = (parsedUrl.searchParams.get('name') || 'creator').trim();
    const base = name.replace(/\s+/g, '');
    return { suggestions: [`${base}TV`, `${base}Official`, `${base}Studio`] } as T;
  }

  if (pathname === '/api/audio/trending' && method === 'GET') {
    const genre = (parsedUrl.searchParams.get('genre') || 'trending').trim().toLowerCase();
    const tracks =
      !genre || genre === 'trending' || genre === 'all' || genre === 'creator'
        ? CURATED_CUSTOM_TRACKS
        : CURATED_CUSTOM_TRACKS.filter((t) => (t.genre || '').toLowerCase() === genre);
    return { genre, tracks: tracks.length > 0 ? tracks : CURATED_CUSTOM_TRACKS } as T;
  }

  if (pathname === '/api/audio/search' && method === 'GET') {
    const q = parsedUrl.searchParams.get('q') || '';
    return { query: q, tracks: filterAudioTracks(CURATED_CUSTOM_TRACKS, q) } as T;
  }

  if (pathname === '/api/videos' && method === 'GET') {
    const active = getActiveUser(store);
    const firestoreVideos = await fetchPublishedFirestoreVideos();
    const mergedMap = new Map<string, VideoItem>();
    for (const v of firestoreVideos) mergedMap.set(v.id, v);
    for (const v of store.videos) mergedMap.set(v.id, v);
    let list = Array.from(mergedMap.values());

    const type = parsedUrl.searchParams.get('type');
    const category = parsedUrl.searchParams.get('category');
    const channelId = parsedUrl.searchParams.get('channelId');
    const includePrivate = parsedUrl.searchParams.get('includePrivate') === 'true';
    const subscriptionsOnly = parsedUrl.searchParams.get('subscriptionsOnly') === 'true';

    if (!includePrivate) list = list.filter((v) => v.visibility === 'published');
    if (type === 'video') list = list.filter((v) => !v.isShort);
    if (type === 'short') list = list.filter((v) => v.isShort);
    if (category && category !== 'All') list = list.filter((v) => v.category === category);
    if (channelId) list = list.filter((v) => v.channelId === channelId);
    if (subscriptionsOnly && active) {
      const subs = store.subscriptionsByUser[active.id] || [];
      list = list.filter((v) => subs.includes(v.channelId));
    }

    return { videos: list.map((v) => decorateVideo(v, store, active)) } as T;
  }

  if (pathname === '/api/videos' && method === 'POST') {
    const active = getActiveUser(store);
    if (!active) throw new Error('Please login to publish.');
    const id = `vid_${Date.now().toString(36)}`;
    const newVideo: VideoItem = {
      id,
      channelId: active.id,
      title: String(body.title || 'Untitled').slice(0, 140),
      description: String(body.description || '').slice(0, 2000),
      videoUrl: String(body.videoUrl || ''),
      primeVideoUrl: typeof body.primeVideoUrl === 'string' ? body.primeVideoUrl : undefined,
      qualityStatus: typeof body.qualityStatus === 'string' ? body.qualityStatus : undefined,
      thumbnailUrl: String(body.thumbnailUrl || ''),
      duration: String(body.duration || '0:30'),
      category: String(body.category || 'Vlogs'),
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      isShort: Boolean(body.isShort),
      visibility: (body.visibility as VideoItem['visibility']) || 'published',
      views: 0,
      likesCount: 0,
      isLiked: false,
      dislikesCount: 0,
      isDisliked: false,
      isSaved: false,
      commentsCount: 0,
      createdAt: new Date().toISOString(),
      channelName: active.name,
      channelHandle: active.handle,
      channelAvatar: active.avatarUrl,
      channelSubscriberCount: active.subscriberCount,
      channelVerified: active.isVerified ?? true,
      isSubscribed: false,
    };
    store.videos = [newVideo, ...store.videos];
    saveStore(store);

    if (auth.currentUser && !newVideo.videoUrl.startsWith('data:')) {
      setDoc(doc(db, 'videos', id), {
        id,
        ownerId: auth.currentUser.uid,
        title: newVideo.title,
        description: newVideo.description,
        videoUrl: newVideo.videoUrl.slice(0, 500),
        thumbnailUrl: newVideo.thumbnailUrl.slice(0, 500),
        duration: newVideo.duration.slice(0, 20),
        category: newVideo.category.slice(0, 40),
        tags: newVideo.tags.slice(0, 10),
        isShort: newVideo.isShort,
        visibility: newVideo.visibility,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    return { video: newVideo } as T;
  }

  const videoActionMatch = pathname.match(/^\/api\/videos\/([^/]+)\/(view|like|dislike|save|comments)$/);
  if (videoActionMatch) {
    const [, videoId, action] = videoActionMatch;
    const active = getActiveUser(store);
    const idx = store.videos.findIndex((v) => v.id === videoId);
    const target = idx >= 0 ? store.videos[idx] : null;

    if (action === 'view') {
      if (target) {
        target.views += 1;
        saveStore(store);
      }
      return { views: target?.views || 1 } as T;
    }
    if (action === 'like') {
      const uid = active?.id || 'guest';
      const likes = new Set(store.likesByUser[uid] || []);
      const dislikes = new Set(store.dislikesByUser[uid] || []);
      const wasLiked = likes.has(videoId);
      if (wasLiked) likes.delete(videoId);
      else {
        likes.add(videoId);
        dislikes.delete(videoId);
      }
      store.likesByUser[uid] = Array.from(likes);
      store.dislikesByUser[uid] = Array.from(dislikes);
      if (target) target.likesCount = Math.max(0, target.likesCount + (wasLiked ? -1 : 1));
      saveStore(store);
      return {
        isLiked: !wasLiked,
        likesCount: target?.likesCount || (wasLiked ? 0 : 1),
        isDisliked: false,
        dislikesCount: target?.dislikesCount || 0,
      } as T;
    }
    if (action === 'dislike') {
      const uid = active?.id || 'guest';
      const dislikes = new Set(store.dislikesByUser[uid] || []);
      const likes = new Set(store.likesByUser[uid] || []);
      const wasDisliked = dislikes.has(videoId);
      if (wasDisliked) dislikes.delete(videoId);
      else {
        dislikes.add(videoId);
        likes.delete(videoId);
      }
      store.dislikesByUser[uid] = Array.from(dislikes);
      store.likesByUser[uid] = Array.from(likes);
      saveStore(store);
      return {
        isDisliked: !wasDisliked,
        dislikesCount: target?.dislikesCount || 0,
        isLiked: false,
        likesCount: target?.likesCount || 0,
      } as T;
    }
    if (action === 'save') {
      if (!active) throw new Error('Please login to save videos.');
      const saved = new Set(active.settings.savedVideoIds || []);
      const wasSaved = saved.has(videoId);
      if (wasSaved) saved.delete(videoId);
      else saved.add(videoId);
      active.settings.savedVideoIds = Array.from(saved);
      store.usersById[active.id] = active;
      saveStore(store);
      if (auth.currentUser) {
        setDoc(
          doc(db, 'users', auth.currentUser.uid, 'private', 'account'),
          {
            uid: auth.currentUser.uid,
            savedVideoIds: active.settings.savedVideoIds,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }
      return { isSaved: !wasSaved, savedVideoIds: active.settings.savedVideoIds } as T;
    }
    if (action === 'comments') {
      if (method === 'GET') {
        return {
          comments: store.comments.filter((c) => c.targetType === 'video' && c.targetId === videoId),
        } as T;
      }
      if (method === 'POST') {
        if (!active) throw new Error('Please login to comment.');
        const comment: CommentItem = {
          id: `cmt_${Date.now().toString(36)}`,
          targetType: 'video',
          targetId: videoId,
          userId: active.id,
          text: String(body.text || '').trim(),
          createdAt: new Date().toISOString(),
          userName: active.name,
          userHandle: active.handle,
          userAvatar: active.avatarUrl,
          userVerified: active.isVerified,
        };
        store.comments = [comment, ...store.comments];
        if (target) target.commentsCount += 1;
        saveStore(store);
        return { comment } as T;
      }
    }
  }

  if (pathname === '/api/channels' && method === 'GET') {
    const active = getActiveUser(store);
    const channels = Object.values(store.usersById).map((u) =>
      toChannelProfile(u, store, active?.id || null)
    );
    return { channels } as T;
  }

  const channelMatch = pathname.match(/^\/api\/channels\/([^/]+)(\/subscribe)?$/);
  if (channelMatch) {
    const [, channelId, subSuffix] = channelMatch;
    const active = getActiveUser(store);
    if (subSuffix && method === 'POST') {
      if (!active) throw new Error('Please login to subscribe.');
      const subs = new Set(store.subscriptionsByUser[active.id] || []);
      const wasSub = subs.has(channelId);
      if (wasSub) subs.delete(channelId);
      else subs.add(channelId);
      store.subscriptionsByUser[active.id] = Array.from(subs);
      const targetUser = store.usersById[channelId];
      if (targetUser) {
        targetUser.subscriberCount = Math.max(0, targetUser.subscriberCount + (wasSub ? -1 : 1));
      }
      saveStore(store);
      if (auth.currentUser) {
        const subRef = doc(db, 'users', auth.currentUser.uid, 'subscriptions', channelId);
        if (!wasSub) {
          setDoc(subRef, {
            uid: auth.currentUser.uid,
            channelId,
            subscribedAt: serverTimestamp(),
          }).catch(() => {});
        } else {
          deleteDoc(subRef).catch(() => {});
        }
      }
      return {
        subscribed: !wasSub,
        subscriberCount: targetUser?.subscriberCount || (wasSub ? 0 : 1),
        channelId,
      } as T;
    }
    const targetUser = store.usersById[channelId];
    const channel: ChannelProfile = targetUser
      ? toChannelProfile(targetUser, store, active?.id || null)
      : {
          id: channelId,
          name: 'ZetFlix Creator',
          handle: 'zetflix_creator',
          avatarUrl: '',
          bannerUrl: '',
          bio: '',
          createdAt: new Date().toISOString(),
          subscriberCount: 0,
          isSubscribed: false,
          videoCount: 0,
          totalViews: 0,
        };
    return {
      channel,
      videos: store.videos
        .filter((v) => v.channelId === channelId)
        .map((v) => decorateVideo(v, store, active)),
      posts: store.posts.filter((p) => p.channelId === channelId),
      streams: store.streams.filter((s) => s.channelId === channelId),
    } as T;
  }

  if (pathname === '/api/posts' && method === 'GET') {
    return { posts: store.posts } as T;
  }

  if (pathname === '/api/streams' && method === 'GET') {
    return { streams: store.streams } as T;
  }

  if (pathname === '/api/history') {
    const active = getActiveUser(store);
    const uid = active?.id || 'guest';
    if (method === 'GET') {
      const localHistory = store.historyByUser[uid] || [];
      if (auth.currentUser) {
        try {
          const histSnap = await getDocs(
            query(collection(db, 'users', auth.currentUser.uid, 'watchHistory'), limit(50))
          );
          if (!histSnap.empty) {
            const byVideoId = new Map<string, HistoryItem>();
            for (const item of localHistory) byVideoId.set(item.video.id, item);
            for (const d of histSnap.docs) {
              const data = d.data() as Record<string, unknown>;
              const vidId = String(data.videoId || d.id);
              if (!byVideoId.has(vidId)) {
                const matched = store.videos.find((v) => v.id === vidId);
                if (matched) {
                  byVideoId.set(vidId, {
                    id: `hist_${vidId}`,
                    watchedAt: new Date().toISOString(),
                    video: decorateVideo(matched, store, active),
                  });
                }
              }
            }
            return { history: Array.from(byVideoId.values()).slice(0, 50) } as T;
          }
        } catch {
          // Fall back to local history cache
        }
      }
      return { history: localHistory } as T;
    }
    if (method === 'POST') {
      const videoId = String(body.videoId || '');
      const video = store.videos.find((v) => v.id === videoId);
      if (video) {
        const list = (store.historyByUser[uid] || []).filter((h) => h.video.id !== videoId);
        store.historyByUser[uid] = [
          { id: `hist_${videoId}`, watchedAt: new Date().toISOString(), video },
          ...list,
        ].slice(0, 50);
        saveStore(store);
        if (auth.currentUser) {
          setDoc(
            doc(db, 'users', auth.currentUser.uid, 'watchHistory', videoId),
            {
              id: videoId,
              uid: auth.currentUser.uid,
              videoId,
              title: video.title.slice(0, 140) || 'Video',
              isShort: Boolean(video.isShort),
              watchedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }
      return { ok: true } as T;
    }
    if (method === 'DELETE') {
      store.historyByUser[uid] = [];
      saveStore(store);
      return { ok: true } as T;
    }
  }

  if (pathname.startsWith('/api/history/') && method === 'DELETE') {
    const videoId = pathname.replace('/api/history/', '');
    const active = getActiveUser(store);
    const uid = active?.id || 'guest';
    store.historyByUser[uid] = (store.historyByUser[uid] || []).filter((h) => h.video.id !== videoId);
    saveStore(store);
    if (auth.currentUser && videoId) {
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'watchHistory', videoId)).catch(() => {});
    }
    return { ok: true } as T;
  }

  if (pathname === '/api/search' && method === 'GET') {
    const q = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();
    const active = getActiveUser(store);
    const matchText = (s?: string) => (s || '').toLowerCase().includes(q);
    const allVideos = store.videos.filter(
      (v) => v.visibility === 'published' && (!q || matchText(v.title) || matchText(v.channelName))
    );
    const results: SearchResults = {
      query: q,
      videos: allVideos.filter((v) => !v.isShort).map((v) => decorateVideo(v, store, active)),
      shorts: allVideos.filter((v) => v.isShort).map((v) => decorateVideo(v, store, active)),
      streams: store.streams.filter((s) => !q || matchText(s.title)),
      posts: store.posts.filter((p) => !q || matchText(p.content)),
      channels: Object.values(store.usersById)
        .filter((u) => !q || matchText(u.name) || matchText(u.handle))
        .map((u) => toChannelProfile(u, store, active?.id || null)),
    };
    return results as T;
  }

  if (pathname === '/api/notifications') {
    const notifications: NotificationItem[] = [];
    return (method === 'GET' ? { notifications } : { ok: true }) as T;
  }

  if (pathname === '/api/payment-config' && method === 'GET') {
    const config: PaymentConfig = {
      recipientName: 'ZetFlix',
      upiId: '',
      phoneNumber: '',
      qrCodeUrl: '/GooglePay_QR.png',
    };
    return { config } as T;
  }

  throw new Error('This action requires a live backend server connection.');
}
