import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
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

interface FirebaseContextValue {
  firebaseUser: FirebaseUser | null;
  firebaseReady: boolean;
  signInWithGoogle: () => Promise<{ user: FirebaseUser; idToken: string }>;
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

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);

  useEffect(() => {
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

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const idToken = await cred.user.getIdToken();
    return { user: cred.user, idToken };
  }, []);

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

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid,
          name: user.name.slice(0, 60) || 'ZetFlix Creator',
          handle: sanitizeHandle(user.handle),
          avatarUrl: user.avatarUrl.slice(0, 500),
          bannerUrl: user.bannerUrl.slice(0, 500),
          bio: user.bio.slice(0, 500),
          subscriberCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          name: user.name.slice(0, 60) || 'ZetFlix Creator',
          handle: sanitizeHandle(user.handle),
          avatarUrl: user.avatarUrl.slice(0, 500),
          bannerUrl: user.bannerUrl.slice(0, 500),
          bio: user.bio.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    const privatePath = `users/${uid}/private/account`;
    const privateRef = doc(db, 'users', uid, 'private', 'account');
    try {
      const snap = await getDoc(privateRef);
      const settingsPayload = {
        email: (fbUser.email || user.email).slice(0, 160),
        location: (user.settings.location || 'India').slice(0, 80),
        defaultQuality: user.settings.defaultQuality,
        interfaceMode: user.settings.interfaceMode,
        membershipPlan: user.settings.membershipPlan,
        autoplay: Boolean(user.settings.autoplay),
        subtitlesEnabled: Boolean(user.settings.subtitlesEnabled),
        stableVolume: Boolean(user.settings.stableVolume),
        volumeBoost: Boolean(user.settings.volumeBoost),
        shortsMuted: Boolean(user.settings.shortsMuted),
        playbackSpeed: Number(user.settings.playbackSpeed ?? 1),
        restrictedMode: Boolean(user.settings.restrictedMode),
        screenTimeLimitMins: Math.max(0, Math.min(1440, Math.round(user.settings.screenTimeLimitMins ?? 0))),
        pauseHistory: Boolean(user.settings.pauseHistory),
        privateSubscriptions: Boolean(user.settings.privateSubscriptions),
        notifyUploads: Boolean(user.settings.notifyUploads),
        notifyLive: Boolean(user.settings.notifyLive),
        notifyComments: Boolean(user.settings.notifyComments),
        updatedAt: serverTimestamp(),
      };

      if (!snap.exists()) {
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

    try {
      const snap = await getDoc(privateRef);
      const payload = {
        email: (fbUser.email || email || 'user@zetflix.app').slice(0, 160),
        location: (settings.location || 'India').slice(0, 80),
        defaultQuality: settings.defaultQuality,
        interfaceMode: settings.interfaceMode,
        membershipPlan: settings.membershipPlan,
        autoplay: Boolean(settings.autoplay),
        subtitlesEnabled: Boolean(settings.subtitlesEnabled),
        stableVolume: Boolean(settings.stableVolume),
        volumeBoost: Boolean(settings.volumeBoost),
        shortsMuted: Boolean(settings.shortsMuted),
        playbackSpeed: Number(settings.playbackSpeed ?? 1),
        restrictedMode: Boolean(settings.restrictedMode),
        screenTimeLimitMins: Math.max(0, Math.min(1440, Math.round(settings.screenTimeLimitMins ?? 0))),
        pauseHistory: Boolean(settings.pauseHistory),
        privateSubscriptions: Boolean(settings.privateSubscriptions),
        notifyUploads: Boolean(settings.notifyUploads),
        notifyLive: Boolean(settings.notifyLive),
        notifyComments: Boolean(settings.notifyComments),
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(privateRef, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, privatePath);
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
