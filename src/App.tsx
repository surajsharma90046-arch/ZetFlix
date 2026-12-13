import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveView,
  AuthUser,
  ChannelProfile,
  LiveStreamItem,
  NotificationItem,
  PostItem,
  SearchResults,
  UserSettings,
  VideoItem,
} from './types';
import { api, getStoredToken, setStoredToken } from './lib/api';
import { Header } from './components/Header';
import { SidebarAndNav } from './components/SidebarAndNav';
import { HomeFeedView } from './components/HomeFeedView';
import { ShortsPlayerView } from './components/ShortsPlayerView';
import { VideoWatchModal } from './components/VideoWatchModal';
import { SearchResultsView } from './components/SearchResultsView';
import { CreateStudioModal, type CreateStudioDraft } from './components/CreateStudioModal';
import { LiveStreamView } from './components/LiveStreamView';
import { PostsView } from './components/PostsView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { ChannelProfileView } from './components/ChannelProfileView';
import { AccountSettingsView, AccountView } from './components/AccountAndSettingsView';
import { AccountPanelsModal, type AccountPanelType } from './components/AccountPanelsModal';
import { AuthModal } from './components/AuthModal';
import { SwitchAccountModal } from './components/SwitchAccountModal';
import { PaymentModal } from './components/PaymentModal';
import { detectHardwareMobileOrTablet } from './lib/deviceMedia';
import { hasActiveSubscription } from './lib/subscription';
import type { AppPanelId } from './lib/branding';
import { ZetFlixStudioPanel } from './components/ZetFlixStudioPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useFirebase } from './contexts/FirebaseContext';

const GUEST_SETTINGS_KEY = 'zetflix_guest_settings';
const EXPLICIT_LOGOUT_KEY = 'zetflix_explicit_logout';

const DEFAULT_SETTINGS: UserSettings = {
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

function loadGuestSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(GUEST_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const {
    firebaseUser,
    firebaseReady,
    remoteSyncedSettings,
    logoutFirebase,
    syncSettingsToFirestore,
    syncSubscriptionToFirestore,
    syncVideoToFirestore,
    syncWatchHistoryToFirestore,
  } = useFirebase();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initialAuthChecked, setInitialAuthChecked] = useState(false);
  const [guestSettings, setGuestSettings] = useState<UserSettings>(loadGuestSettings);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [switchAccountOpen, setSwitchAccountOpen] = useState(false);
  const [accountPanel, setAccountPanel] = useState<AccountPanelType>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  const [activePanel, setActivePanel] = useState<AppPanelId>(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('panel');
      if (p === 'studio' || p === 'zetflix') return p;
    } catch {
      // Ignore URL search read error
    }
    return 'zetflix';
  });

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [viewHistory, setViewHistory] = useState<
    Array<{
      view: ActiveView;
      channelId: string;
      searchQuery: string;
      searchResults: SearchResults | null;
    }>
  >([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [detectedDeviceLabel, setDetectedDeviceLabel] = useState('Auto');
  const [isHardwareMobileOrTablet, setIsHardwareMobileOrTablet] = useState<boolean>(() =>
    detectHardwareMobileOrTablet()
  );

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [shorts, setShorts] = useState<VideoItem[]>([]);
  const [myUploads, setMyUploads] = useState<VideoItem[]>([]);
  const [channels, setChannels] = useState<ChannelProfile[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [streams, setStreams] = useState<LiveStreamItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [watchingVideo, setWatchingVideo] = useState<VideoItem | null>(null);
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [shortsOpenMode, setShortsOpenMode] = useState<'player' | 'feed'>('player');
  const [activeLiveStream, setActiveLiveStream] = useState<LiveStreamItem | null>(null);
  const [activeChannelId, setActiveChannelId] = useState<string>('');
  const [channelRefreshKey, setChannelRefreshKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState<'video' | 'short' | 'live' | 'post'>('video');
  const [createDraft, setCreateDraft] = useState<CreateStudioDraft | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [wsSocket, setWsSocket] = useState<WebSocket | null>(null);
  const stepBackRef = useRef<() => void>(() => {});
  const pushedDepthRef = useRef(0);
  const suppressPopCountRef = useRef(0);
  const loadSeqRef = useRef(0);
  const restoringFirebaseRef = useRef(false);

  const activeSettings = user ? user.settings : guestSettings;
  const hasSubscription = hasActiveSubscription(activeSettings);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  const loadAllData = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const [meRes, vidsRes, shortsRes, chRes, postsRes, streamsRes] = await Promise.all([
        api.getMe(),
        api.getVideos({ type: 'video' }),
        api.getVideos({ type: 'short' }),
        api.getChannels(),
        api.getPosts(),
        api.getStreams(),
      ]);
      if (seq !== loadSeqRef.current) return;
      setUser(meRes.user);
      if (meRes.user) {
        try {
          localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
        } catch {
          // Ignore storage error
        }
      }
      if (meRes.sessionToken) {
        setStoredToken(meRes.sessionToken);
      } else if (!meRes.user) {
        setStoredToken(null);
      }
      setVideos(vidsRes.videos);
      setShorts(shortsRes.videos);
      setChannels(chRes.channels);
      setPosts(postsRes.posts);
      setStreams(streamsRes.streams);

      if (meRes.user) {
        api
          .getVideos({ channelId: meRes.user.id, includePrivate: true })
          .then((r) => setMyUploads(r.videos))
          .catch(() => {});
        api
          .getNotifications()
          .then((nr) => {
            if (Array.isArray(nr.notifications) && nr.notifications.length > 0) {
              setNotifications((prev) => {
                const existingIds = new Set(prev.map((p) => p.id));
                const mapped: NotificationItem[] = nr.notifications
                  .filter((sn: any) => !existingIds.has(sn.id))
                  .map((sn: any) => ({
                    id: sn.id,
                    kind: 'system' as const,
                    title: sn.title,
                    subtitle: sn.message,
                    createdAt: sn.createdAt,
                    read: Boolean(sn.read),
                    targetVideoId: sn.targetVideoId,
                  }));
                return [...mapped, ...prev].slice(0, 40);
              });
            }
          })
          .catch(() => {});
      } else {
        setMyUploads([]);
      }

      setNotifications((prev) => {
        if (prev.length > 0) return prev;
        const seeded: NotificationItem[] = [
          ...streamsRes.streams
            .filter((st) => st.isLive)
            .slice(0, 2)
            .map((st) => ({
              id: `notif_live_${st.id}`,
              kind: 'live' as const,
              title: `${st.channelName} is live: ${st.title}`,
              subtitle: `${st.category} · Live stream`,
              thumbnailUrl: st.thumbnailUrl,
              avatarUrl: st.channelAvatar,
              createdAt: st.startedAt,
              read: false,
              targetStreamId: st.id,
              targetChannelId: st.channelId,
            })),
          ...shortsRes.videos.slice(0, 2).map((s) => ({
            id: `notif_short_${s.id}`,
            kind: 'short' as const,
            title: `${s.channelName} uploaded a Short: ${s.title}`,
            subtitle: 'New in Shorts',
            thumbnailUrl: s.thumbnailUrl,
            avatarUrl: s.channelAvatar,
            createdAt: s.createdAt,
            read: false,
            targetVideoId: s.id,
            targetChannelId: s.channelId,
          })),
          ...vidsRes.videos.slice(0, 3).map((v) => ({
            id: `notif_vid_${v.id}`,
            kind: 'video' as const,
            title: `${v.channelName} uploaded: ${v.title}`,
            subtitle: v.category,
            thumbnailUrl: v.thumbnailUrl,
            avatarUrl: v.channelAvatar,
            createdAt: v.createdAt,
            read: true,
            targetVideoId: v.id,
            targetChannelId: v.channelId,
          })),
        ];
        return seeded;
      });
    } catch {
      // Initial load error handled cleanly
    } finally {
      if (seq === loadSeqRef.current) {
        setInitialAuthChecked(true);
      }
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Restore server/fallback session cleanly if Firebase Auth session is already signed in
  useEffect(() => {
    if (!initialAuthChecked || !firebaseReady || user || !firebaseUser) return;
    let explicitlyLoggedOut = false;
    try {
      explicitlyLoggedOut = localStorage.getItem(EXPLICIT_LOGOUT_KEY) === '1';
    } catch {
      explicitlyLoggedOut = false;
    }
    if (explicitlyLoggedOut || restoringFirebaseRef.current) return;

    restoringFirebaseRef.current = true;
    firebaseUser
      .getIdToken()
      .then((idToken) => api.firebaseSignIn(idToken, false))
      .then(async (res) => {
        setStoredToken(res.token);
        setUser(res.user);
        await loadAllData();
      })
      .catch(() => {
        // User can sign in manually from AuthModal
      })
      .finally(() => {
        restoringFirebaseRef.current = false;
      });
  }, [initialAuthChecked, firebaseReady, user, firebaseUser, loadAllData]);

  // Apply real-time settings updates synced from other devices
  useEffect(() => {
    if (!remoteSyncedSettings || !user) return;
    setUser((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          ...remoteSyncedSettings,
        },
      };
    });
  }, [remoteSyncedSettings]);

  // Multi-device OS & Viewport detection (Windows, MacBook, Android, iOS, Tablet)
  useEffect(() => {
    const applyOS = () => {
      const pref = activeSettings.interfaceMode ?? 'auto';
      document.body.classList.remove(
        'os-ios',
        'os-android',
        'os-desktop',
        'device-mobile',
        'device-tablet',
        'device-desktop'
      );

      const ua = navigator.userAgent || '';
      const width = window.innerWidth;
      const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isAndroid = /android/i.test(ua);
      const isMac = /Macintosh|Mac OS X/i.test(ua);
      const isWindows = /Windows/i.test(ua);

      let osClass = 'desktop';
      let label = isMac ? 'MacBook' : isWindows ? 'Windows PC' : 'Desktop';

      if (pref !== 'auto') {
        if (pref === 'ios') {
          osClass = 'ios';
          label = 'iOS';
        } else if (pref === 'android') {
          osClass = 'android';
          label = 'Android';
        } else if (pref === 'tablet') {
          osClass = 'desktop';
          label = 'Tablet';
          document.body.classList.add('device-tablet');
        } else {
          osClass = 'desktop';
          label = isMac ? 'MacBook' : 'Desktop';
        }
      } else if (isIOS) {
        osClass = 'ios';
        label = width >= 768 ? 'iPad (iOS)' : 'iPhone (iOS)';
      } else if (isAndroid) {
        osClass = 'android';
        label = width >= 768 ? 'Android Tablet' : 'Android';
      } else if (width <= 768) {
        osClass = 'android';
        label = 'Mobile';
      } else if (width <= 1060) {
        osClass = 'desktop';
        label = 'Tablet';
      }

      document.body.classList.add(`os-${osClass}`);
      if (width <= 768) document.body.classList.add('device-mobile');
      else if (width <= 1060) document.body.classList.add('device-tablet');
      else document.body.classList.add('device-desktop');

      setDetectedDeviceLabel(pref === 'auto' ? label : `${label} Mode`);
      setIsHardwareMobileOrTablet(detectHardwareMobileOrTablet());
    };

    applyOS();
    window.addEventListener('resize', applyOS);
    return () => window.removeEventListener('resize', applyOS);
  }, [activeSettings.interfaceMode]);

  const handleUpdateSettings = async (patch: Partial<UserSettings>) => {
    if (user) {
      try {
        const res = await api.updateSettings(patch);
        setUser(res.user);
        void syncSettingsToFirestore(res.user.settings, res.user.email).catch(() => {});
        showToast('Setting saved');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save setting');
      }
    } else {
      const next = { ...guestSettings, ...patch };
      setGuestSettings(next);
      try {
        localStorage.setItem(GUEST_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      showToast('Setting saved');
    }
  };

  const handleSelectDeviceMode = (mode: UserSettings['interfaceMode']) => {
    const names: Record<UserSettings['interfaceMode'], string> = {
      auto: 'Mobile / Tablet Auto Mode',
      android: 'Android Mobile Mode',
      ios: 'iPhone / iPad Mode',
      tablet: 'Tablet Mode',
      desktop: 'Desktop Mode',
    };
    handleUpdateSettings({ interfaceMode: mode });
    showToast(`Switched to ${names[mode]}`);
  };

  const handleCycleDeviceMode = () => {
    const order: UserSettings['interfaceMode'][] = ['auto', 'android', 'ios', 'tablet', 'desktop'];
    const current = activeSettings.interfaceMode;
    const next = order[(order.indexOf(current) + 1) % order.length];
    handleSelectDeviceMode(next);
  };

  // Persistent WebSocket connection for real-time updates
  useEffect(() => {
    let closed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      setWsSocket(socket);

      socket.onopen = () => {
        const token = getStoredToken();
        if (token && socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ event: 'auth', payload: { token } }));
        }
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { event: string; payload: any };
          if (msg.event === 'content:published') {
            const { kind, item } = msg.payload;
            if (kind === 'video') {
              setVideos((prev) => (prev.some((v) => v.id === item.id) ? prev : [item, ...prev]));
              setNotifications((prev) =>
                prev.some((n) => n.targetVideoId === item.id)
                  ? prev
                  : [
                      {
                        id: `notif_${item.id}`,
                        kind: 'video' as const,
                        title: `${item.channelName} uploaded: ${item.title}`,
                        subtitle: item.category || 'New video',
                        thumbnailUrl: item.thumbnailUrl,
                        avatarUrl: item.channelAvatar,
                        createdAt: item.createdAt,
                        read: false,
                        targetVideoId: item.id,
                        targetChannelId: item.channelId,
                      },
                      ...prev,
                    ].slice(0, 30)
              );
            } else if (kind === 'short') {
              setShorts((prev) => (prev.some((s) => s.id === item.id) ? prev : [item, ...prev]));
              setNotifications((prev) =>
                prev.some((n) => n.targetVideoId === item.id)
                  ? prev
                  : [
                      {
                        id: `notif_${item.id}`,
                        kind: 'short' as const,
                        title: `${item.channelName} posted a Short: ${item.title}`,
                        subtitle: 'New in Shorts',
                        thumbnailUrl: item.thumbnailUrl,
                        avatarUrl: item.channelAvatar,
                        createdAt: item.createdAt,
                        read: false,
                        targetVideoId: item.id,
                        targetChannelId: item.channelId,
                      },
                      ...prev,
                    ].slice(0, 30)
              );
            } else if (kind === 'post') {
              setPosts((prev) => (prev.some((p) => p.id === item.id) ? prev : [item, ...prev]));
            }
          } else if (msg.event === 'channel:subscribed') {
            const { channelId, subscriberCount } = msg.payload;
            setChannels((prev) =>
              prev.map((c) => (c.id === channelId ? { ...c, subscriberCount } : c))
            );
            setVideos((prev) =>
              prev.map((v) =>
                v.channelId === channelId ? { ...v, channelSubscriberCount: subscriberCount } : v
              )
            );
            setShorts((prev) =>
              prev.map((s) =>
                s.channelId === channelId ? { ...s, channelSubscriberCount: subscriberCount } : s
              )
            );
            setWatchingVideo((prev) =>
              prev && prev.channelId === channelId
                ? { ...prev, channelSubscriberCount: subscriberCount }
                : prev
            );
          } else if (msg.event === 'stream:started') {
            setStreams((prev) => [msg.payload, ...prev.filter((s) => s.id !== msg.payload.id)]);
            setNotifications((prev) => [
              {
                id: `notif_live_${msg.payload.id}`,
                kind: 'live' as const,
                title: `${msg.payload.channelName} went live: ${msg.payload.title}`,
                subtitle: 'Live now',
                thumbnailUrl: msg.payload.thumbnailUrl,
                avatarUrl: msg.payload.channelAvatar,
                createdAt: msg.payload.startedAt,
                read: false,
                targetStreamId: msg.payload.id,
                targetChannelId: msg.payload.channelId,
              },
              ...prev.filter((n) => n.targetStreamId !== msg.payload.id),
            ].slice(0, 30));
          } else if (msg.event === 'stream:viewers') {
            const { streamId, viewerCount } = msg.payload;
            setStreams((prev) =>
              prev.map((s) => (s.id === streamId ? { ...s, viewerCount } : s))
            );
          } else if (msg.event === 'stream:ended') {
            const { streamId } = msg.payload;
            setStreams((prev) =>
              prev.map((s) => (s.id === streamId ? { ...s, isLive: false } : s))
            );
          } else if (msg.event === 'video:copyright_updated') {
            const { videoId, copyrightStatus, copyrightDetails } = msg.payload;
            const patchVideo = (v: VideoItem) =>
              v.id === videoId ? { ...v, copyrightStatus, copyrightDetails } : v;
            setVideos((prev) => prev.map(patchVideo));
            setShorts((prev) => prev.map(patchVideo));
            setMyUploads((prev) => prev.map(patchVideo));
            setWatchingVideo((prev) => (prev && prev.id === videoId ? patchVideo(prev) : prev));
            if (copyrightStatus === 'copyrighted') {
              showToast('Copyright Alert (~10s check): >50% match detected. Monetization disabled.');
              setNotifications((prev) => [
                {
                  id: `notif_cr_${videoId}_${Date.now()}`,
                  kind: 'system' as const,
                  title: 'Copyright Claim Detected (~10s Check)',
                  subtitle: `Match ${copyrightDetails?.overallMatchPercent ?? '>50'}% exceeded 50% limit. Monetization disabled.`,
                  createdAt: new Date().toISOString(),
                  read: false,
                  targetVideoId: videoId,
                },
                ...prev,
              ].slice(0, 40));
            }
          } else if (msg.event === 'membership:reviewed') {
            void loadAllData();
            if (msg.payload?.status === 'approved') {
              showToast('Membership approved! Blue Tick badge & all plans unlocked.');
            }
          } else if (msg.event === 'notification:new' && msg.payload) {
            const sn = msg.payload;
            const newNotif: NotificationItem = {
              id: sn.id,
              kind: 'system',
              title: sn.title,
              subtitle: sn.message,
              createdAt: sn.createdAt || new Date().toISOString(),
              read: Boolean(sn.read),
              targetVideoId: sn.targetVideoId,
            };
            setNotifications((prev) =>
              prev.some((n) => n.id === newNotif.id) ? prev : [newNotif, ...prev].slice(0, 40)
            );
            showToast(sn.title);
          }
        } catch {
          // Ignore malformed WS events
        }
      };

      socket.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, []);

  useEffect(() => {
    if (wsSocket && wsSocket.readyState === WebSocket.OPEN) {
      wsSocket.send(JSON.stringify({ event: 'auth', payload: { token: getStoredToken() } }));
    }
  }, [user?.id, wsSocket]);

  const pushHistoryMarker = () => {
    try {
      window.history.pushState({ zfLayer: true }, '', window.location.href);
    } catch {
      // Ignore history restriction
    }
  };

  const handleNavigate = (view: ActiveView) => {
    if (view !== activeView) {
      setViewHistory((prev) => [
        ...prev.slice(-19),
        { view: activeView, channelId: activeChannelId, searchQuery, searchResults },
      ]);
    }
    setWatchingVideo(null);
    if (view !== 'live') setActiveLiveStream(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPanel = (panel: AccountPanelType) => {
    if (panel === 'memberships') {
      setPaymentModalOpen(true);
      return;
    }
    setAccountPanel(panel);
  };

  const handleStepBack = () => {
    if (paymentModalOpen) {
      setPaymentModalOpen(false);
      return;
    }
    if (switchAccountOpen) {
      setSwitchAccountOpen(false);
      return;
    }
    if (authModalOpen) {
      setAuthModalOpen(false);
      return;
    }
    if (accountPanel) {
      setAccountPanel(null);
      return;
    }
    if (createOpen) {
      setCreateOpen(false);
      setCreateDraft(null);
      return;
    }
    if (watchingVideo) {
      setWatchingVideo(null);
      return;
    }
    if (activeView === 'live' && activeLiveStream) {
      setActiveLiveStream(null);
      return;
    }
    if (viewHistory.length > 0) {
      const prevEntry = viewHistory[viewHistory.length - 1];
      setViewHistory((prev) => prev.slice(0, -1));
      setActiveChannelId(prevEntry.channelId);
      setSearchQuery(prevEntry.searchQuery);
      setSearchResults(prevEntry.searchResults);
      setActiveView(prevEntry.view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (activeView !== 'home') {
      setActiveChannelId('');
      setActiveView('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAllBack = () => {
    setPaymentModalOpen(false);
    setSwitchAccountOpen(false);
    setAuthModalOpen(false);
    setAccountPanel(null);
    setCreateOpen(false);
    setCreateDraft(null);
    setWatchingVideo(null);
    setActiveLiveStream(null);
    setViewHistory([]);
    setActiveChannelId('');
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  stepBackRef.current = handleStepBack;

  // Compute active navigation depth so Mobile & Tablet device Back button ALWAYS steps 1 layer back
  const appLayerDepth =
    viewHistory.length +
    (activeView !== 'home' && viewHistory.length === 0 ? 1 : 0) +
    (watchingVideo ? 1 : 0) +
    (activeView === 'live' && activeLiveStream ? 1 : 0) +
    (createOpen ? 1 : 0) +
    (accountPanel ? 1 : 0) +
    (authModalOpen && !user ? 1 : 0) +
    (switchAccountOpen && Boolean(user) ? 1 : 0) +
    (paymentModalOpen ? 1 : 0);

  useEffect(() => {
    if (appLayerDepth > pushedDepthRef.current) {
      const delta = appLayerDepth - pushedDepthRef.current;
      for (let i = 0; i < delta; i += 1) {
        pushHistoryMarker();
      }
      pushedDepthRef.current = appLayerDepth;
    } else if (appLayerDepth < pushedDepthRef.current) {
      const diff = pushedDepthRef.current - appLayerDepth;
      pushedDepthRef.current = appLayerDepth;
      suppressPopCountRef.current += diff;
      try {
        window.history.go(-diff);
      } catch {
        suppressPopCountRef.current = 0;
      }
    }
  }, [appLayerDepth]);

  useEffect(() => {
    const onPopState = () => {
      if (suppressPopCountRef.current > 0) {
        suppressPopCountRef.current -= 1;
        return;
      }
      pushedDepthRef.current = Math.max(0, pushedDepthRef.current - 1);
      stepBackRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep document.title synchronized so Mobile & Tablet system View (Recents/Overview) shows the current screen
  useEffect(() => {
    if (activePanel === 'studio') {
      document.title = user ? `${user.name} Studio — ZetFlix Studio` : 'ZetFlix Studio';
    } else if (watchingVideo) {
      document.title = `${watchingVideo.title} — ZetFlix`;
    } else if (activeView === 'channel' && activeChannelId) {
      const ch = channels.find((c) => c.id === activeChannelId);
      document.title = ch ? `${ch.name} (@${ch.handle}) — ZetFlix` : 'Channel — ZetFlix';
    } else if (activeView === 'shorts') {
      document.title = 'Shorts — ZetFlix';
    } else if (activeView === 'live') {
      document.title = activeLiveStream ? `${activeLiveStream.title} (Live) — ZetFlix` : 'Live — ZetFlix';
    } else if (activeView === 'search' && searchQuery.trim()) {
      document.title = `${searchQuery.trim()} — ZetFlix Search`;
    } else if (activeView === 'settings') {
      document.title = 'Settings — ZetFlix';
    } else if (activeView === 'subscriptions') {
      document.title = 'Subscriptions — ZetFlix';
    } else if (activeView === 'account') {
      document.title = user ? `${user.name} — ZetFlix` : 'Account — ZetFlix';
    } else {
      document.title = 'ZetFlix — Adaptive Desktop, Android, iOS & Tablet Streaming';
    }
  }, [activePanel, watchingVideo, activeView, activeChannelId, activeLiveStream, searchQuery, channels, user]);

  const openAuthIfAllowed = () => {
    if (user) {
      setSwitchAccountOpen(true);
      return;
    }
    setAuthModalOpen(true);
  };

  const handleOpenCreate = (tab: 'video' | 'short' | 'live' | 'post', draft: CreateStudioDraft | null = null) => {
    if (!user) {
      openAuthIfAllowed();
      showToast('Login with Gmail & password to create content');
      return;
    }
    setCreateDraft(draft);
    setCreateInitialTab(tab);
    setCreateOpen(true);
  };

  const handleWatchVideo = async (video: VideoItem) => {
    setWatchingVideo(video);
    try {
      const viewRes = await api.recordView(video.id, user?.settings?.location);
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, views: viewRes.views } : v))
      );
      setWatchingVideo((prev) =>
        prev && prev.id === video.id ? { ...prev, views: viewRes.views } : prev
      );
      if (user && !activeSettings.pauseHistory) {
        api.recordHistory(video.id).catch(() => {});
        void syncWatchHistoryToFirestore(video).catch(() => {});
      }
    } catch {
      // Ignore view error
    }
  };

  const handleRecordShortView = async (videoId: string) => {
    try {
      const viewRes = await api.recordView(videoId, user?.settings?.location);
      setShorts((prev) =>
        prev.map((s) => (s.id === videoId ? { ...s, views: viewRes.views } : s))
      );
      if (user && !activeSettings.pauseHistory) {
        api.recordHistory(videoId).catch(() => {});
        const shortItem = shorts.find((s) => s.id === videoId);
        if (shortItem) {
          void syncWatchHistoryToFirestore(shortItem).catch(() => {});
        }
      }
    } catch {
      // Ignore
    }
  };

  const handleToggleLike = async (videoId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await api.toggleVideoLike(videoId);
      const applyPatch = (v: VideoItem) =>
        v.id === videoId
          ? {
              ...v,
              isLiked: res.isLiked,
              likesCount: res.likesCount,
              isDisliked: res.isDisliked,
              dislikesCount: res.dislikesCount,
            }
          : v;
      setVideos((prev) => prev.map(applyPatch));
      setShorts((prev) => prev.map(applyPatch));
      setWatchingVideo((prev) => (prev ? applyPatch(prev) : null));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not like');
    }
  };

  const handleToggleDislike = async (videoId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await api.toggleVideoDislike(videoId);
      const applyPatch = (v: VideoItem) =>
        v.id === videoId
          ? {
              ...v,
              isDisliked: res.isDisliked,
              dislikesCount: res.dislikesCount,
              isLiked: res.isLiked,
              likesCount: res.likesCount,
            }
          : v;
      setVideos((prev) => prev.map(applyPatch));
      setShorts((prev) => prev.map(applyPatch));
      setWatchingVideo((prev) => (prev ? applyPatch(prev) : null));
      showToast(res.isDisliked ? 'Disliked video' : 'Dislike removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not dislike');
    }
  };

  const handleToggleSave = async (videoId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Login to save videos');
      return;
    }
    try {
      const res = await api.toggleVideoSave(videoId);
      const applyPatch = (v: VideoItem) =>
        v.id === videoId ? { ...v, isSaved: res.isSaved } : v;
      setVideos((prev) => prev.map(applyPatch));
      setShorts((prev) => prev.map(applyPatch));
      setWatchingVideo((prev) => (prev ? applyPatch(prev) : null));
      if (Array.isArray(res.savedVideoIds)) {
        const nextSettings = { ...activeSettings, savedVideoIds: res.savedVideoIds };
        setUser((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
        void syncSettingsToFirestore(nextSettings, user.email).catch(() => {});
      }
      showToast(res.isSaved ? 'Saved to your account' : 'Removed from saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save video');
    }
  };

  const handleRemixShort = (shortItem: VideoItem) => {
    handleOpenCreate('short', {
      tab: 'short',
      title: `Remix: ${shortItem.title}`,
      description: `Remixed from @${shortItem.channelHandle}`,
      tags: ['remix', ...shortItem.tags].join(', '),
    });
  };

  const handleUseSongTemplate = (shortItem: VideoItem) => {
    handleOpenCreate('short', {
      tab: 'short',
      title: `${shortItem.title.replace(/#shorts/gi, '').trim()} #shorts`,
      description: `Created with Song template from @${shortItem.channelHandle}`,
      tags: ['song template', 'music', ...shortItem.tags].join(', '),
    });
  };

  const handleToggleSubscribe = async (channelId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Login to subscribe to channels');
      return;
    }
    try {
      const res = await api.toggleSubscribe(channelId);
      void syncSubscriptionToFirestore(channelId, res.subscribed).catch(() => {});
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? { ...c, isSubscribed: res.subscribed, subscriberCount: res.subscriberCount }
            : c
        )
      );
      setVideos((prev) =>
        prev.map((v) =>
          v.channelId === channelId
            ? {
                ...v,
                isSubscribed: res.subscribed,
                channelSubscriberCount: res.subscriberCount,
              }
            : v
        )
      );
      setShorts((prev) =>
        prev.map((s) =>
          s.channelId === channelId
            ? {
                ...s,
                isSubscribed: res.subscribed,
                channelSubscriberCount: res.subscriberCount,
              }
            : s
        )
      );
      setWatchingVideo((prev) =>
        prev && prev.channelId === channelId
          ? {
              ...prev,
              isSubscribed: res.subscribed,
              channelSubscriberCount: res.subscriberCount,
            }
          : prev
      );
      setActiveLiveStream((prev) =>
        prev && prev.channelId === channelId
          ? {
              ...prev,
              isSubscribed: res.subscribed,
              channelSubscriberCount: res.subscriberCount,
            }
          : prev
      );
      if (searchResults) {
        setSearchResults((prev) =>
          prev
            ? {
                ...prev,
                channels: prev.channels.map((c) =>
                  c.id === channelId
                    ? { ...c, isSubscribed: res.subscribed, subscriberCount: res.subscriberCount }
                    : c
                ),
              }
            : null
        );
      }
      showToast(
        res.subscribed
          ? `Subscribed (${res.subscriberCount} ${res.subscriberCount === 1 ? 'subscriber' : 'subscribers'})`
          : 'Unsubscribed'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription update failed');
    }
  };

  const handleExecuteSearch = async (query: string) => {
    if (activeView !== 'search') {
      setViewHistory((prev) => [
        ...prev.slice(-19),
        { view: activeView, channelId: activeChannelId, searchQuery, searchResults },
      ]);
    }
    setWatchingVideo(null);
    setActiveView('search');
    setSearchLoading(true);
    try {
      const res = await api.search(query);
      setSearchResults(res);
    } catch {
      showToast('Search failed');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleOpenChannel = (channelId: string) => {
    if (activeView !== 'channel' || activeChannelId !== channelId) {
      setViewHistory((prev) => [
        ...prev.slice(-19),
        { view: activeView, channelId: activeChannelId, searchQuery, searchResults },
      ]);
    }
    setWatchingVideo(null);
    setActiveChannelId(channelId);
    setActiveView('channel');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    try {
      localStorage.setItem(EXPLICIT_LOGOUT_KEY, '1');
    } catch {
      // Ignore storage error
    }
    await api.logout().catch(() => {});
    await logoutFirebase().catch(() => {});
    setStoredToken(null);
    setUser(null);
    await loadAllData();
    showToast('Logged out');
  };

  const myVideos = user
    ? myUploads.length > 0
      ? myUploads
      : [...videos, ...shorts].filter((v) => v.channelId === user.id)
    : [];

  const displayNotifications: NotificationItem[] =
    user?.settings?.membershipAutoPayPendingApproval
      ? [
          {
            id: 'notif_autopay_renewal',
            kind: 'system',
            title: 'Auto-Pay Renewal Confirmation Required',
            subtitle: 'Tap to confirm Yes / No before payment is processed',
            avatarUrl: user.avatarUrl,
            createdAt: new Date().toISOString(),
            read: false,
            targetPanel: 'memberships',
          },
          ...notifications.filter((n) => n.id !== 'notif_autopay_renewal'),
        ]
      : notifications;

  const handleSelectNotification = (item: NotificationItem) => {
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    if (item.targetPanel === 'memberships') {
      setAccountPanel('memberships');
      return;
    }
    if (item.targetVideoId) {
      const targetShortIdx = shorts.findIndex((s) => s.id === item.targetVideoId);
      if (targetShortIdx >= 0) {
        setActiveShortIndex(targetShortIdx);
        setShortsOpenMode('player');
        handleNavigate('shorts');
        return;
      }
      const targetVideo = videos.find((v) => v.id === item.targetVideoId);
      if (targetVideo) {
        handleWatchVideo(targetVideo);
        return;
      }
    }
    if (item.targetStreamId) {
      const st = streams.find((s) => s.id === item.targetStreamId);
      if (st) {
        setActiveLiveStream(st);
        handleNavigate('live');
        return;
      }
    }
    if (item.targetChannelId) {
      handleOpenChannel(item.targetChannelId);
    }
  };

  const isForcedMobile =
    activeSettings.interfaceMode === 'android' || activeSettings.interfaceMode === 'ios';
  const isMobileOrTablet =
    isForcedMobile || activeSettings.interfaceMode === 'tablet' || isHardwareMobileOrTablet;

  // Adaptive container preview width when testing Mobile / Tablet on Desktop
  const previewFrameClass = isForcedMobile
    ? 'max-w-[430px] mx-auto'
    : activeSettings.interfaceMode === 'tablet'
      ? 'max-w-[860px] mx-auto'
      : 'max-w-[1440px] mx-auto';

  const handleSwitchPanel = (panel: AppPanelId) => {
    setActivePanel(panel);
    setWatchingVideo(null);
    void loadAllData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white">
      {activePanel === 'studio' && (
        <ZetFlixStudioPanel
          user={user}
          myVideos={myVideos}
          posts={posts}
          streams={streams}
          onOpenAuth={openAuthIfAllowed}
          onOpenCreate={(tab) => handleOpenCreate(tab)}
          onWatchVideo={handleWatchVideo}
          onWatchShort={(s) => handleWatchVideo(s)}
          onOpenPaymentModal={() => setPaymentModalOpen(true)}
          onOpenChannel={(channelId) => {
            setActivePanel('zetflix');
            handleOpenChannel(channelId);
          }}
          onBackToZetFlix={() => handleSwitchPanel('zetflix')}
          onDataMutated={() => {
            setChannelRefreshKey((k) => k + 1);
            void loadAllData();
          }}
          onToast={showToast}
        />
      )}

      {activePanel === 'zetflix' && (
        <>
          <Header
            user={user}
            location={activeSettings.location}
            searchQuery={searchQuery}
            deviceMode={activeSettings.interfaceMode}
            detectedLabel={detectedDeviceLabel}
            notifications={displayNotifications}
            onCycleDeviceMode={handleCycleDeviceMode}
            onSearchChange={setSearchQuery}
            onExecuteSearch={handleExecuteSearch}
            onNavigate={handleNavigate}
            onOpenPanel={handleOpenPanel}
            onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
            onOpenCreate={handleOpenCreate}
            onOpenAuth={openAuthIfAllowed}
            onOpenSwitchAccount={() => setSwitchAccountOpen(true)}
            onOpenPaymentModal={() => setPaymentModalOpen(true)}
            onOpenStudio={() => handleSwitchPanel('studio')}
            onLogout={handleLogout}
            onSelectNotification={handleSelectNotification}
            onMarkAllNotificationsRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            onToast={showToast}
          />

          <SidebarAndNav
            activeView={activeView}
            collapsed={sidebarCollapsed}
            deviceMode={activeSettings.interfaceMode}
            onNavigate={handleNavigate}
            onOpenShorts={() => {
              setActiveShortIndex(0);
              setShortsOpenMode('player');
              handleNavigate('shorts');
            }}
            onOpenCreate={() => handleOpenCreate('video')}
          />

          <main
            className={`pt-14 pb-20 md:pb-10 transition-all ${
              isForcedMobile ? '' : sidebarCollapsed ? 'md:pl-[76px]' : 'md:pl-56'
            }`}
          >
            <div className={`${previewFrameClass} px-4 sm:px-6 py-4`}>
          {activeView === 'home' && (
            <HomeFeedView
              videos={videos}
              shorts={shorts}
              liveStreams={streams}
              posts={posts}
              activeCategory={activeCategory}
              deviceMode={activeSettings.interfaceMode}
              hasSubscription={hasSubscription}
              onSelectCategory={setActiveCategory}
              onWatchVideo={handleWatchVideo}
              onWatchShort={(idx, mode) => {
                setActiveShortIndex(idx);
                setShortsOpenMode(mode ?? 'player');
                handleNavigate('shorts');
              }}
              onWatchStream={(stream) => {
                setActiveLiveStream(stream);
                handleNavigate('live');
              }}
              onOpenChannel={handleOpenChannel}
              onOpenPosts={() => handleNavigate('posts')}
              onOpenMemberships={() => setPaymentModalOpen(true)}
            />
          )}

          {activeView === 'live' && (
            <LiveStreamView
              streams={streams}
              activeStream={activeLiveStream}
              currentUser={user}
              wsSocket={wsSocket}
              hideBackButton={isMobileOrTablet}
              onSelectStream={setActiveLiveStream}
              onStartNewLive={() => handleOpenCreate('live')}
              onStreamEnded={(streamId, vod) => {
                setStreams((prev) =>
                  prev.map((s) => (s.id === streamId ? { ...s, isLive: false } : s))
                );
                setActiveLiveStream(null);
                if (vod) {
                  setVideos((prev) =>
                    prev.some((v) => v.id === vod.id) ? prev : [vod, ...prev]
                  );
                }
              }}
              onToggleSubscribe={handleToggleSubscribe}
              onOpenChannel={handleOpenChannel}
              onRequireAuth={() => setAuthModalOpen(true)}
              onToast={showToast}
            />
          )}

          {activeView === 'subscriptions' && (
            <SubscriptionsView
              channels={channels}
              videos={[...videos, ...shorts].sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              )}
              currentUserId={user?.id ?? null}
              onWatchVideo={handleWatchVideo}
              onWatchShort={(s) => {
                const idx = shorts.findIndex((item) => item.id === s.id);
                setActiveShortIndex(idx >= 0 ? idx : 0);
                setShortsOpenMode('player');
                handleNavigate('shorts');
              }}
              onOpenChannel={handleOpenChannel}
              onToggleSubscribe={handleToggleSubscribe}
              onRequireAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeView === 'posts' && (
            <PostsView
              posts={posts}
              currentUserId={user?.id ?? null}
              onCreatePost={() => handleOpenCreate('post')}
              onPostUpdated={(updated) =>
                setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
              }
              onPostDeleted={(postId) =>
                setPosts((prev) => prev.filter((p) => p.id !== postId))
              }
              onWatchVideo={handleWatchVideo}
              onOpenChannel={handleOpenChannel}
              onRequireAuth={() => setAuthModalOpen(true)}
              onToast={showToast}
            />
          )}

          {activeView === 'search' && (
            <SearchResultsView
              results={searchResults}
              loading={searchLoading}
              currentUserId={user?.id ?? null}
              onWatchVideo={handleWatchVideo}
              onWatchShort={(s) => {
                const idx = shorts.findIndex((item) => item.id === s.id);
                setActiveShortIndex(idx >= 0 ? idx : 0);
                setShortsOpenMode('player');
                handleNavigate('shorts');
              }}
              onWatchStream={(st) => {
                setActiveLiveStream(st);
                handleNavigate('live');
              }}
              onOpenChannel={handleOpenChannel}
              onToggleSubscribe={handleToggleSubscribe}
              onOpenPosts={() => handleNavigate('posts')}
            />
          )}

          {activeView === 'channel' && activeChannelId && (
            <ChannelProfileView
              channelId={activeChannelId}
              currentUserId={user?.id ?? null}
              deviceMode={activeSettings.interfaceMode}
              hideBackButton={isMobileOrTablet}
              refreshKey={channelRefreshKey}
              onBack={handleStepBack}
              onWatchVideo={handleWatchVideo}
              onWatchShort={(s) => {
                const idx = shorts.findIndex((item) => item.id === s.id);
                setActiveShortIndex(idx >= 0 ? idx : 0);
                setShortsOpenMode('player');
                handleNavigate('shorts');
              }}
              onWatchStream={(st) => {
                setActiveLiveStream(st);
                handleNavigate('live');
              }}
              onToggleSubscribe={handleToggleSubscribe}
              onOpenSettings={() => handleNavigate('settings')}
              onOpenCreate={(tab) => handleOpenCreate(tab || 'video')}
              onOpenPaymentModal={() => setPaymentModalOpen(true)}
              onUserUpdated={(updated) => {
                setUser(updated);
                loadAllData();
              }}
              onVideoMutated={() => {
                setChannelRefreshKey((k) => k + 1);
                loadAllData();
              }}
              onToast={showToast}
            />
          )}

          {activeView === 'account' &&
            (user ? (
              <ChannelProfileView
                channelId={user.id}
                currentUserId={user.id}
                currentUserEmail={user.email}
                deviceMode={activeSettings.interfaceMode}
                hideBackButton
                showAccountActions
                refreshKey={channelRefreshKey}
                onBack={handleStepBack}
                onWatchVideo={handleWatchVideo}
                onWatchShort={(s) => {
                  const idx = shorts.findIndex((item) => item.id === s.id);
                  setActiveShortIndex(idx >= 0 ? idx : 0);
                  setShortsOpenMode('player');
                  handleNavigate('shorts');
                }}
                onWatchStream={(st) => {
                  setActiveLiveStream(st);
                  handleNavigate('live');
                }}
                onToggleSubscribe={handleToggleSubscribe}
                onOpenSettings={() => handleNavigate('settings')}
                onOpenCreate={(tab) => handleOpenCreate(tab || 'video')}
                onOpenSwitchAccount={() => setSwitchAccountOpen(true)}
                onOpenPaymentModal={() => setPaymentModalOpen(true)}
                onOpenStudio={() => handleSwitchPanel('studio')}
                onLogout={handleLogout}
                onUserUpdated={(updated) => {
                  setUser(updated);
                  loadAllData();
                }}
                onVideoMutated={() => {
                  setChannelRefreshKey((k) => k + 1);
                  loadAllData();
                }}
                onToast={showToast}
              />
            ) : (
              <AccountView
                user={null}
                activeSettings={activeSettings}
                myVideos={[]}
                onOpenAuth={() => setAuthModalOpen(true)}
                onLogout={handleLogout}
                onOpenCreate={(tab) => handleOpenCreate(tab || 'video')}
                onOpenSettings={() => handleNavigate('settings')}
                onOpenStudio={() => handleSwitchPanel('studio')}
                onOpenPanel={handleOpenPanel}
                onOpenChannel={handleOpenChannel}
                onWatchVideo={handleWatchVideo}
                onWatchShort={(s) => {
                  const idx = shorts.findIndex((item) => item.id === s.id);
                  setActiveShortIndex(idx >= 0 ? idx : 0);
                  setShortsOpenMode('player');
                  handleNavigate('shorts');
                }}
                onUserUpdated={(updated) => {
                  setUser(updated);
                  loadAllData();
                }}
                onToast={showToast}
              />
            ))}

          {activeView === 'settings' && (
            <AccountSettingsView
              user={user}
              activeSettings={activeSettings}
              onUpdateSettings={handleUpdateSettings}
              onOpenAuth={() => setAuthModalOpen(true)}
              onOpenSwitchAccount={() => setSwitchAccountOpen(true)}
              onLogout={handleLogout}
              onOpenPanel={handleOpenPanel}
              onOpenPaymentModal={() => setPaymentModalOpen(true)}
              onUserUpdated={(updated) => {
                setUser(updated);
                loadAllData();
              }}
              onWatchVideo={handleWatchVideo}
              onWatchShort={(s) => {
                const idx = shorts.findIndex((item) => item.id === s.id);
                setActiveShortIndex(idx >= 0 ? idx : 0);
                setShortsOpenMode('player');
                handleNavigate('shorts');
              }}
              onToast={showToast}
            />
          )}
        </div>
      </main>

      {activeView === 'shorts' && (
        <ShortsPlayerView
          shorts={shorts}
          initialIndex={activeShortIndex}
          initialMode={shortsOpenMode}
          defaultMuted={activeSettings.shortsMuted}
          isMobileLayout={isForcedMobile}
          hideBackButton={isMobileOrTablet}
          quality={activeSettings.defaultQuality}
          hasSubscription={hasSubscription}
          currentUserId={user?.id ?? null}
          onClose={handleStepBack}
          onUpdateSettings={handleUpdateSettings}
          onRequireSubscription={() => setPaymentModalOpen(true)}
          onToggleLike={handleToggleLike}
          onToggleSave={handleToggleSave}
          onRemixShort={handleRemixShort}
          onUseSongTemplate={handleUseSongTemplate}
          onToggleSubscribe={handleToggleSubscribe}
          onOpenChannel={handleOpenChannel}
          onRequireAuth={() => setAuthModalOpen(true)}
          onRecordView={handleRecordShortView}
          onToast={showToast}
        />
      )}
        </>
      )}

      <VideoWatchModal
        video={watchingVideo}
        upNext={videos.filter((v) => v.id !== watchingVideo?.id).slice(0, 8)}
        currentUser={user}
        activeSettings={activeSettings}
        hideBackButton={isMobileOrTablet}
        hasSidebarOffset={activePanel === 'zetflix' && !isForcedMobile}
        onUpdateSettings={handleUpdateSettings}
        onRequireSubscription={() => setPaymentModalOpen(true)}
        onClose={() => setWatchingVideo(null)}
        onSelectVideo={handleWatchVideo}
        onToggleLike={handleToggleLike}
        onToggleDislike={handleToggleDislike}
        onToggleSave={handleToggleSave}
        onToggleSubscribe={handleToggleSubscribe}
        onOpenChannel={handleOpenChannel}
        onRequireAuth={() => setAuthModalOpen(true)}
        onToast={showToast}
      />

      <CreateStudioModal
        open={createOpen}
        initialTab={createInitialTab}
        prefillDraft={createDraft}
        currentUser={user}
        deviceMode={activeSettings.interfaceMode}
        defaultLocation={activeSettings.location}
        myVideos={myVideos.filter((v) => v.visibility === 'published')}
        onClose={() => {
          setCreateOpen(false);
          setCreateDraft(null);
        }}
        onVideoPublished={(video) => {
          setMyUploads((prev) => (prev.some((v) => v.id === video.id) ? prev : [video, ...prev]));
          if (video.visibility === 'published') {
            if (video.isShort) {
              setShorts((prev) => (prev.some((s) => s.id === video.id) ? prev : [video, ...prev]));
            } else {
              setVideos((prev) => (prev.some((v) => v.id === video.id) ? prev : [video, ...prev]));
            }
          }
          void syncVideoToFirestore(video).catch(() => {});
          setChannelRefreshKey((k) => k + 1);
          loadAllData();
        }}
        onPostCreated={(post) => {
          setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
          setChannelRefreshKey((k) => k + 1);
        }}
        onStreamStarted={(stream) => {
          setStreams((prev) => [stream, ...prev.filter((s) => s.id !== stream.id)]);
          setActivePanel('zetflix');
          setActiveLiveStream(stream);
          handleNavigate('live');
        }}
        onToast={showToast}
      />

      <AuthModal
        open={authModalOpen && !user}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={async (authenticatedUser) => {
          setUser(authenticatedUser);
          await loadAllData();
        }}
        onToast={showToast}
      />

      <SwitchAccountModal
        open={switchAccountOpen && Boolean(user)}
        user={user}
        onClose={() => setSwitchAccountOpen(false)}
        onSwitched={async (switchedUser) => {
          if (activeView === 'channel') {
            setActiveChannelId(switchedUser.id);
          }
          setUser(switchedUser);
          setChannelRefreshKey((k) => k + 1);
          await loadAllData();
        }}
        onLogout={handleLogout}
        onToast={showToast}
      />

      <AccountPanelsModal
        panel={accountPanel}
        user={user}
        activeSettings={activeSettings}
        onClose={() => setAccountPanel(null)}
        onUpdateSettings={handleUpdateSettings}
        onUserUpdated={(updatedUser) => {
          setUser(updatedUser);
          setChannelRefreshKey((k) => k + 1);
          loadAllData();
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
        onToast={showToast}
      />

      <PaymentModal
        open={paymentModalOpen}
        currentUser={user}
        onClose={() => setPaymentModalOpen(false)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onPaymentSubmitted={() => {
          loadAllData();
        }}
        onToast={showToast}
      />

      <OfflineIndicator />

      {toastMessage && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[75] px-4 py-2.5 rounded-full bg-white text-black text-xs font-semibold shadow-2xl whitespace-nowrap`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
