import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Film,
  Globe2,
  Home,
  Image as ImageIcon,
  Landmark,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Video,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  AdminPayoutOverview,
  LiveStreamItem,
  MembershipRequest,
  PaymentConfig,
  PayoutBatchItem,
  VideoItem,
} from './types';
import { ZETFLIX_LOGO_URL, type AppPanelId } from './lib/branding';
import { GooglePayPayoutModal } from './components/GooglePayPayoutModal';
import { MediaImage } from './components/MediaImage';
import { VerifiedBadge } from './components/VerifiedBadge';

type AdminTab = 'overview' | 'growth' | 'inspect' | 'preview' | 'manage';
type ManageSubTab = 'payouts' | 'notifications' | 'approvals' | 'payment';

interface AdminAppProps {
  embedded?: boolean;
  onSwitchPanel?: (panel: AppPanelId) => void;
  onDataMutated?: () => void;
}

interface AdminCreator {
  id: string;
  name: string;
  handle: string;
  email: string;
  avatarUrl: string;
  bio: string;
  createdAt: string;
  subscriberCount: number;
  isVerified: boolean;
  membershipPlan: 'none' | 'individual' | 'family' | 'student';
  videoCount: number;
  shortCount: number;
  totalViews: number;
}

interface AdminSentNotification {
  id: string;
  userId: string;
  kind: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

interface AdminOverviewResponse {
  creators: AdminCreator[];
  videos: VideoItem[];
  streams: LiveStreamItem[];
  paymentConfig: PaymentConfig;
  requests: MembershipRequest[];
  recentNotifications: AdminSentNotification[];
  payoutSummary?: AdminPayoutOverview;
}

const MILESTONES = [
  { label: 'All (0+)', shortLabel: 'All', threshold: 0 },
  { label: '1K+', shortLabel: '1K', threshold: 1_000 },
  { label: '10K+', shortLabel: '10K', threshold: 10_000 },
  { label: '100K+', shortLabel: '100K', threshold: 100_000 },
  { label: '1M+', shortLabel: '1M', threshold: 1_000_000 },
  { label: '10M+', shortLabel: '10M', threshold: 10_000_000 },
  { label: '100M+', shortLabel: '100M', threshold: 100_000_000 },
] as const;

const NOTIFICATION_TEMPLATES = [
  {
    label: 'ZetFlix Promotion',
    title: 'ZetFlix Creator Spotlight',
    message: 'Great job creating on ZetFlix! Keep publishing Shorts and Videos to grow your channel.',
  },
  {
    label: 'Milestone Unlocked',
    title: 'Subscriber Milestone Reached!',
    message: 'Congratulations on crossing a new ZetFlix subscriber milestone! Thank you for building with us.',
  },
  {
    label: 'Account Update',
    title: 'Important ZetFlix Account Notice',
    message: 'Please check your channel profile and membership settings for the latest ZetFlix updates.',
  },
];

async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'ZetFlix');
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function formatHandle(raw: string): string {
  const clean = (raw || '').replace(/@+/g, '').trim();
  return `@${clean || 'creator'}`;
}

export default function AdminApp({
  embedded = false,
  onSwitchPanel,
  onDataMutated,
}: AdminAppProps = {}) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [manageTab, setManageTab] = useState<ManageSubTab>('approvals');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Growth & Channel Inspect state
  const [milestoneThreshold, setMilestoneThreshold] = useState<number>(0);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>([]);
  const [inspectedCreatorId, setInspectedCreatorId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Video Preview modal state
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);

  // Bell Notification Composer state
  const [targetMode, setTargetMode] = useState<'single' | 'selected' | 'milestone' | 'all'>('single');
  const [notifSingleCreatorId, setNotifSingleCreatorId] = useState<string>('');
  const [notifMilestoneThreshold, setNotifMilestoneThreshold] = useState<number>(1_000);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Membership Approvals state
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Payment & QR Config state
  const [recipientName, setRecipientName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Content Moderation state
  const [contentFilter, setContentFilter] = useState<'all' | 'videos' | 'shorts' | 'copyrighted'>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);
  const [busyVideoId, setBusyVideoId] = useState<string | null>(null);

  // Google Pay Payout Modal state
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [processingPayouts, setProcessingPayouts] = useState(false);

  // Standalone PWA Install state
  const [installPromptEvent, setInstallPromptEvent] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [isStandaloneAdmin, setIsStandaloneAdmin] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandaloneAdmin(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    const onInstalled = () => {
      setIsStandaloneAdmin(true);
      setInstallPromptEvent(null);
      setInstallGuideOpen(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallAdminApp = async () => {
    if (installPromptEvent) {
      await installPromptEvent.prompt();
      const { outcome } = await installPromptEvent.userChoice;
      if (outcome === 'accepted') {
        setIsStandaloneAdmin(true);
        setInstallPromptEvent(null);
      }
      return;
    }
    setInstallGuideOpen(true);
  };

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await adminFetch<AdminOverviewResponse>('/api/admin/overview');
      setOverview(data);
      setRecipientName(data.paymentConfig.recipientName || '');
      setUpiId(data.paymentConfig.upiId || '');
      setPhoneNumber(data.paymentConfig.phoneNumber || '');
      setQrCodeUrl(data.paymentConfig.qrCodeUrl || '');
      setNotifSingleCreatorId((prev) =>
        prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || ''
      );
      setInspectedCreatorId((prev) =>
        prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || ''
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  const creators = overview?.creators ?? [];
  const requests = overview?.requests ?? [];
  const videos = overview?.videos ?? [];
  const streams = overview?.streams ?? [];
  const recentNotifications = overview?.recentNotifications ?? [];

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );

  const totalPlatformViews = useMemo(
    () => videos.reduce((sum, v) => sum + v.views, 0),
    [videos]
  );

  const totalPlatformSubs = useMemo(
    () => creators.reduce((sum, c) => sum + c.subscriberCount, 0),
    [creators]
  );

  const milestoneCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const m of MILESTONES) {
      map[m.threshold] = creators.filter((c) => c.subscriberCount >= m.threshold).length;
    }
    return map;
  }, [creators]);

  const sortedCreatorsByGrowth = useMemo(() => {
    return [...creators]
      .filter((c) => c.subscriberCount >= milestoneThreshold)
      .sort((a, b) => b.subscriberCount - a.subscriberCount || b.totalViews - a.totalViews);
  }, [creators, milestoneThreshold]);

  const maxCreatorViews = useMemo(
    () => Math.max(1, ...creators.map((c) => c.totalViews)),
    [creators]
  );

  const filteredCreators = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase().replace(/^@/, '');
    return creators.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [creators, creatorSearch]);

  const inspectedCreator = useMemo(
    () => creators.find((c) => c.id === inspectedCreatorId) || creators[0] || null,
    [creators, inspectedCreatorId]
  );

  const inspectedCreatorVideos = useMemo(
    () => (inspectedCreator ? videos.filter((v) => v.channelId === inspectedCreator.id) : []),
    [videos, inspectedCreator]
  );

  const inspectedCreatorStreams = useMemo(
    () => (inspectedCreator ? streams.filter((s) => s.channelId === inspectedCreator.id) : []),
    [streams, inspectedCreator]
  );

  const filteredRequests = useMemo(() => {
    if (approvalFilter === 'all') return requests;
    return requests.filter((r) => r.status === approvalFilter);
  }, [requests, approvalFilter]);

  const filteredVideos = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    return videos.filter((v) => {
      if (contentFilter === 'videos' && v.isShort) return false;
      if (contentFilter === 'shorts' && !v.isShort) return false;
      if (contentFilter === 'copyrighted' && v.copyrightStatus !== 'copyrighted') return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q)
      );
    });
  }, [videos, contentFilter, contentSearch]);

  const creatorLookup = useMemo(() => {
    const map = new Map<string, AdminCreator>();
    for (const c of creators) map.set(c.id, c);
    return map;
  }, [creators]);

  const toggleCreatorSelected = (id: string) => {
    setSelectedCreatorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openNotifyForCreator = (creator: AdminCreator) => {
    setTargetMode('single');
    setNotifSingleCreatorId(creator.id);
    setActiveTab('manage');
    setManageTab('notifications');
  };

  const openNotifyForSelected = () => {
    if (selectedCreatorIds.length === 0) return;
    setTargetMode('selected');
    setActiveTab('manage');
    setManageTab('notifications');
  };

  const openNotifyForMilestone = (threshold: number) => {
    if (threshold === 0) {
      setTargetMode('all');
    } else {
      setTargetMode('milestone');
      setNotifMilestoneThreshold(threshold);
    }
    setActiveTab('manage');
    setManageTab('notifications');
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      showToast('error', 'Could not copy ID to clipboard.');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = notifTitle.trim();
    const message = notifMessage.trim();
    if (!title || !message) {
      showToast('error', 'Please enter both a notification title and message.');
      return;
    }

    let userIds: string[] | undefined;
    if (targetMode === 'single') {
      if (!notifSingleCreatorId) {
        showToast('error', 'Please select a creator to notify.');
        return;
      }
      userIds = [notifSingleCreatorId];
    } else if (targetMode === 'selected') {
      if (selectedCreatorIds.length === 0) {
        showToast('error', 'Please select at least one creator.');
        return;
      }
      userIds = selectedCreatorIds;
    }

    setSendingNotif(true);
    try {
      const resp = await adminFetch<{ ok: boolean; sentCount: number }>('/api/admin/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          targetMode,
          userIds,
          milestoneThreshold: targetMode === 'milestone' ? notifMilestoneThreshold : undefined,
          title,
          message,
        }),
      });
      setNotifTitle('');
      setNotifMessage('');
      showToast(
        'success',
        `Bell notification delivered to ${resp.sentCount} creator${resp.sentCount === 1 ? '' : 's'}.`
      );
      await loadOverview(false);
      onDataMutated?.();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to send notification.');
    } finally {
      setSendingNotif(false);
    }
  };

  const handleReviewRequest = async (id: string, action: 'approve' | 'reject') => {
    setReviewingId(id);
    try {
      await adminFetch(`/api/admin/membership-requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          adminNotes: reviewNotes[id]?.trim() || undefined,
        }),
      });
      showToast(
        'success',
        action === 'approve'
          ? 'Payment verified! Blue Tick & Membership activated.'
          : 'Membership request rejected and user notified.'
      );
      await loadOverview(false);
      onDataMutated?.();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Review failed.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleUploadQrImage = async (file: File) => {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await adminFetch<{ url: string }>('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setQrCodeUrl(uploaded.url);
      showToast('success', 'QR code image uploaded. Click Save Payment Settings to publish.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'QR image upload failed.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await adminFetch('/api/admin/payment-config', {
        method: 'POST',
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          upiId: upiId.trim(),
          phoneNumber: phoneNumber.trim(),
          qrCodeUrl: qrCodeUrl.trim(),
        }),
      });
      showToast('success', 'Payment & QR settings saved and broadcast to ZetFlix users.');
      await loadOverview(false);
      onDataMutated?.();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save payment config.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleCopyright = async (video: VideoItem) => {
    setBusyVideoId(video.id);
    const nextStatus = video.copyrightStatus === 'copyrighted' ? 'passed' : 'copyrighted';
    try {
      await adminFetch(`/api/admin/videos/${video.id}/copyright`, {
        method: 'POST',
        body: JSON.stringify({ copyrightStatus: nextStatus }),
      });
      setPreviewVideo((prev) =>
        prev && prev.id === video.id ? { ...prev, copyrightStatus: nextStatus } : prev
      );
      showToast(
        'success',
        nextStatus === 'copyrighted'
          ? `Flagged "${video.title}" for copyright and notified creator.`
          : `Cleared copyright on "${video.title}" and enabled monetization.`
      );
      await loadOverview(false);
      onDataMutated?.();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not update copyright status.');
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleDeleteVideo = async (video: VideoItem) => {
    setBusyVideoId(video.id);
    try {
      await adminFetch(`/api/admin/videos/${video.id}`, {
        method: 'DELETE',
      });
      setConfirmDeleteVideoId(null);
      setPreviewVideo((prev) => (prev && prev.id === video.id ? null : prev));
      showToast('success', `Deleted "${video.title}" permanently.`);
      await loadOverview(false);
      onDataMutated?.();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete video.');
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleConfirmProcessPayouts = async (googlePayAuthRef: string, creatorIds: string[]) => {
    setProcessingPayouts(true);
    try {
      const resp = await adminFetch<{ ok: boolean; batch: PayoutBatchItem }>(
        '/api/admin/payouts/process',
        {
          method: 'POST',
          body: JSON.stringify({ googlePayAuthRef, creatorIds }),
        }
      );
      setPayoutModalOpen(false);
      showToast(
        'success',
        `Authorized ₹${resp.batch.totalAmountInr.toFixed(2)} via Google Pay and distributed payouts to ${resp.batch.creatorCount} creator(s).`
      );
      await loadOverview(false);
      onDataMutated?.();
    } finally {
      setProcessingPayouts(false);
    }
  };

  const recipientPreviewCount = useMemo(() => {
    if (targetMode === 'all') return creators.length;
    if (targetMode === 'milestone') {
      return creators.filter((c) => c.subscriberCount >= notifMilestoneThreshold).length;
    }
    if (targetMode === 'selected') return selectedCreatorIds.length;
    return notifSingleCreatorId ? 1 : 0;
  }, [targetMode, creators, notifMilestoneThreshold, selectedCreatorIds, notifSingleCreatorId]);

  const activeMilestoneMeta =
    MILESTONES.find((m) => m.threshold === milestoneThreshold) || MILESTONES[0];

  const adminNavItems: Array<{
    id: AdminTab;
    label: string;
    mobileLabel: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Home Overview', mobileLabel: 'Home', icon: Home },
    { id: 'growth', label: 'Growth & Milestones', mobileLabel: 'Growth', icon: TrendingUp },
    { id: 'inspect', label: 'Channel Inspect', mobileLabel: 'Inspect', icon: UserCheck },
    { id: 'preview', label: 'Video Preview & Live', mobileLabel: 'Preview', icon: Play },
    {
      id: 'manage',
      label: 'Management',
      mobileLabel: 'Manage',
      icon: Sliders,
      badge: pendingCount,
    },
  ];

  return (
    <div className={`${embedded ? 'min-h-[calc(100vh-44px)]' : 'min-h-screen'} bg-[#0b0b0f] text-white pb-24 md:pb-10`}>
      {/* Top Admin Header */}
      <header
        className={`${
          embedded ? 'relative' : 'sticky top-0 z-40'
        } border-b border-white/10 bg-[#0f0f15]/95 backdrop-blur-xl`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={ZETFLIX_LOGO_URL}
              alt="ZetFlix Admin logo"
              className="h-10 w-10 rounded-xl object-cover shrink-0 shadow-lg shadow-red-600/20"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                  ZetFlix Admin
                </h1>
                <span className="rounded-md bg-red-600/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-400 border border-red-500/25">
                  Control Center
                </span>
              </div>
              <p className="text-xs text-neutral-400 truncate">
                Home overview, creator growth, channel inspect, video preview & management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isStandaloneAdmin && (
              <button
                type="button"
                onClick={() => void handleInstallAdminApp()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-600/30 transition whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install Admin App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing}
              className="min-h-[38px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {onSwitchPanel ? (
              <button
                type="button"
                onClick={() => onSwitchPanel('zetflix')}
                className="min-h-[38px] hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>ZetFlix App</span>
              </button>
            ) : (
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="min-h-[38px] hidden sm:inline-flex items-center gap-2 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open ZetFlix App</span>
              </a>
            )}
          </div>
        </div>

        {/* Desktop & Tablet Navigation Tabs */}
        <nav className="hidden md:flex mx-auto max-w-7xl px-4 sm:px-6 pb-2.5 gap-2 overflow-x-auto no-scrollbar">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                    : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-black tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-6">
        {/* Toast Banner */}
        {toast && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl ${
              toast.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                : 'border-red-500/30 bg-red-500/15 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 hover:bg-white/10 transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loading && !overview ? (
          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-12 text-center text-neutral-400">
            Loading ZetFlix Admin Console...
          </div>
        ) : null}

        {/* SECTION 1: HOME OVERVIEW */}
        {overview && activeTab === 'overview' && (
          <div className="space-y-6">
            {/* 4-Card KPI Strip */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
                  <span>Real Creators</span>
                  <Users className="h-4 w-4 text-sky-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {creators.length.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {totalPlatformSubs.toLocaleString()} total subscriptions
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
                  <span>Total Views</span>
                  <Eye className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {totalPlatformViews.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {videos.length} videos & Shorts
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
                  <span>Pending Blue Tick</span>
                  <CreditCard className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {pendingCount}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {requests.filter((r) => r.status === 'approved').length} approved total
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
                  <span>Live Streams</span>
                  <Radio className="h-4 w-4 text-red-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {streams.filter((s) => s.isLive).length}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {streams.length} total broadcast sessions
                </p>
              </div>
            </section>

            {/* Quick Section Shortcuts */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('growth')}
                className="min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer"
              >
                <TrendingUp className="h-5 w-5 text-emerald-400" />
                <div className="text-sm font-bold text-white">Platform Growth</div>
                <div className="text-xs text-neutral-400">Milestones & creator tiers</div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inspect')}
                className="min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer"
              >
                <UserCheck className="h-5 w-5 text-sky-400" />
                <div className="text-sm font-bold text-white">Channel Inspect</div>
                <div className="text-xs text-neutral-400">Audit channels & stats</div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className="min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer"
              >
                <Play className="h-5 w-5 text-red-400" />
                <div className="text-sm font-bold text-white">Video Preview</div>
                <div className="text-xs text-neutral-400">Watch, copyright & delete</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('manage');
                  setManageTab('payouts');
                }}
                className="min-h-[82px] rounded-2xl border border-emerald-500/30 bg-[#15151d] hover:bg-emerald-500/10 p-4 text-left space-y-1.5 transition cursor-pointer"
              >
                <Wallet className="h-5 w-5 text-emerald-400" />
                <div className="text-sm font-bold text-white">Creator Payouts</div>
                <div className="text-xs text-emerald-300 font-semibold tabular-nums">
                  ₹{(overview.payoutSummary?.totalPayableInr ?? 0).toFixed(2)} unpaid
                </div>
              </button>
            </section>

            {/* Location-Based Creator Earnings & Process Payouts Strip */}
            {overview.payoutSummary && (
              <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#171724] to-[#12121a] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                      <Globe2 className="h-4 w-4 text-emerald-400" />
                      <span>Creator Earnings Calculator (Views × User Location)</span>
                    </h2>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Total calculated payout ready: ₹{overview.payoutSummary.totalPayableInr.toFixed(2)} · Distributed: ₹{overview.payoutSummary.totalDistributedInr.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('manage');
                        setManageTab('payouts');
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      View Breakdown
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayoutModalOpen(true)}
                      disabled={overview.payoutSummary.totalPayableInr <= 0}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                    >
                      <Wallet className="h-4 w-4" />
                      <span>
                        Process Payouts (₹{overview.payoutSummary.totalPayableInr.toFixed(2)})
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Recent Activity Grid */}
            <div className="grid gap-5 lg:grid-cols-12">
              <section className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-white">Recent Uploads Queue</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
                  >
                    Open Video Preview
                  </button>
                </div>
                {videos.length === 0 ? (
                  <p className="text-xs text-neutral-400">No videos or Shorts published yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {videos.slice(0, 5).map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MediaImage
                            src={v.thumbnailUrl}
                            alt={v.title}
                            fallbackType="video"
                            className="h-12 w-20 rounded-lg object-cover bg-black shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{v.title}</p>
                            <p className="text-[11px] text-neutral-400 tabular-nums">
                              {v.channelName} · {v.isShort ? 'Short' : 'Video'} ·{' '}
                              {v.views.toLocaleString()} views
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(v)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-white">Blue Tick Queue</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('manage');
                      setManageTab('approvals');
                    }}
                    className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
                  >
                    Manage all
                  </button>
                </div>
                {requests.length === 0 ? (
                  <p className="text-xs text-neutral-400">
                    No membership verification submissions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {requests.slice(0, 5).map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MediaImage
                            src={reqItem.userAvatar}
                            alt={reqItem.userName}
                            fallbackType="avatar"
                            className="h-9 w-9 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {reqItem.userName}
                            </p>
                            <p className="text-[11px] text-neutral-400 tabular-nums">
                              {reqItem.plan} · ₹{reqItem.amountInr}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${
                            reqItem.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : reqItem.status === 'rejected'
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {reqItem.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* SECTION 2: GROWTH & SUBSCRIBER MILESTONES */}
        {overview && activeTab === 'growth' && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-emerald-400" />
                    <span>Platform Growth & Subscriber Milestone Tiers</span>
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Track real subscriber tiers across channels (new accounts start at 0).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openNotifyForMilestone(milestoneThreshold)}
                  disabled={sortedCreatorsByGrowth.length === 0}
                  className="min-h-[38px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 transition disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Bell Alert to {activeMilestoneMeta.shortLabel} List</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {MILESTONES.map((m) => {
                  const active = milestoneThreshold === m.threshold;
                  const count = milestoneCounts[m.threshold] ?? 0;
                  return (
                    <button
                      key={m.threshold}
                      type="button"
                      onClick={() => setMilestoneThreshold(m.threshold)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-red-500 bg-red-600/20 text-white'
                          : 'border-white/10 bg-[#0f0f15] text-neutral-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="text-xs font-extrabold">{m.label}</span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'bg-red-600 text-white'
                            : count > 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/5 text-neutral-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-white">
                Creator Growth Leaderboard ({sortedCreatorsByGrowth.length})
              </h3>
              {sortedCreatorsByGrowth.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#0f0f15] p-10 text-center space-y-2">
                  <Award className="mx-auto h-9 w-9 text-neutral-500" />
                  <p className="text-sm font-bold text-white">
                    No creators in {activeMilestoneMeta.label} tier yet
                  </p>
                  <p className="text-xs text-neutral-400">
                    Creators appear here once their real subscriber count reaches{' '}
                    {milestoneThreshold.toLocaleString()}.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedCreatorsByGrowth.map((creator, idx) => {
                    const viewBarPct = Math.max(
                      4,
                      Math.round((creator.totalViews / maxCreatorViews) * 100)
                    );
                    return (
                      <div
                        key={creator.id}
                        className="rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 text-xs font-bold text-neutral-400 tabular-nums shrink-0">
                              #{idx + 1}
                            </span>
                            <MediaImage
                              src={creator.avatarUrl}
                              alt={creator.name}
                              fallbackType="avatar"
                              className="h-10 w-10 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-bold text-white truncate">
                                  {creator.name}
                                </span>
                                <VerifiedBadge verified={creator.isVerified} size="xs" />
                              </div>
                              <p className="text-xs text-neutral-400 truncate">
                                {formatHandle(creator.handle)} · Joined {formatDateTime(creator.createdAt)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 tabular-nums">
                            <div className="text-right">
                              <p className="text-xs font-extrabold text-white">
                                {creator.subscriberCount.toLocaleString()} subs
                              </p>
                              <p className="text-[11px] text-neutral-400">
                                {creator.totalViews.toLocaleString()} views · {creator.videoCount + creator.shortCount} uploads
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedCreatorId(creator.id);
                                setActiveTab('inspect');
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                            >
                              Inspect
                            </button>
                          </div>
                        </div>
                        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all"
                            style={{ width: `${viewBarPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 3: CHANNEL INSPECT */}
        {overview && activeTab === 'inspect' && (
          <section className="grid gap-5 lg:grid-cols-12">
            {/* Search & Creator Selector Column */}
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-white">Channels ({creators.length})</h2>
                {selectedCreatorIds.length > 0 && (
                  <button
                    type="button"
                    onClick={openNotifyForSelected}
                    className="min-h-[34px] inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>Notify ({selectedCreatorIds.length})</span>
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  placeholder="Search creator name, @handle, ID, email..."
                  className="w-full rounded-xl border border-white/10 bg-[#0f0f15] py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                />
              </div>

              {filteredCreators.length === 0 ? (
                <p className="text-xs text-neutral-400 py-6 text-center">
                  No creators match your search.
                </p>
              ) : (
                <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                  {filteredCreators.map((creator) => {
                    const isInspected = inspectedCreator?.id === creator.id;
                    const isSelected = selectedCreatorIds.includes(creator.id);
                    return (
                      <div
                        key={creator.id}
                        onClick={() => setInspectedCreatorId(creator.id)}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition cursor-pointer ${
                          isInspected
                            ? 'border-red-500 bg-red-600/15'
                            : 'border-white/10 bg-[#0f0f15] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleCreatorSelected(creator.id)}
                            aria-label={`Select ${creator.name}`}
                            className="h-4 w-4 rounded border-white/20 bg-black accent-red-600 shrink-0 cursor-pointer"
                          />
                          <MediaImage
                            src={creator.avatarUrl}
                            alt={creator.name}
                            fallbackType="avatar"
                            className="h-10 w-10 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white truncate">
                                {creator.name}
                              </span>
                              <VerifiedBadge verified={creator.isVerified} size="xs" />
                            </div>
                            <p className="text-[11px] text-neutral-400 truncate">
                              {formatHandle(creator.handle)} · {creator.subscriberCount.toLocaleString()} subs
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums shrink-0">
                          {creator.videoCount + creator.shortCount} uploads
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detailed Channel Inspect Card */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-5">
              {!inspectedCreator ? (
                <div className="py-16 text-center text-xs text-neutral-400">
                  Select a channel on the left to inspect its details, uploads, and live streams.
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <MediaImage
                        src={inspectedCreator.avatarUrl}
                        alt={inspectedCreator.name}
                        fallbackType="avatar"
                        className="h-16 w-16 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-white truncate">
                            {inspectedCreator.name}
                          </h3>
                          <VerifiedBadge verified={inspectedCreator.isVerified} size="sm" />
                          {inspectedCreator.membershipPlan !== 'none' && (
                            <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-sky-300 border border-sky-500/30">
                              {inspectedCreator.membershipPlan}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-300">
                          {formatHandle(inspectedCreator.handle)} · {inspectedCreator.email}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyId(inspectedCreator.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-neutral-300 hover:bg-white/10 cursor-pointer"
                          >
                            ID: {inspectedCreator.id}
                            {copiedId === inspectedCreator.id ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3 text-neutral-400" />
                            )}
                          </button>
                          <span className="text-[11px] text-neutral-500">
                            Joined {formatDateTime(inspectedCreator.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNotifyForCreator(inspectedCreator)}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 shrink-0 cursor-pointer"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      <span>Send Bell Alert</span>
                    </button>
                  </div>

                  {inspectedCreator.bio && (
                    <p className="text-xs text-neutral-300 rounded-xl bg-[#0f0f15] p-3 border border-white/10">
                      {inspectedCreator.bio}
                    </p>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="rounded-xl bg-[#0f0f15] border border-white/10 p-3">
                      <p className="text-base font-extrabold text-white tabular-nums">
                        {inspectedCreator.subscriberCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-neutral-400">Subscribers</p>
                    </div>
                    <div className="rounded-xl bg-[#0f0f15] border border-white/10 p-3">
                      <p className="text-base font-extrabold text-white tabular-nums">
                        {inspectedCreator.videoCount}
                      </p>
                      <p className="text-[11px] text-neutral-400">Videos</p>
                    </div>
                    <div className="rounded-xl bg-[#0f0f15] border border-white/10 p-3">
                      <p className="text-base font-extrabold text-white tabular-nums">
                        {inspectedCreator.shortCount}
                      </p>
                      <p className="text-[11px] text-neutral-400">Shorts</p>
                    </div>
                    <div className="rounded-xl bg-[#0f0f15] border border-white/10 p-3">
                      <p className="text-base font-extrabold text-white tabular-nums">
                        {inspectedCreator.totalViews.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-neutral-400">Total Views</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white">
                      Channel Uploads ({inspectedCreatorVideos.length})
                    </h4>
                    {inspectedCreatorVideos.length === 0 ? (
                      <p className="text-xs text-neutral-400">
                        This channel has not published any videos or Shorts yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                        {inspectedCreatorVideos.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <MediaImage
                                src={v.thumbnailUrl}
                                alt={v.title}
                                fallbackType="video"
                                className="h-12 w-20 rounded-lg object-cover bg-black shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">{v.title}</p>
                                <p className="text-[11px] text-neutral-400 tabular-nums">
                                  {v.isShort ? 'Short' : 'Video'} · {v.visibility} ·{' '}
                                  {v.views.toLocaleString()} views
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewVideo(v)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Preview</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {inspectedCreatorStreams.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-white">
                        Live Broadcasts ({inspectedCreatorStreams.length})
                      </h4>
                      <div className="space-y-2">
                        {inspectedCreatorStreams.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0f0f15] px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-white truncate">{st.title}</span>
                            <span className="text-neutral-400 tabular-nums shrink-0">
                              {st.isLive ? 'LIVE' : 'Ended'} · {st.viewerCount} viewers
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* SECTION 4: VIDEO PREVIEW, COPYRIGHT & LIVE */}
        {overview && activeTab === 'preview' && (
          <section className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${videos.length})` },
                      { id: 'videos', label: `Videos (${videos.filter((v) => !v.isShort).length})` },
                      { id: 'shorts', label: `Shorts (${videos.filter((v) => v.isShort).length})` },
                      {
                        id: 'copyrighted',
                        label: `Copyrighted (${videos.filter((v) => v.copyrightStatus === 'copyrighted').length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setContentFilter(tab.id)}
                      className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                        contentFilter === tab.id
                          ? 'bg-white text-black'
                          : 'bg-[#0f0f15] text-neutral-300 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={contentSearch}
                    onChange={(e) => setContentSearch(e.target.value)}
                    placeholder="Search title, channel, or video ID..."
                    className="w-full rounded-xl border border-white/10 bg-[#0f0f15] py-2 pl-9 pr-3 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {filteredVideos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
                  No uploaded videos or Shorts match this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredVideos.map((v) => {
                    const isCopyrighted = v.copyrightStatus === 'copyrighted';
                    return (
                      <div
                        key={v.id}
                        className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewVideo(v)}
                            className="relative h-16 w-28 shrink-0 rounded-lg overflow-hidden bg-black group cursor-pointer"
                            title="Play Video Preview"
                          >
                            <MediaImage
                              src={v.thumbnailUrl}
                              alt={v.title}
                              fallbackType="video"
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                              <Play className="h-5 w-5 text-white fill-current" />
                            </span>
                          </button>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">
                                {v.title}
                              </span>
                              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-300">
                                {v.isShort ? 'Short' : 'Video'}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isCopyrighted
                                    ? 'bg-red-500/20 text-red-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {isCopyrighted ? 'Copyright Claim' : 'Monetization Clean'}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-400 tabular-nums">
                              {v.channelName} ({formatHandle(v.channelHandle)}) · {v.views.toLocaleString()} views · {v.visibility}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewVideo(v)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white transition cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Preview</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyVideoId === v.id}
                            onClick={() => void handleToggleCopyright(v)}
                            className={`min-h-[38px] rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50 cursor-pointer ${
                              isCopyrighted
                                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30'
                                : 'bg-amber-600/20 text-amber-300 border border-amber-500/30 hover:bg-amber-600/30'
                            }`}
                          >
                            {isCopyrighted ? 'Clear Copyright' : 'Flag Copyright'}
                          </button>

                          {confirmDeleteVideoId === v.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyVideoId === v.id}
                                onClick={() => void handleDeleteVideo(v)}
                                className="min-h-[38px] rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 transition cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteVideoId(null)}
                                className="min-h-[38px] rounded-xl bg-white/10 px-2.5 py-2 text-xs font-semibold text-neutral-300 hover:bg-white/15 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteVideoId(v.id)}
                              className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-600/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-600/20 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Streams Monitor */}
            <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-3">
              <h3 className="text-base font-extrabold text-white">Live Streams Monitor</h3>
              {streams.length === 0 ? (
                <p className="text-xs text-neutral-400">No live stream broadcasts recorded yet.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {streams.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              st.isLive
                                ? 'bg-red-600 text-white'
                                : 'bg-white/10 text-neutral-400'
                            }`}
                          >
                            {st.isLive ? 'LIVE' : 'ENDED'}
                          </span>
                          <p className="text-sm font-bold text-white truncate">{st.title}</p>
                        </div>
                        <p className="mt-1 text-xs text-neutral-400 tabular-nums">
                          {st.channelName} · {st.category} · {st.viewerCount.toLocaleString()} viewers
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 5: MANAGEMENT (NOTIFICATIONS, BLUE TICK APPROVALS, UPI QR & PAYMENT) */}
        {overview && activeTab === 'manage' && (
          <section className="space-y-5">
            {/* Management Sub-Switcher */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setManageTab('approvals')}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  manageTab === 'approvals'
                    ? 'bg-white text-black'
                    : 'bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Blue Tick Approvals</span>
                {pendingCount > 0 && (
                  <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-black tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setManageTab('notifications')}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  manageTab === 'notifications'
                    ? 'bg-white text-black'
                    : 'bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                <Bell className="h-4 w-4" />
                <span>Bell Notifications</span>
              </button>

              <button
                type="button"
                onClick={() => setManageTab('payouts')}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  manageTab === 'payouts'
                    ? 'bg-emerald-500 text-black'
                    : 'bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                <Wallet className="h-4 w-4" />
                <span>Creator Payouts</span>
                {(overview.payoutSummary?.totalPayableInr ?? 0) > 0 && (
                  <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums">
                    ₹{(overview.payoutSummary?.totalPayableInr ?? 0).toFixed(0)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setManageTab('payment')}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  manageTab === 'payment'
                    ? 'bg-white text-black'
                    : 'bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                <QrCode className="h-4 w-4" />
                <span>UPI QR & Payment Setup</span>
              </button>
            </div>

            {/* SUB-TAB 0: CREATOR PAYOUTS (VIEWS x USER LOCATION + GOOGLE PAY AUTHORIZATION) */}
            {manageTab === 'payouts' && overview.payoutSummary && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-emerald-500/30 bg-[#15151d] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Globe2 className="h-4 w-4 text-emerald-400" />
                        <span>Location-Calculated Creator Earnings & Bank Payouts</span>
                      </h2>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        Calculates each creator&apos;s payable balance from copyright-clean view counts and viewer/user location. Click Process Payouts to authorize the total via Google Pay before distributing to creators&apos; bank accounts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPayoutModalOpen(true)}
                      disabled={overview.payoutSummary.totalPayableInr <= 0}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-lg shadow-emerald-600/20"
                    >
                      <Wallet className="h-4 w-4" />
                      <span>
                        Process Payouts (₹{overview.payoutSummary.totalPayableInr.toFixed(2)})
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-emerald-500/30 bg-[#0f0f15] p-3.5">
                      <span className="text-xs text-neutral-400">Net Payable to Creators</span>
                      <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-1">
                        ₹{overview.payoutSummary.totalPayableInr.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0f0f15] p-3.5">
                      <span className="text-xs text-neutral-400">Gross Location Earnings</span>
                      <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                        ₹{overview.payoutSummary.totalGrossInr.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0f0f15] p-3.5">
                      <span className="text-xs text-neutral-400">Already Distributed</span>
                      <p className="text-2xl font-extrabold text-sky-400 tabular-nums mt-1">
                        ₹{overview.payoutSummary.totalDistributedInr.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {overview.payoutSummary.locationRpmRates.map((rate) => (
                      <div
                        key={rate.region}
                        className="rounded-xl border border-white/10 bg-[#0f0f15] p-2.5 text-[11px]"
                      >
                        <div className="text-neutral-400 truncate">{rate.region}</div>
                        <div className="font-extrabold text-white tabular-nums mt-0.5">
                          ₹{rate.rpmInr} / 1K views
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-white">
                    Creators Earnings Breakdown ({overview.payoutSummary.creatorsEarnings.length})
                  </h3>
                  {overview.payoutSummary.creatorsEarnings.length === 0 ? (
                    <p className="text-xs text-neutral-400">No creators registered yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {overview.payoutSummary.creatorsEarnings.map((row) => (
                        <div
                          key={row.creatorId}
                          className="rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-white truncate">
                                {row.creatorName}
                              </span>
                              <span className="text-xs text-neutral-400">@{row.creatorHandle}</span>
                              <VerifiedBadge verified={row.isVerified} size="xs" />
                            </div>
                            <p className="text-xs text-neutral-400 tabular-nums">
                              {row.eligibleViews.toLocaleString()} clean views · Primary:{' '}
                              <strong className="text-neutral-200">{row.primaryLocation}</strong>
                              {row.locationBreakdown.length > 0
                                ? ` · ${row.locationBreakdown
                                    .map((l) => `${l.location}: ${l.views} (₹${l.earnedInr.toFixed(2)})`)
                                    .join(', ')}`
                                : ''}
                            </p>
                            <p className="text-[11px] text-neutral-300 flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                              {row.hasBankAccount ? (
                                <span className="font-mono">
                                  {row.bankName} · {row.bankAccountMasked} · {row.ifscCode}
                                </span>
                              ) : (
                                <span className="text-amber-300">
                                  Bank account not linked yet (creator sets in Studio → Earn)
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-base font-extrabold text-emerald-400">
                              ₹{row.netPayableInr.toFixed(2)} payable
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Gross ₹{row.grossEarnedInr.toFixed(2)} · Paid ₹{row.alreadyPaidInr.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {overview.payoutSummary.payoutBatches.length > 0 && (
                  <div className="rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-sky-400" />
                      <span>Google Pay Authorized Payout Batches</span>
                    </h3>
                    <div className="space-y-2.5">
                      {overview.payoutSummary.payoutBatches.map((batch) => (
                        <div
                          key={batch.id}
                          className="rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-white">
                              ₹{batch.totalAmountInr.toFixed(2)} · {batch.creatorCount} creator(s)
                            </span>
                            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                              GPay Auth · {batch.initiatedFrom}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 font-mono">
                            Ref: {batch.googlePayAuthRef} · {formatDateTime(batch.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB A: BELL NOTIFICATIONS */}
            {manageTab === 'notifications' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleSendNotification}
                  className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-5"
                >
                  <div>
                    <h2 className="text-base font-extrabold text-white">
                      Send Notification to Creator Bell Icon
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Delivered live to creators&apos; Bell Icon inside ZetFlix and stored in their notification inbox.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                      Target Recipients
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          { id: 'single', label: 'Single Creator' },
                          { id: 'selected', label: `Selected (${selectedCreatorIds.length})` },
                          { id: 'milestone', label: 'Milestone Group' },
                          { id: 'all', label: `All Creators (${creators.length})` },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setTargetMode(mode.id)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                            targetMode === mode.id
                              ? 'border-red-500 bg-red-600/20 text-white'
                              : 'border-white/10 bg-[#0f0f15] text-neutral-300 hover:bg-white/5'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {targetMode === 'single' && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Choose Creator
                      </label>
                      <select
                        value={notifSingleCreatorId}
                        onChange={(e) => setNotifSingleCreatorId(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                      >
                        {creators.length === 0 && <option value="">No creators available</option>}
                        {creators.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({formatHandle(c.handle)}) · {c.subscriberCount} subs
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {targetMode === 'selected' && (
                    <div className="rounded-xl border border-white/10 bg-[#0f0f15] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-neutral-300">
                          Multi-Selected Creators ({selectedCreatorIds.length})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCreatorIds(creators.map((c) => c.id))}
                            className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedCreatorIds([])}
                            className="text-xs font-semibold text-neutral-400 hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                        {creators.map((c) => (
                          <label
                            key={c.id}
                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/5 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 text-xs text-white truncate">
                              <input
                                type="checkbox"
                                checked={selectedCreatorIds.includes(c.id)}
                                onChange={() => toggleCreatorSelected(c.id)}
                                className="h-3.5 w-3.5 accent-red-600"
                              />
                              <span className="font-semibold truncate">{c.name}</span>
                              <span className="text-neutral-400">{formatHandle(c.handle)}</span>
                            </span>
                            <span className="text-[11px] text-neutral-400 shrink-0 tabular-nums">
                              {c.subscriberCount.toLocaleString()} subs
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {targetMode === 'milestone' && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Select Subscriber Milestone Tier
                      </label>
                      <select
                        value={notifMilestoneThreshold}
                        onChange={(e) => setNotifMilestoneThreshold(Number(e.target.value))}
                        className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                      >
                        {MILESTONES.filter((m) => m.threshold > 0).map((m) => (
                          <option key={m.threshold} value={m.threshold}>
                            {m.label} Subscribers ({milestoneCounts[m.threshold] ?? 0} matching creators)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-neutral-400">
                      Quick Fill Templates (optional)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {NOTIFICATION_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setNotifTitle(tpl.title);
                            setNotifMessage(tpl.message);
                          }}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-neutral-300 hover:bg-white/10 transition cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      Notification Title
                    </label>
                    <input
                      type="text"
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="Enter Bell notification title..."
                      maxLength={120}
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      Notification Message
                    </label>
                    <textarea
                      rows={4}
                      value={notifMessage}
                      onChange={(e) => setNotifMessage(e.target.value)}
                      placeholder="Write your custom message for the creator's Bell Icon..."
                      maxLength={1000}
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-neutral-400 tabular-nums">
                      Will notify <span className="font-bold text-white">{recipientPreviewCount}</span>{' '}
                      creator{recipientPreviewCount === 1 ? '' : 's'}
                    </p>
                    <button
                      type="submit"
                      disabled={sendingNotif || recipientPreviewCount === 0}
                      className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      <span>{sendingNotif ? 'Sending...' : 'Send to Bell Icon'}</span>
                    </button>
                  </div>
                </form>

                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4">
                  <h3 className="text-base font-extrabold text-white">
                    Recent Bell Alerts Sent
                  </h3>
                  {recentNotifications.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-400">
                      No admin bell notifications sent yet.
                    </div>
                  ) : (
                    <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                      {recentNotifications.map((item) => {
                        const targetCreator = creatorLookup.get(item.userId);
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-white/10 bg-[#0f0f15] p-3 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-extrabold text-white">{item.title}</p>
                              <span className="shrink-0 text-[10px] text-neutral-500">
                                {formatDateTime(item.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-300 leading-relaxed">{item.message}</p>
                            <div className="flex items-center justify-between pt-1 text-[11px] text-neutral-400">
                              <span>
                                To:{' '}
                                <strong className="text-neutral-200">
                                  {targetCreator
                                    ? `${targetCreator.name} (${formatHandle(targetCreator.handle)})`
                                    : item.userId}
                                </strong>
                              </span>
                              <span className={item.read ? 'text-emerald-400' : 'text-amber-400'}>
                                {item.read ? 'Read' : 'Unread'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB B: BLUE TICK APPROVALS */}
            {manageTab === 'approvals' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setApprovalFilter(status)}
                      className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition cursor-pointer ${
                        approvalFilter === status
                          ? 'bg-red-600 text-white'
                          : 'bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {status} (
                      {status === 'all'
                        ? requests.length
                        : requests.filter((r) => r.status === status).length}
                      )
                    </button>
                  ))}
                </div>

                {filteredRequests.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#15151d] p-10 text-center space-y-2">
                    <ShieldCheck className="mx-auto h-10 w-10 text-neutral-500" />
                    <p className="text-sm font-bold text-white">
                      No {approvalFilter === 'all' ? '' : approvalFilter} membership payment submissions
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredRequests.map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="rounded-2xl border border-white/10 bg-[#15151d] p-4 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <MediaImage
                              src={reqItem.userAvatar}
                              alt={reqItem.userName}
                              fallbackType="avatar"
                              className="h-11 w-11 shrink-0 rounded-full object-cover"
                            />
                            <div className="min-w-0">
                              <p className="font-extrabold text-sm text-white truncate">
                                {reqItem.userName}
                              </p>
                              <p className="text-xs text-neutral-400 truncate">
                                {formatHandle(reqItem.userHandle)} · {reqItem.userEmail}
                              </p>
                              <p className="text-[11px] text-neutral-500">
                                {formatDateTime(reqItem.createdAt)}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
                              reqItem.status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : reqItem.status === 'rejected'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {reqItem.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0f0f15] p-3 text-xs">
                          <div>
                            <span className="text-neutral-500 block">Plan</span>
                            <strong className="text-white capitalize">{reqItem.plan}</strong>
                          </div>
                          <div>
                            <span className="text-neutral-500 block">Amount</span>
                            <strong className="text-emerald-400 tabular-nums">₹{reqItem.amountInr}</strong>
                          </div>
                          <div>
                            <span className="text-neutral-500 block">Billing</span>
                            <strong className="text-white">
                              {reqItem.billingMode === 'autopay' ? 'Auto-Pay' : `${reqItem.durationDays}d`}
                            </strong>
                          </div>
                        </div>

                        {reqItem.screenshotUrl ? (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(reqItem.screenshotUrl || null)}
                            className="group relative block w-full overflow-hidden rounded-xl border border-white/10 bg-black cursor-pointer"
                          >
                            <img
                              src={reqItem.screenshotUrl}
                              alt="Payment Screenshot"
                              className="h-52 w-full object-contain bg-black"
                            />
                            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-black/80 px-2.5 py-1 text-xs font-bold text-white border border-white/15">
                              <ZoomIn className="h-3.5 w-3.5" />
                              Inspect Full Screenshot
                            </span>
                          </button>
                        ) : (
                          <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-neutral-500">
                            No payment screenshot attached
                          </div>
                        )}

                        {reqItem.status === 'pending' ? (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              value={reviewNotes[reqItem.id] || ''}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({
                                  ...prev,
                                  [reqItem.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional verification note / rejection reason..."
                              className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                            />
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                disabled={reviewingId === reqItem.id}
                                onClick={() => void handleReviewRequest(reqItem.id, 'approve')}
                                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Approve & Blue Tick</span>
                              </button>
                              <button
                                type="button"
                                disabled={reviewingId === reqItem.id}
                                onClick={() => void handleReviewRequest(reqItem.id, 'reject')}
                                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-2.5 text-xs font-bold text-red-300 hover:bg-red-600/25 transition disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="h-4 w-4" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        ) : reqItem.adminNotes ? (
                          <p className="rounded-xl bg-[#0f0f15] px-3 py-2 text-xs text-neutral-300">
                            Admin Note: {reqItem.adminNotes}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB C: UPI QR & PAYMENT SETUP */}
            {manageTab === 'payment' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleSavePaymentConfig}
                  className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4"
                >
                  <div>
                    <h2 className="text-base font-extrabold text-white">
                      Merchant QR & Payout Details
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Displayed inside ZetFlix Membership checkout when users scan & pay via UPI.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Merchant / Recipient Name"
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      UPI ID
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="example@okaxis"
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      Payout Phone Number
                    </label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      QR Code Image URL
                    </label>
                    <input
                      type="text"
                      value={qrCodeUrl}
                      onChange={(e) => setQrCodeUrl(e.target.value)}
                      placeholder="/uploads/..."
                      className="w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 transition cursor-pointer">
                      <Upload className="h-4 w-4" />
                      <span>{uploadingQr ? 'Uploading QR...' : 'Upload New QR Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingQr}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadQrImage(f);
                        }}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>{savingConfig ? 'Saving...' : 'Save Payment Settings'}</span>
                    </button>
                  </div>
                </form>

                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 flex flex-col items-center justify-center text-center space-y-4">
                  <h3 className="text-sm font-extrabold text-white">Live Checkout QR Preview</h3>
                  {qrCodeUrl ? (
                    <div className="rounded-2xl bg-white p-4 shadow-xl">
                      <img
                        src={qrCodeUrl}
                        alt="ZetFlix Merchant QR Code"
                        className="h-60 w-60 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-60 w-60 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0f0f15] text-neutral-500">
                      <ImageIcon className="h-10 w-10 mb-2" />
                      <span className="text-xs">No QR image set</span>
                    </div>
                  )}
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-white">{recipientName || 'Recipient Name'}</p>
                    <p className="text-neutral-400">{upiId || 'UPI ID'}</p>
                    <p className="text-neutral-400">{phoneNumber || 'Phone Number'}</p>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Android Mobile Bottom Navigation for Admin Panel */}
      <nav
        aria-label="Admin Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#0f0f15]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-5 items-center"
      >
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
                active ? 'text-red-400' : 'text-neutral-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold">{item.mobileLabel}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="absolute top-1.5 right-3 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-[9px] font-extrabold text-black flex items-center justify-center tabular-nums">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Video Preview Modal */}
      {previewVideo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-3 sm:p-5 overflow-y-auto"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#121218] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {previewVideo.title}
                </h3>
                <p className="text-[11px] text-neutral-400 truncate tabular-nums">
                  {previewVideo.channelName} ({formatHandle(previewVideo.channelHandle)}) ·{' '}
                  {previewVideo.isShort ? 'Short' : 'Video'} · {previewVideo.views.toLocaleString()} views
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Close video preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-black flex items-center justify-center">
              <video
                src={previewVideo.videoUrl}
                poster={previewVideo.thumbnailUrl || undefined}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[58vh] object-contain bg-black"
              />
            </div>

            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
              <div className="text-xs text-neutral-300 space-y-0.5">
                <p>
                  Category: <strong className="text-white">{previewVideo.category}</strong> ·
                  Visibility: <strong className="text-white capitalize">{previewVideo.visibility}</strong>
                </p>
                <p
                  className={
                    previewVideo.copyrightStatus === 'copyrighted'
                      ? 'text-red-400 font-semibold'
                      : 'text-emerald-400 font-semibold'
                  }
                >
                  {previewVideo.copyrightStatus === 'copyrighted'
                    ? 'Copyright Claim Flagged'
                    : 'Copyright Clean · Monetizable'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyVideoId === previewVideo.id}
                  onClick={() => void handleToggleCopyright(previewVideo)}
                  className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                    previewVideo.copyrightStatus === 'copyrighted'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-amber-500 text-black hover:bg-amber-400'
                  }`}
                >
                  {previewVideo.copyrightStatus === 'copyrighted'
                    ? 'Clear Copyright'
                    : 'Flag Copyright'}
                </button>
                <button
                  type="button"
                  disabled={busyVideoId === previewVideo.id}
                  onClick={() => void handleDeleteVideo(previewVideo)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Upload</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Payment Screenshot Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#121218] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute right-3 top-3 rounded-xl bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
              aria-label="Close screenshot preview"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Full Payment Screenshot"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
      {/* Standalone Admin Install Guide Modal */}
      {installGuideOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setInstallGuideOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#121218] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-red-400" />
                <h3 className="text-base font-extrabold text-white">Install ZetFlix Admin</h3>
              </div>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-neutral-300 leading-relaxed">
              <p>
                Open <span className="font-mono text-white">/admin</span> directly in your mobile browser (Chrome on Android or Safari on iPhone):
              </p>
              <p>
                <strong className="text-white">Android (Chrome):</strong> Tap the <strong>⋮ menu</strong> → <strong>Add to Home screen / Install app</strong>. It creates a separate <strong>ZetFlixAdmin</strong> app icon.
              </p>
              <p>
                <strong className="text-white">iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInstallGuideOpen(false)}
              className="w-full min-h-[42px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Manual Google Pay Payout Authorization Modal */}
      <GooglePayPayoutModal
        open={payoutModalOpen}
        title="Process Creator Payouts via Google Pay"
        subtitle="Authorize the location-calculated total via Google Pay before distributing funds to creators' bank accounts."
        actionLabel="Process Payouts"
        creatorsEarnings={overview?.payoutSummary?.creatorsEarnings ?? []}
        paymentConfig={overview?.paymentConfig}
        submitting={processingPayouts}
        onClose={() => setPayoutModalOpen(false)}
        onConfirm={handleConfirmProcessPayouts}
      />
    </div>
  );
}
