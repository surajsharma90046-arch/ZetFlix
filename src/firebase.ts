import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDIWalefOFNik2SNCj0TxOSbWeyFvkRqmw',
  authDomain: 'zetflix-730dc.firebaseapp.com',
  databaseURL: 'https://zetflix-730dc-default-rtdb.firebaseio.com',
  projectId: 'zetflix-730dc',
  storageBucket: 'zetflix-730dc.firebasestorage.app',
  messagingSenderId: '831501394426',
  appId: '1:831501394426:web:74441015160a28c2b7c443',
  measurementId: 'G-558YZ2R38B',
} as const;

export type DevicePlatform =
  | 'capacitor-android'
  | 'capacitor-ios'
  | 'android'
  | 'ios'
  | 'tablet'
  | 'desktop';

export interface FirebaseDeviceProfile {
  deviceId: string;
  deviceName: string;
  platform: DevicePlatform;
  isStandalonePwa: boolean;
  isCapacitorNative: boolean;
  isMobileOrTablet: boolean;
}

const DEVICE_ID_STORAGE_KEY = 'zetflix_device_id';

function getOrCreateDeviceId(): string {
  try {
    if (typeof window !== 'undefined') {
      const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (existing && existing.trim()) {
        return existing.trim().slice(0, 64);
      }
      const generated =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
          : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
      return generated;
    }
  } catch {
    // Ignore storage access errors in restricted modes
  }
  return 'dev_default';
}

export function detectFirebaseDeviceProfile(): FirebaseDeviceProfile {
  const deviceId = getOrCreateDeviceId();
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceId,
      deviceName: 'Web Server',
      platform: 'desktop',
      isStandalonePwa: false,
      isCapacitorNative: false,
      isMobileOrTablet: false,
    };
  }

  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  const isCapacitorNative =
    Boolean(cap?.isNativePlatform?.()) || window.location.protocol === 'capacitor:';
  const capPlatform = cap?.getPlatform?.() || '';

  const isStandalonePwa =
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);

  const ua = navigator.userAgent || '';
  const isIOS =
    capPlatform === 'ios' ||
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = capPlatform === 'android' || /android/i.test(ua);
  const isTabletWidth = window.innerWidth >= 768 && window.innerWidth <= 1100;
  const isMobileTouch = window.innerWidth <= 768 || navigator.maxTouchPoints > 1;

  let platform: DevicePlatform = 'desktop';
  let deviceName = 'Desktop Browser';

  if (isCapacitorNative && isAndroid) {
    platform = 'capacitor-android';
    deviceName = 'ZetFlix Android App';
  } else if (isCapacitorNative && isIOS) {
    platform = 'capacitor-ios';
    deviceName = 'ZetFlix iOS App';
  } else if (isIOS) {
    platform = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : 'ios';
    const base = /iPad/.test(ua) || navigator.platform === 'MacIntel' ? 'iPad' : 'iPhone';
    deviceName = isStandalonePwa ? `${base} PWA` : `${base} Safari`;
  } else if (isAndroid) {
    platform = 'android';
    deviceName = isStandalonePwa ? 'Android PWA' : isTabletWidth ? 'Android Tablet' : 'Android Mobile';
  } else if (isTabletWidth && isMobileTouch) {
    platform = 'tablet';
    deviceName = isStandalonePwa ? 'Tablet PWA' : 'Tablet Browser';
  } else {
    platform = 'desktop';
    const osLabel = /Macintosh|Mac OS X/i.test(ua)
      ? 'MacBook'
      : /Windows/i.test(ua)
        ? 'Windows PC'
        : /Linux/i.test(ua)
          ? 'Linux PC'
          : 'Desktop';
    deviceName = isStandalonePwa ? `${osLabel} App` : osLabel;
  }

  return {
    deviceId,
    deviceName,
    platform,
    isStandalonePwa,
    isCapacitorNative,
    isMobileOrTablet: platform !== 'desktop',
  };
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createMultiDeviceFirestore(): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      experimentalForceLongPolling: true,
    });
  } catch {
    try {
      return initializeFirestore(app, {
        experimentalForceLongPolling: true,
      });
    } catch {
      return getFirestore(app);
    }
  }
}

function createMultiDeviceAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const db = createMultiDeviceFirestore();
export const auth = createMultiDeviceAuth();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsInstance: Analytics | null = null;
export const analyticsPromise: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isAnalyticsSupported()
        .then((supported) => {
          if (supported) {
            analyticsInstance = getAnalytics(app);
            return analyticsInstance;
          }
          return null;
        })
        .catch(() => null)
    : Promise.resolve(null);

export function getFirebaseAnalytics(): Analytics | null {
  return analyticsInstance;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;

async function testConnection() {
  if (connectionChecked) return;
  connectionChecked = true;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

export function initFirebase() {
  void analyticsPromise;
  void testConnection();
  return { app, auth, db, deviceProfile: detectFirebaseDeviceProfile() };
}
