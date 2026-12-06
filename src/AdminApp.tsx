import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Film,
  Image as ImageIcon,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Video,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type { LiveStreamItem, MembershipRequest, PaymentConfig, VideoItem } from './types';
import { MediaImage } from './components/MediaImage';
import { VerifiedBadge } from './components/VerifiedBadge';

type AdminTab = 'creators' | 'notifications' | 'approvals' | 'payment' | 'content';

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

export default function AdminApp() {
  const [activeTab, setActiveTab] = useState<AdminTab>('creators');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Creators & Milestone state
  const [milestoneThreshold, setMilestoneThreshold] = useState<number>(0);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const milestoneCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const m of MILESTONES) {
      map[m.threshold] = creators.filter((c) => c.subscriberCount >= m.threshold).length;
    }
    return map;
  }, [creators]);

  const filteredCreators = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase().replace(/^@/, '');
    return creators.filter((c) => {
      if (c.subscriberCount < milestoneThreshold) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [creators, milestoneThreshold, creatorSearch]);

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
    setActiveTab('notifications');
  };

  const openNotifyForSelected = () => {
    if (selectedCreatorIds.length === 0) return;
    setTargetMode('selected');
    setActiveTab('notifications');
  };

  const openNotifyForMilestone = (threshold: number) => {
    if (threshold === 0) {
      setTargetMode('all');
    } else {
      setTargetMode('milestone');
      setNotifMilestoneThreshold(threshold);
    }
    setActiveTab('notifications');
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
      showToast(
        'success',
        nextStatus === 'copyrighted'
          ? `Flagged "${video.title}" for copyright and notified creator.`
          : `Cleared copyright on "${video.title}" and enabled monetization.`
      );
      await loadOverview(false);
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
      showToast('success', `Deleted "${video.title}" permanently.`);
      await loadOverview(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete video.');
    } finally {
      setBusyVideoId(null);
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

  return (
    <div className="min-h-screen bg-[#0b0b0f] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0f0f15]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-rose-700 shadow-lg shadow-red-600/20">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">
                  ZetFlix Admin Console
                </h1>
                <span className="rounded-md bg-red-600/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-400 border border-red-500/25">
                  Control Center
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Real subscriber milestones, creator bell alerts, payment approvals & content moderation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-black px-3.5 py-2 text-xs font-bold hover:bg-neutral-200 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open ZetFlix App
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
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

        {/* KPI Overview Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
              <span>Real Creators</span>
              <Users className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">{creators.length}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {milestoneCounts[1_000] ?? 0} reached 1K+ subscribers
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
              <span>Pending Blue Tick</span>
              <CreditCard className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">{pendingCount}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {requests.filter((r) => r.status === 'approved').length} approved total
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
              <span>Videos & Shorts</span>
              <Film className="h-4 w-4 text-red-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">{videos.length}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {videos.filter((v) => v.copyrightStatus === 'copyrighted').length} copyright flagged
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold">
              <span>Live Streams</span>
              <Radio className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">
              {streams.filter((s) => s.isLive).length}
            </p>
            <p className="mt-0.5 text-xs text-neutral-500">{streams.length} total stream sessions</p>
          </div>
        </section>

        {/* Primary Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('creators')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'creators'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Award className="h-4 w-4" />
            Creators & Milestones
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'notifications'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Bell className="h-4 w-4" />
            Send Bell Notifications
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'approvals'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Blue Tick Approvals
            {pendingCount > 0 && (
              <span className="rounded-lg bg-amber-400 px-1.5 py-0.5 text-[11px] font-extrabold text-black">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payment')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'payment'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
            }`}
          >
            <QrCode className="h-4 w-4" />
            QR & Payment Setup
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('content')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'content'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
            }`}
          >
            <Video className="h-4 w-4" />
            Videos, Copyright & Live
          </button>
        </nav>

        {loading && !overview ? (
          <div className="rounded-2xl border border-white/10 bg-[#15151d] p-12 text-center text-neutral-400">
            Loading ZetFlix Admin Console...
          </div>
        ) : null}

        {/* TAB 1: CREATORS & SUBSCRIBER MILESTONES */}
        {overview && activeTab === 'creators' && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    Subscriber Milestone Tiers
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Lists creators whose real subscriber count reaches each milestone (new accounts start at 0).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedCreatorIds.length > 0 && (
                    <button
                      type="button"
                      onClick={openNotifyForSelected}
                      className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-500 transition cursor-pointer"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Notify Selected ({selectedCreatorIds.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openNotifyForMilestone(milestoneThreshold)}
                    disabled={filteredCreators.length === 0}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Bell Alert to {activeMilestoneMeta.shortLabel} List
                  </button>
                </div>
              </div>

              {/* Milestone Tier Filter Bar */}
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
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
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

              {/* Search Creators */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  placeholder="Search creator by Name, @handle, ID, or Email..."
                  className="w-full rounded-xl border border-white/10 bg-[#0f0f15] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Creator Rows / Empty State */}
            {filteredCreators.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#15151d] p-10 text-center space-y-2">
                <Award className="mx-auto h-10 w-10 text-neutral-500" />
                <h3 className="text-base font-bold text-white">
                  No creators in the {activeMilestoneMeta.label} milestone list yet
                </h3>
                <p className="mx-auto max-w-md text-xs text-neutral-400">
                  {milestoneThreshold > 0
                    ? `Only creators with at least ${milestoneThreshold.toLocaleString()} real subscribers appear here. New accounts start at 0 real subscribers.`
                    : 'No creators match your search filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCreators.map((creator) => {
                  const isSelected = selectedCreatorIds.includes(creator.id);
                  return (
                    <div
                      key={creator.id}
                      className={`flex flex-col gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                        isSelected
                          ? 'border-sky-500/60 bg-sky-950/20'
                          : 'border-white/10 bg-[#15151d] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleCreatorSelected(creator.id)}
                          aria-label={`Select ${creator.name}`}
                          className="mt-1.5 h-4 w-4 rounded border-white/20 bg-black accent-red-600 cursor-pointer"
                        />

                        <MediaImage
                          src={creator.avatarUrl}
                          alt={creator.name}
                          fallbackType="avatar"
                          className="h-12 w-12 shrink-0 rounded-full object-cover border border-white/10"
                        />

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-extrabold text-white truncate">
                              {creator.name}
                            </span>
                            <VerifiedBadge verified={creator.isVerified} size="sm" />
                            {creator.membershipPlan !== 'none' && (
                              <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-sky-300 border border-sky-500/30">
                                {creator.membershipPlan}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                            <span className="font-semibold text-neutral-200">
                              {formatHandle(creator.handle)}
                            </span>
                            <span>{creator.email}</span>
                            <button
                              type="button"
                              onClick={() => void handleCopyId(creator.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-neutral-300 hover:bg-white/10 transition cursor-pointer"
                              title="Copy Creator ID"
                            >
                              ID: {creator.id}
                              {copiedId === creator.id ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3 text-neutral-400" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-sm font-extrabold text-white">
                              {creator.subscriberCount.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-neutral-400">Subscribers</p>
                          </div>
                          <div>
                            <p className="text-sm font-extrabold text-white">
                              {creator.videoCount} / {creator.shortCount}
                            </p>
                            <p className="text-[11px] text-neutral-400">Videos / Shorts</p>
                          </div>
                          <div>
                            <p className="text-sm font-extrabold text-white">
                              {creator.totalViews.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-neutral-400">Total Views</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openNotifyForCreator(creator)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 transition cursor-pointer"
                        >
                          <Bell className="h-3.5 w-3.5" />
                          Bell Notify
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SEND BELL NOTIFICATIONS */}
        {overview && activeTab === 'notifications' && (
          <section className="grid gap-6 lg:grid-cols-12">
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

              {/* Target Mode */}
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

              {/* Conditional Target Picker */}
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
                        {c.name} ({formatHandle(c.handle)}) · {c.subscriberCount} subs · ID: {c.id}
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
                        <span className="text-[11px] text-neutral-400 shrink-0">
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

              {/* Quick Optional Template Chips */}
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
                <p className="text-xs text-neutral-400">
                  Will notify <span className="font-bold text-white">{recipientPreviewCount}</span>{' '}
                  creator{recipientPreviewCount === 1 ? '' : 's'}
                </p>
                <button
                  type="submit"
                  disabled={sendingNotif || recipientPreviewCount === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {sendingNotif ? 'Sending...' : 'Send to Bell Icon'}
                </button>
              </div>
            </form>

            {/* Recent Notifications Sent Log */}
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
          </section>
        )}

        {/* TAB 3: MEMBERSHIP & BLUE TICK APPROVALS */}
        {overview && activeTab === 'approvals' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setApprovalFilter(status)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition cursor-pointer ${
                      approvalFilter === status
                        ? 'bg-white text-black'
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
                        <strong className="text-emerald-400">₹{reqItem.amountInr}</strong>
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
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Approve & Blue Tick
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === reqItem.id}
                            onClick={() => void handleReviewRequest(reqItem.id, 'reject')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-2.5 text-xs font-bold text-red-300 hover:bg-red-600/25 transition disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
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
          </section>
        )}

        {/* TAB 4: PAYMENT & QR CONFIG */}
        {overview && activeTab === 'payment' && (
          <section className="grid gap-6 lg:grid-cols-12">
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
                <label className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {uploadingQr ? 'Uploading QR...' : 'Upload New QR Image'}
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
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  {savingConfig ? 'Saving...' : 'Save Payment Settings'}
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
          </section>
        )}

        {/* TAB 5: VIDEOS, COPYRIGHT & LIVE STREAMS */}
        {overview && activeTab === 'content' && (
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
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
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
                          <MediaImage
                            src={v.thumbnailUrl}
                            alt={v.title}
                            fallbackType="video"
                            className="h-16 w-28 shrink-0 rounded-lg object-cover bg-black"
                          />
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
                            <p className="text-xs text-neutral-400">
                              {v.channelName} ({formatHandle(v.channelHandle)}) · {v.views.toLocaleString()} views · {v.visibility}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyVideoId === v.id}
                            onClick={() => void handleToggleCopyright(v)}
                            className={`rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50 cursor-pointer ${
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
                                className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 transition cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteVideoId(null)}
                                className="rounded-xl bg-white/10 px-2.5 py-2 text-xs font-semibold text-neutral-300 hover:bg-white/15 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteVideoId(v.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-600/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-600/20 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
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
                        <p className="mt-1 text-xs text-neutral-400">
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
      </main>

      {/* Full-Screen Payment Screenshot Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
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
    </div>
  );
}
