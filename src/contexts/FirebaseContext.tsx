import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query as firestoreQuery,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  detectFirebaseDeviceProfile,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type DevicePlatform,
  type FirebaseDeviceProfile,
} from '../firebase';
import type { AuthUser, UserSettings, VideoItem } from '../types';

interface GoogleSignInResult {
  user?: FirebaseUser;
  idToken?: string;
  redirectStarted?: boolean;
}

export interface SyncedDeviceInfo {
  deviceId: string;
  deviceName: string;
  platform: DevicePlatform;
  isStandalonePwa: boolean;
  isCurrentDevice: boolean;
}

interface FirebaseContextValue {
  firebaseUser: FirebaseUser | null;
  firebaseReady: boolean;
  redirectError: string | null;
  clearRedirectError: () => void;
  deviceProfile: FirebaseDeviceProfile;
  syncedDevices: SyncedDeviceInfo[];
  remoteSyncedSettings: Partial<UserSettings> | null;
  signInWithGoogle: (options?: { reuseCurrentSession?: boolean }) => Promise<GoogleSignInResult>;
  logoutFirebase: () => Promise<void>;
  syncAccountToFirestore: (user: AuthUser) => Promise<void>;
  syncSettingsToFirestore: (settings: UserSettings, email?: string) => Promise<void>;
  syncSubscriptionToFirestore: (channelId: string, subscribed: boolean) => Promise<void>;
  syncVideoToFirestore: (video: VideoItem) => Promise<void>;
  syncWatchHistoryToFirestore: (video: VideoItem) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function sanitizeHandle(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
  return cleaned || 'zetflix_creator';
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'item_1';
}

const ALLOWED_QUALITIES = new Set([
  'Auto',
  '144p',
  '240p',
  '360p',
  '480p',
  '720p 60',
  '1080p 60 HD',
  '1080p 60 Prime HD',
]);
const ALLOWED_INTERFACE_MODES = new Set(['auto', 'desktop', 'android', 'ios', 'tablet']);
const ALLOWED_PLANS = new Set(['none', 'individual', 'family', 'student']);
const ALLOWED_BILLING_MODES = new Set(['one_time', 'autopay']);

function buildPrivateAccountPayload(settings: UserSettings, email: string) {
  const safeEmail = (email || 'user@zetflix.app').trim().slice(0, 160);
  const safeLocation = (settings.location || 'India').trim().slice(0, 80) || 'India';
  const defaultQuality = ALLOWED_QUALITIES.has(settings.defaultQuality)
    ? settings.defaultQuality
    : 'Auto';
  const interfaceMode = ALLOWED_INTERFACE_MODES.has(settings.interfaceMode)
    ? settings.interfaceMode
    : 'auto';
  const membershipPlan = ALLOWED_PLANS.has(settings.membershipPlan)
    ? settings.membershipPlan
    : 'none';
  const membershipBillingMode =
    settings.membershipBillingMode && ALLOWED_BILLING_MODES.has(settings.membershipBillingMode)
      ? settings.membershipBillingMode
      : 'one_time';
  const rawSpeed = Number(settings.playbackSpeed ?? 1);
  const playbackSpeed = Number.isFinite(rawSpeed) ? Math.max(0.125, Math.min(3.0, rawSpeed)) : 1;
  const rawLimit = Number(settings.screenTimeLimitMins ?? 0);
  const screenTimeLimitMins = Number.isFinite(rawLimit)
    ? Math.max(0, Math.min(1440, Math.round(rawLimit)))
    : 0;
  const rawAmount = settings.membershipLastAmountInr;
  const membershipLastAmountInr =
    typeof rawAmount === 'number' && Number.isFinite(rawAmount) && rawAmount >= 0
      ? Math.min(1000000, rawAmount)
      : null;
  const savedVideoIds = Array.isArray(settings.savedVideoIds)
    ? settings.savedVideoIds.slice(0, 200).map((id) => sanitizeId(String(id)))
    : [];

  return {
    email: safeEmail.length >= 3 ? safeEmail : 'user@zetflix.app',
    location: safeLocation,
    defaultQuality,
    interfaceMode,
    membershipPlan,
    membershipBillingMode,
    membershipStartedAt:
      typeof settings.membershipStartedAt === 'string' && settings.membershipStartedAt.length > 0
        ? settings.membershipStartedAt.slice(0, 64)
        : null,
    membershipExpiresAt:
      typeof settings.membershipExpiresAt === 'string' && settings.membershipExpiresAt.length > 0
        ? settings.membershipExpiresAt.slice(0, 64)
        : null,
    membershipAutoPayPendingApproval: Boolean(settings.membershipAutoPayPendingApproval),
    membershipLastPaymentRef:
      typeof settings.membershipLastPaymentRef === 'string' &&
      settings.membershipLastPaymentRef.length > 0
        ? settings.membershipLastPaymentRef.slice(0, 128)
        : null,
    membershipLastAmountInr,
    autoplay: Boolean(settings.autoplay),
    subtitlesEnabled: Boolean(settings.subtitlesEnabled),
    stableVolume: Boolean(settings.stableVolume),
    volumeBoost: Boolean(settings.volumeBoost),
    shortsMuted: Boolean(settings.shortsMuted),
    playbackSpeed,
    restrictedMode: Boolean(settings.restrictedMode),
    screenTimeLimitMins,
    pauseHistory: Boolean(settings.pauseHistory),
    privateSubscriptions: Boolean(settings.privateSubscriptions),
    notifyUploads: Boolean(settings.notifyUploads),
    notifyLive: Boolean(settings.notifyLive),
    notifyComments: Boolean(settings.notifyComments),
    savedVideoIds,
    updatedAt: serverTimestamp(),
  };
}

function extractSyncedSettings(data: Record<string, unknown>): Partial<UserSettings> {
  const patch: Partial<UserSettings> = {};
  if (typeof data.location === 'string' && data.location.trim()) patch.location = data.location;
  if (typeof data.defaultQuality === 'string' && ALLOWED_QUALITIES.has(data.defaultQuality)) {
    patch.defaultQuality = data.defaultQuality as UserSettings['defaultQuality'];
  }
  if (typeof data.autoplay === 'boolean') patch.autoplay = data.autoplay;
  if (typeof data.subtitlesEnabled === 'boolean') patch.subtitlesEnabled = data.subtitlesEnabled;
  if (typeof data.stableVolume === 'boolean') patch.stableVolume = data.stableVolume;
  if (typeof data.volumeBoost === 'boolean') patch.volumeBoost = data.volumeBoost;
  if (typeof data.shortsMuted === 'boolean') patch.shortsMuted = data.shortsMuted;
  if (typeof data.playbackSpeed === 'number' && Number.isFinite(data.playbackSpeed)) {
    patch.playbackSpeed = data.playbackSpeed;
  }
  if (typeof data.restrictedMode === 'boolean') patch.restrictedMode = data.restrictedMode;
  if (typeof data.screenTimeLimitMins === 'number' && Number.isFinite(data.screenTimeLimitMins)) {
    patch.screenTimeLimitMins = data.screenTimeLimitMins;
  }
  if (typeof data.pauseHistory === 'boolean') patch.pauseHistory = data.pauseHistory;
  if (typeof data.privateSubscriptions === 'boolean') {
    patch.privateSubscriptions = data.privateSubscriptions;
  }
  if (typeof data.notifyUploads === 'boolean') patch.notifyUploads = data.notifyUploads;
  if (typeof data.notifyLive === 'boolean') patch.notifyLive = data.notifyLive;
  if (typeof data.notifyComments === 'boolean') patch.notifyComments = data.notifyComments;
  if (Array.isArray(data.savedVideoIds)) {
    patch.savedVideoIds = data.savedVideoIds.map((v) => String(v));
  }
  return patch;
}

function mapFirebaseAuthFailure(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Authentication yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed. Please try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Google sign-in. Please check your connection.';
  }
  return err instanceof Error ? err.message : 'Google sign-in failed.';
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const deviceProfile = useMemo(() => detectFirebaseDeviceProfile(), []);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [redirectError, setRedirectError] = useState<string | null>(null);
  const [syncedDevices, setSyncedDevices] = useState<SyncedDeviceInfo[]>([]);
  const [remoteSyncedSettings, setRemoteSyncedSettings] =
    useState<Partial<UserSettings> | null>(null);
  const registeredUidRef = useRef<string | null>(null);

  const clearRedirectError = useCallback(() => {
    setRedirectError(null);
  }, []);

  useEffect(() => {
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          try {
            localStorage.removeItem('zetflix_explicit_logout');
          } catch {
            // Ignore storage restriction
          }
          setRedirectError(null);
        }
      })
      .catch((err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code && code !== 'auth/no-auth-event') {
          setRedirectError(mapFirebaseAuthFailure(err));
        }
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseReady(true);
      if (!fbUser) {
        registeredUidRef.current = null;
        setSyncedDevices([]);
        setRemoteSyncedSettings(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!firebaseReady || !firebaseUser) return;

    const uid = firebaseUser.uid;
    const privatePath = `users/${uid}/private/account`;
    const privateRef = doc(db, 'users', uid, 'private', 'account');

    const unsub = onSnapshot(
      privateRef,
      (snap) => {
        if (!snap.exists() || snap.metadata.hasPendingWrites) return;
        const data = snap.data() as Record<string, unknown>;
        setRemoteSyncedSettings(extractSyncedSettings(data));
      },
      (error) => {
        if (!String(error.message).toLowerCase().includes('missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.GET, privatePath);
        }
      }
    );

    if (registeredUidRef.current !== uid) {
      registeredUidRef.current = uid;
      const deviceDocRef = doc(db, 'users', uid, 'devices', sanitizeId(deviceProfile.deviceId));
      setDoc(
        deviceDocRef,
        {
          deviceId: deviceProfile.deviceId,
          deviceName: deviceProfile.deviceName,
          platform: deviceProfile.platform,
          isStandalonePwa: deviceProfile.isStandalonePwa,
          lastActiveAt: serverTimestamp(),
        },
        { merge: true }
      )
        .then(() => getDocs(queryDevices(uid)))
        .then((snap) => {
          const list: SyncedDeviceInfo[] = snap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const dId = String(data.deviceId || d.id);
            return {
              deviceId: dId,
              deviceName: String(data.deviceName || 'Device'),
              platform: (data.platform as DevicePlatform) || 'desktop',
              isStandalonePwa: Boolean(data.isStandalonePwa),
              isCurrentDevice: dId === deviceProfile.deviceId,
            };
          });
          setSyncedDevices(list);
        })
        .catch(() => {
          // Device registry is best-effort and never blocks usage
        });
    }

    return () => unsub();
  }, [firebaseReady, firebaseUser, deviceProfile]);

  const signInWithGoogle = useCallback(
    async (options?: { reuseCurrentSession?: boolean }): Promise<GoogleSignInResult> => {
      setRedirectError(null);
      if (options?.reuseCurrentSession && auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken(true);
        return { user: auth.currentUser, idToken };
      }

      googleProvider.setCustomParameters({ prompt: 'select_account' });

      const preferRedirectInStandalone =
        deviceProfile.isCapacitorNative ||
        (deviceProfile.platform === 'ios' && deviceProfile.isStandalonePwa);

      if (preferRedirectInStandalone) {
        try {
          localStorage.removeItem('zetflix_explicit_logout');
        } catch {
          // Ignore storage restriction
        }
        try {
          await signInWithRedirect(auth, googleProvider);
          return { redirectStarted: true };
        } catch (redirectErr) {
          throw new Error(mapFirebaseAuthFailure(redirectErr));
        }
      }

      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const idToken = await cred.user.getIdToken();
        return { user: cred.user, idToken };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';

        const shouldFallbackToRedirect =
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          (deviceProfile.isMobileOrTablet && code === 'auth/cancelled-popup-request');

        if (shouldFallbackToRedirect) {
          try {
            localStorage.removeItem('zetflix_explicit_logout');
          } catch {
            // Ignore storage restriction
          }
          await signInWithRedirect(auth, googleProvider);
          return { redirectStarted: true };
        }

        throw new Error(mapFirebaseAuthFailure(err));
      }
    },
    [deviceProfile]
  );

  const logoutFirebase = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const syncAccountToFirestore = useCallback(async (user: AuthUser) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;

    const uid = fbUser.uid;
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    let userSnap;
    try {
      userSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    try {
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid,
          name: (user.name || '').slice(0, 60) || 'ZetFlix Creator',
          handle: sanitizeHandle(user.handle || ''),
          avatarUrl: (user.avatarUrl || '').slice(0, 500),
          bannerUrl: (user.bannerUrl || '').slice(0, 500),
          bio: (user.bio || '').slice(0, 60000),
          subscriberCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          name: (user.name || '').slice(0, 60) || 'ZetFlix Creator',
          handle: sanitizeHandle(user.handle || ''),
          avatarUrl: (user.avatarUrl || '').slice(0, 500),
          bannerUrl: (user.bannerUrl || '').slice(0, 500),
          bio: (user.bio || '').slice(0, 60000),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    const privatePath = `users/${uid}/private/account`;
    const privateRef = doc(db, 'users', uid, 'private', 'account');
    let privateSnap;
    try {
      privateSnap = await getDoc(privateRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }

    try {
      const settingsPayload = buildPrivateAccountPayload(
        user.settings,
        fbUser.email || user.email
      );

      if (!privateSnap.exists()) {
        await setDoc(privateRef, {
          uid,
          ...settingsPayload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, settingsPayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }, []);

  const syncSettingsToFirestore = useCallback(async (settings: UserSettings, email?: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const uid = fbUser.uid;
    const privatePath = `users/${uid}/private/account`;
    const privateRef = doc(db, 'users', uid, 'private', 'account');

    let snap;
    try {
      snap = await getDoc(privateRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }

    try {
      const payload = buildPrivateAccountPayload(
        settings,
        fbUser.email || email || 'user@zetflix.app'
      );
      if (!snap.exists()) {
        await setDoc(privateRef, {
          uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }, []);

  const syncSubscriptionToFirestore = useCallback(
    async (channelId: string, subscribed: boolean) => {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      const safeChannelId = sanitizeId(channelId);
      const subPath = `users/${fbUser.uid}/subscriptions/${safeChannelId}`;
      const subRef = doc(db, 'users', fbUser.uid, 'subscriptions', safeChannelId);

      try {
        if (subscribed) {
          await setDoc(subRef, {
            uid: fbUser.uid,
            channelId: safeChannelId,
            subscribedAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(subRef);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, subPath);
      }
    },
    []
  );

  const syncVideoToFirestore = useCallback(async (video: VideoItem) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const safeId = sanitizeId(video.id);
    const videoPath = `videos/${safeId}`;
    const videoRef = doc(db, 'videos', safeId);

    try {
      const snap = await getDoc(videoRef);
      if (!snap.exists()) {
        await setDoc(videoRef, {
          id: safeId,
          ownerId: fbUser.uid,
          title: video.title.slice(0, 140) || 'Untitled',
          description: (video.description || '').slice(0, 2000),
          videoUrl: video.videoUrl.slice(0, 500),
          thumbnailUrl: (video.thumbnailUrl || '').slice(0, 500),
          duration: (video.duration || '0:30').slice(0, 20),
          category: (video.category || 'Vlogs').slice(0, 40),
          tags: (video.tags || []).slice(0, 10).map((t) => String(t).slice(0, 40)),
          isShort: Boolean(video.isShort),
          visibility: video.visibility,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(videoRef, {
          title: video.title.slice(0, 140) || 'Untitled',
          description: (video.description || '').slice(0, 2000),
          category: (video.category || 'Vlogs').slice(0, 40),
          tags: (video.tags || []).slice(0, 10).map((t) => String(t).slice(0, 40)),
          visibility: video.visibility,
          thumbnailUrl: (video.thumbnailUrl || '').slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, videoPath);
    }
  }, []);

  const syncWatchHistoryToFirestore = useCallback(async (video: VideoItem) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const uid = fbUser.uid;
    const safeHistoryId = sanitizeId(video.id);
    const historyPath = `users/${uid}/watchHistory/${safeHistoryId}`;
    const historyRef = doc(db, 'users', uid, 'watchHistory', safeHistoryId);

    try {
      const snap = await getDoc(historyRef);
      if (!snap.exists()) {
        await setDoc(historyRef, {
          id: safeHistoryId,
          uid,
          videoId: safeHistoryId,
          title: video.title.slice(0, 140) || 'Video',
          isShort: Boolean(video.isShort),
          thumbnailUrl: (video.thumbnailUrl || '').slice(0, 500),
          channelName: (video.channelName || 'ZetFlix Creator').slice(0, 80),
          watchedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(historyRef, {
          title: video.title.slice(0, 140) || 'Video',
          isShort: Boolean(video.isShort),
          watchedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, historyPath);
    }
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        firebaseReady,
        redirectError,
        clearRedirectError,
        deviceProfile,
        syncedDevices,
        remoteSyncedSettings,
        signInWithGoogle,
        logoutFirebase,
        syncAccountToFirestore,
        syncSettingsToFirestore,
        syncSubscriptionToFirestore,
        syncVideoToFirestore,
        syncWatchHistoryToFirestore,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

function queryDevices(uid: string) {
  return firestoreQuery(collection(db, 'users', uid, 'devices'), limit(15));
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}
