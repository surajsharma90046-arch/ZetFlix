import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type { AuthUser, UserSettings, VideoItem } from '../types';

interface GoogleSignInResult {
  user?: FirebaseUser;
  idToken?: string;
  redirectStarted?: boolean;
}

interface FirebaseContextValue {
  firebaseUser: FirebaseUser | null;
  firebaseReady: boolean;
  signInWithGoogle: (options?: { reuseCurrentSession?: boolean }) => Promise<GoogleSignInResult>;
  logoutFirebase: () => Promise<void>;
  syncAccountToFirestore: (user: AuthUser) => Promise<void>;
  syncSettingsToFirestore: (settings: UserSettings, email?: string) => Promise<void>;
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
  const defaultQuality = ALLOWED_QUALITIES.has(settings.defaultQuality) ? settings.defaultQuality : 'Auto';
  const interfaceMode = ALLOWED_INTERFACE_MODES.has(settings.interfaceMode) ? settings.interfaceMode : 'auto';
  const membershipPlan = ALLOWED_PLANS.has(settings.membershipPlan) ? settings.membershipPlan : 'none';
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
      typeof settings.membershipLastPaymentRef === 'string' && settings.membershipLastPaymentRef.length > 0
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
    updatedAt: serverTimestamp(),
  };
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);

  useEffect(() => {
    getRedirectResult(auth).catch(() => {
      // Ignore redirect probe errors on initial mount
    });
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseReady(true);
    });
    return () => unsub();
  }, []);

  // Only attach onSnapshot listener when auth is ready and user is authenticated
  useEffect(() => {
    if (!firebaseReady || !firebaseUser) return;
    const privatePath = `users/${firebaseUser.uid}/private/account`;
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'account');
    const unsub = onSnapshot(
      privateRef,
      () => {
        // Real-time subscription active for verified Firebase session
      },
      (error) => {
        // Non-fatal if user hasn't created their private doc yet
        if (!String(error.message).toLowerCase().includes('missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.GET, privatePath);
        }
      }
    );
    return () => unsub();
  }, [firebaseReady, firebaseUser]);

  const signInWithGoogle = useCallback(
    async (options?: { reuseCurrentSession?: boolean }): Promise<GoogleSignInResult> => {
      if (options?.reuseCurrentSession && auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken(true);
        return { user: auth.currentUser, idToken };
      }

      googleProvider.setCustomParameters({ prompt: 'select_account' });
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const idToken = await cred.user.getIdToken();
        return { user: cred.user, idToken };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';

        if (
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment'
        ) {
          try {
            localStorage.removeItem('zetflix_explicit_logout');
          } catch {
            // Ignore storage restriction
          }
          await signInWithRedirect(auth, googleProvider);
          return { redirectStarted: true };
        }

        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          throw new Error('Google sign-in popup was closed. Please try again.');
        }

        if (code === 'auth/unauthorized-domain') {
          const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
          throw new Error(
            `Domain "${host}" is not authorized in Firebase Authentication yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`
          );
        }

        if (code === 'auth/network-request-failed') {
          throw new Error('Network error while connecting to Google sign-in. Please check your connection.');
        }

        throw err;
      }
    },
    []
  );

  const logoutFirebase = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const syncAccountToFirestore = useCallback(async (user: AuthUser) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) return;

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
    if (!fbUser || !fbUser.emailVerified) return;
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

  const syncVideoToFirestore = useCallback(async (video: VideoItem) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) return;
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
    if (!fbUser || !fbUser.emailVerified) return;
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
        signInWithGoogle,
        logoutFirebase,
        syncAccountToFirestore,
        syncSettingsToFirestore,
        syncVideoToFirestore,
        syncWatchHistoryToFirestore,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}
