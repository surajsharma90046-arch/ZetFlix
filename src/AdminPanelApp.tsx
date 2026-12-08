import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  Film,
  Globe2,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Terminal,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  Video,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminPayoutOverview,
  LiveStreamItem,
  MembershipRequest,
  PaymentConfig,
  PayoutBatchItem,
  VideoItem,
} from './types';
import { ZETFLIX_LOGO_URL } from './lib/branding';
import { GooglePayPayoutModal } from './components/GooglePayPayoutModal';
import { MediaImage } from './components/MediaImage';
import { VerifiedBadge } from './components/VerifiedBadge';

type PanelTab = 'dashboard' | 'creators' | 'uploads' | 'payments' | 'alerts';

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
  { label: 'All (0+)', threshold: 0 },
  { label: '1K+', threshold: 1_000 },
  { label: '10K+', threshold: 10_000 },
  { label: '100K+', threshold: 100_000 },
  { label: '1M+', threshold: 1_000_000 },
  { label: '10M+', threshold: 10_000_000 },
] as const;

async function panelFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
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

function formatHandle(raw: string): string {
  const clean = (raw || '').replace(/@+/g, '').trim();
  return `@${clean || 'creator'}`;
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

export default function AdminPanelApp() {
  const [activeTab, setActiveTab] = useState<PanelTab>('dashboard');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Creators filter
  const [creatorSearch, setCreatorSearch] = useState('');
  const [milestoneFilter, setMilestoneFilter] = useState<number>(0);

  // Content moderation
  const [contentFilter, setContentFilter] = useState<'all' | 'videos' | 'shorts' | 'copyrighted'>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [busyVideoId, setBusyVideoId] = useState<string | null>(null);

  // Payments & Approvals
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [recipientName, setRecipientName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Bell notifications
  const [targetMode, setTargetMode] = useState<'single' | 'milestone' | 'all'>('all');
  const [singleCreatorId, setSingleCreatorId] = useState('');
  const [notifMilestone, setNotifMilestone] = useState(1_000);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Browser API tester
  const [apiProbeResult, setApiProbeResult] = useState<{
    endpoint: string;
    status: string;
    durationMs: number;
    preview: string;
  } | null>(null);
  const [probingApi, setProbingApi] = useState(false);

  // Google Pay Payout Modal state
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [processingPayouts, setProcessingPayouts] = useState(false);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadOverview = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const data = await panelFetch<AdminOverviewResponse>('/api/admin/overview');
        setOverview(data);
        setRecipientName(data.paymentConfig.recipientName || '');
        setUpiId(data.paymentConfig.upiId || '');
        setPhoneNumber(data.paymentConfig.phoneNumber || '');
        setQrCodeUrl(data.paymentConfig.qrCodeUrl || '');
        setSingleCreatorId((prev) =>
          prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || ''
        );
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Could not load admin overview.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  const creators = overview?.creators ?? [];
  const videos = overview?.videos ?? [];
  const streams = overview?.streams ?? [];
  const requests = overview?.requests ?? [];
  const recentNotifications = overview?.recentNotifications ?? [];

  const pendingApprovals = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );

  const totalViews = useMemo(
    () => videos.reduce((sum, v) => sum + v.views, 0),
    [videos]
  );

  const liveStreamsCount = useMemo(
    () => streams.filter((s) => s.isLive).length,
    [streams]
  );

  const filteredCreators = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase().replace(/^@/, '');
    return creators
      .filter((c) => c.subscriberCount >= milestoneFilter)
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.handle.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.subscriberCount - a.subscriberCount || b.totalViews - a.totalViews);
  }, [creators, creatorSearch, milestoneFilter]);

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

  const filteredRequests = useMemo(() => {
    if (approvalFilter === 'all') return requests;
    return requests.filter((r) => r.status === approvalFilter);
  }, [requests, approvalFilter]);

  const handleCopyBrowserUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      showToast('success', 'Admin Panel browser URL copied.');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      showToast('error', 'Could not copy browser URL.');
    }
  };

  const handleReviewRequest = async (id: string, action: 'approve' | 'reject') => {
    setReviewingId(id);
    try {
      await panelFetch(`/api/admin/membership-requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          adminNotes: reviewNotes[id]?.trim() || undefined,
        }),
      });
      showToast(
        'success',
        action === 'approve'
          ? 'Payment approved and Blue Tick activated.'
          : 'Membership request rejected.'
      );
      await loadOverview(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Review action failed.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleUploadQrImage = async (file: File) => {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await panelFetch<{ url: string }>('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setQrCodeUrl(uploaded.url);
      showToast('success', 'QR uploaded. Save Payment Settings to publish.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'QR upload failed.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await panelFetch('/api/admin/payment-config', {
        method: 'POST',
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          upiId: upiId.trim(),
          phoneNumber: phoneNumber.trim(),
          qrCodeUrl: qrCodeUrl.trim(),
        }),
      });
      showToast('success', 'UPI & QR payment settings saved.');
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
      await panelFetch(`/api/admin/videos/${video.id}/copyright`, {
        method: 'POST',
        body: JSON.stringify({ copyrightStatus: nextStatus }),
      });
      setPreviewVideo((prev) =>
        prev && prev.id === video.id ? { ...prev, copyrightStatus: nextStatus } : prev
      );
      showToast(
        'success',
        nextStatus === 'copyrighted'
          ? `Flagged "${video.title}" as copyrighted.`
          : `Cleared copyright on "${video.title}".`
      );
      await loadOverview(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not update copyright.');
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleDeleteVideo = async (video: VideoItem) => {
    setBusyVideoId(video.id);
    try {
      await panelFetch(`/api/admin/videos/${video.id}`, {
        method: 'DELETE',
      });
      setPreviewVideo((prev) => (prev && prev.id === video.id ? null : prev));
      showToast('success', `Deleted "${video.title}".`);
      await loadOverview(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete video.');
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = notifTitle.trim();
    const message = notifMessage.trim();
    if (!title || !message) {
      showToast('error', 'Title and message are required.');
      return;
    }
    setSendingNotif(true);
    try {
      const resp = await panelFetch<{ ok: boolean; sentCount: number }>('/api/admin/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          targetMode,
          userIds: targetMode === 'single' && singleCreatorId ? [singleCreatorId] : undefined,
          milestoneThreshold: targetMode === 'milestone' ? notifMilestone : undefined,
          title,
          message,
        }),
      });
      setNotifTitle('');
      setNotifMessage('');
      showToast('success', `Notification sent to ${resp.sentCount} creator(s).`);
      await loadOverview(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to send alert.');
    } finally {
      setSendingNotif(false);
    }
  };

  const runBrowserProbe = async (endpoint: string) => {
    setProbingApi(true);
    const started = performance.now();
    try {
      const res = await fetch(endpoint, { credentials: 'same-origin' });
      const text = await res.text();
      const durationMs = Math.round(performance.now() - started);
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Leave plain text
      }
      setApiProbeResult({
        endpoint,
        status: `${res.status} ${res.statusText || 'OK'}`,
        durationMs,
        preview: formatted.slice(0, 1800),
      });
    } catch (err) {
      setApiProbeResult({
        endpoint,
        status: 'ERROR',
        durationMs: Math.round(performance.now() - started),
        preview: err instanceof Error ? err.message : 'Request failed',
      });
    } finally {
      setProbingApi(false);
    }
  };

  const handleConfirmProcessPayouts = async (googlePayAuthRef: string, creatorIds: string[]) => {
    setProcessingPayouts(true);
    try {
      const resp = await panelFetch<{ ok: boolean; batch: PayoutBatchItem }>(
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
    } finally {
      setProcessingPayouts(false);
    }
  };

  const navItems: Array<{
    id: PanelTab;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
    { id: 'creators', label: 'Creators & Growth', mobileLabel: 'Creators', icon: Users },
    { id: 'uploads', label: 'Uploads & Live', mobileLabel: 'Uploads', icon: Video },
    {
      id: 'payments',
      label: 'Approvals & QR',
      mobileLabel: 'Pay',
      icon: CreditCard,
      badge: pendingApprovals,
    },
    { id: 'alerts', label: 'Alerts & API Test', mobileLabel: 'Test', icon: Terminal },
  ];

  return (
    <div className="min-h-screen bg-[#0b0b0f] text-white pb-24 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101018]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={ZETFLIX_LOGO_URL}
              alt="ZetFlix Admin Panel"
              className="h-10 w-10 rounded-xl object-cover shrink-0 shadow-lg shadow-red-600/20"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                  ZetFlix Admin Panel
                </h1>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300 border border-emerald-500/30">
                  Browser Console
                </span>
              </div>
              <p className="text-xs text-neutral-400 truncate">
                Live browser control center · Creators, approvals, UPI QR, uploads & API test
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyBrowserUrl()}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-white/10 transition cursor-pointer"
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copiedUrl ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open ZetFlix</span>
            </a>
          </div>
        </div>

        <nav className="hidden md:flex mx-auto max-w-7xl px-4 sm:px-6 pb-2.5 gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                    : 'bg-[#171722] text-neutral-300 hover:bg-white/10'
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

      {toast && (
        <div
          className={`fixed top-20 right-4 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-950/95 text-emerald-200'
              : 'border-red-500/30 bg-red-950/95 text-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {loading && !overview ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 rounded-2xl border border-white/10 bg-[#15151f] animate-pulse" />
            ))}
          </div>
        ) : null}

        {!loading && activeTab === 'dashboard' && (
          <section className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>Creators</span>
                  <Users className="h-4 w-4 text-sky-400" />
                </div>
                <div className="text-2xl font-extrabold tabular-nums">{creators.length}</div>
                <div className="text-[11px] text-neutral-500">Registered channels</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>Uploads & Views</span>
                  <Eye className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-extrabold tabular-nums">{videos.length}</div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {totalViews.toLocaleString()} total views
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>Live Streams</span>
                  <Radio className="h-4 w-4 text-red-400" />
                </div>
                <div className="text-2xl font-extrabold tabular-nums">{liveStreamsCount}</div>
                <div className="text-[11px] text-neutral-500">{streams.length} total sessions</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span>Pending Approvals</span>
                  <CreditCard className="h-4 w-4 text-amber-400" />
                </div>
                <div className="text-2xl font-extrabold tabular-nums">{pendingApprovals}</div>
                <div className="text-[11px] text-neutral-500">{requests.length} total requests</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Activity className="h-4 w-4 text-red-400" />
                    <span>Quick Browser Actions</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <QrCode className="h-4 w-4 text-sky-400" />
                      <span>UPI QR & Approvals</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Review screenshots & update payment QR
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className="min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <Bell className="h-4 w-4 text-amber-400" />
                      <span>Bell Alerts & API Test</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Broadcast alerts & probe server endpoints
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('uploads')}
                    className="min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <Film className="h-4 w-4 text-emerald-400" />
                      <span>Moderate Videos</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Preview uploads, copyright flags & delete
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('creators')}
                    className="min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-red-400" />
                      <span>Creator Directory</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Check growth, Blue Tick & subscribers
                    </p>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-emerald-400" />
                  <span>Active Merchant Payment Config</span>
                </h2>
                <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5">
                  {qrCodeUrl ? (
                    <img
                      src={qrCodeUrl}
                      alt="Merchant QR"
                      className="h-20 w-20 rounded-xl bg-white p-1.5 object-contain shrink-0"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-xl border border-dashed border-white/15 flex items-center justify-center text-neutral-500 shrink-0">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1 text-xs">
                    <p className="font-bold text-white truncate">{recipientName || 'Not configured'}</p>
                    <p className="text-neutral-400 truncate font-mono">{upiId || 'No UPI ID'}</p>
                    <p className="text-neutral-400 truncate">{phoneNumber || 'No phone number'}</p>
                  </div>
                </div>
              </div>
            </div>

            {overview?.payoutSummary && (
              <div className="rounded-2xl border border-emerald-500/30 bg-[#15151f] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Globe2 className="h-4 w-4 text-emerald-400" />
                    <span>Creator Earnings Calculator (Views × User Location)</span>
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
                    Payable Now: ₹{overview.payoutSummary.totalPayableInr.toFixed(2)} · Distributed: ₹{overview.payoutSummary.totalDistributedInr.toFixed(2)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                  >
                    Open Payroll
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutModalOpen(true)}
                    disabled={overview.payoutSummary.totalPayableInr <= 0}
                    className="min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Wallet className="h-4 w-4" />
                    <span>Process Payouts (₹{overview.payoutSummary.totalPayableInr.toFixed(2)})</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {!loading && activeTab === 'creators' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  placeholder="Search creator name, @handle, email..."
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-white/10 bg-[#15151f] text-sm text-white outline-none focus:border-red-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MILESTONES.map((m) => (
                  <button
                    key={m.threshold}
                    type="button"
                    onClick={() => setMilestoneFilter(m.threshold)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                      milestoneFilter === m.threshold
                        ? 'bg-red-600 text-white'
                        : 'bg-[#15151f] text-neutral-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCreators.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-8 text-center text-sm text-neutral-400">
                No creators match this filter yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredCreators.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-white/10 bg-[#15151f] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MediaImage
                        src={c.avatarUrl}
                        alt={c.name}
                        fallbackType="avatar"
                        className="h-11 w-11 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                          <span className="truncate">{c.name}</span>
                          <VerifiedBadge verified={c.isVerified} size="xs" />
                        </div>
                        <p className="text-xs text-neutral-400 truncate">
                          {formatHandle(c.handle)} · {c.email}
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                          {c.subscriberCount.toLocaleString()} subs · {c.videoCount + c.shortCount} uploads ·{' '}
                          {c.totalViews.toLocaleString()} views
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetMode('single');
                        setSingleCreatorId(c.id);
                        setActiveTab('alerts');
                      }}
                      className="min-h-[38px] shrink-0 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Notify
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && activeTab === 'uploads' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                  placeholder="Search video title or creator..."
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-white/10 bg-[#15151f] text-sm text-white outline-none focus:border-red-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'videos', 'shorts', 'copyrighted'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setContentFilter(f)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold capitalize transition cursor-pointer ${
                      contentFilter === f
                        ? 'bg-red-600 text-white'
                        : 'bg-[#15151f] text-neutral-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredVideos.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#15151f] p-8 text-center text-sm text-neutral-400">
                No uploaded videos or Shorts found yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVideos.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-white/10 bg-[#15151f] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewVideo(v)}
                      className="relative aspect-video bg-black group cursor-pointer"
                    >
                      <MediaImage
                        src={v.thumbnailUrl}
                        alt={v.title}
                        fallbackType="video"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <Play className="h-9 w-9 text-white fill-white" />
                      </div>
                      <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white">
                        {v.isShort ? 'Short' : 'Video'}
                      </span>
                    </button>
                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-white line-clamp-2">{v.title}</h3>
                        <p className="text-xs text-neutral-400 mt-0.5 truncate">
                          {v.channelName} · {v.views.toLocaleString()} views
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          disabled={busyVideoId === v.id}
                          onClick={() => void handleToggleCopyright(v)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                            v.copyrightStatus === 'copyrighted'
                              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {v.copyrightStatus === 'copyrighted' ? 'Clear Copyright' : 'Flag Copyright'}
                        </button>
                        <button
                          type="button"
                          disabled={busyVideoId === v.id}
                          onClick={() => void handleDeleteVideo(v)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-red-600/20 text-red-300 border border-red-500/30 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && activeTab === 'payments' && (
          <section className="space-y-6">
            {overview?.payoutSummary && (
              <div className="rounded-2xl border border-emerald-500/30 bg-[#15151f] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Globe2 className="h-4 w-4 text-emerald-400" />
                      <span>Creator Earnings Calculator & Google Pay Payouts</span>
                    </h2>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Earnings calculated by copyright-clean view counts and user location. Click Process Payouts to authorize total funds via Google Pay before distributing to bank accounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPayoutModalOpen(true)}
                    disabled={overview.payoutSummary.totalPayableInr <= 0}
                    className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-lg shadow-emerald-600/20"
                  >
                    <Wallet className="h-4 w-4" />
                    <span>
                      Process Payouts (₹{overview.payoutSummary.totalPayableInr.toFixed(2)})
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0f0f15] p-3">
                    <span className="text-[11px] text-neutral-400">Net Payable Balance</span>
                    <div className="text-xl font-extrabold text-emerald-400 tabular-nums mt-0.5">
                      ₹{overview.payoutSummary.totalPayableInr.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0f0f15] p-3">
                    <span className="text-[11px] text-neutral-400">Gross Location Earnings</span>
                    <div className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                      ₹{overview.payoutSummary.totalGrossInr.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0f0f15] p-3">
                    <span className="text-[11px] text-neutral-400">Total Distributed</span>
                    <div className="text-xl font-extrabold text-sky-400 tabular-nums mt-0.5">
                      ₹{overview.payoutSummary.totalDistributedInr.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {overview.payoutSummary.creatorsEarnings.map((row) => (
                    <div
                      key={row.creatorId}
                      className="rounded-xl border border-white/10 bg-[#0f0f15] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {row.creatorName}
                          </span>
                          <span className="text-[11px] text-neutral-400">@{row.creatorHandle}</span>
                        </div>
                        <p className="text-[11px] text-neutral-400 tabular-nums">
                          {row.eligibleViews.toLocaleString()} clean views · Location: {row.primaryLocation}
                          {row.locationBreakdown.length > 0
                            ? ` (${row.locationBreakdown.map((l) => `${l.location}: ${l.views}`).join(', ')})`
                            : ''}
                        </p>
                        <p className="text-[11px] text-neutral-300 flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-sky-400 shrink-0" />
                          {row.hasBankAccount
                            ? `${row.bankName} · ${row.bankAccountMasked} (${row.ifscCode})`
                            : 'Bank account not linked yet'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-sm font-extrabold text-emerald-400">
                          ₹{row.netPayableInr.toFixed(2)} payable
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          Gross ₹{row.grossEarnedInr.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {overview.payoutSummary.payoutBatches.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                      <Landmark className="h-3.5 w-3.5 text-sky-400" />
                      <span>Processed Payout Batches</span>
                    </h3>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {overview.payoutSummary.payoutBatches.map((batch) => (
                        <div
                          key={batch.id}
                          className="rounded-lg bg-[#0f0f15] px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-white truncate">
                            ₹{batch.totalAmountInr.toFixed(2)} ({batch.creatorCount} creators) · Ref: {batch.googlePayAuthRef}
                          </span>
                          <span className="text-[11px] text-emerald-400 shrink-0">
                            {formatDateTime(batch.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Award className="h-4 w-4 text-sky-400" />
                  <span>Membership Approvals</span>
                </h2>
                <div className="flex gap-1.5">
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setApprovalFilter(status)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                        approvalFilter === status
                          ? 'bg-red-600 text-white'
                          : 'bg-[#0f0f15] text-neutral-300 border border-white/10'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <p className="text-xs text-neutral-400 py-4 text-center">
                  No membership payment requests in "{approvalFilter}".
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredRequests.map((reqItem) => (
                    <div
                      key={reqItem.id}
                      className="rounded-xl border border-white/10 bg-[#0f0f15] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">{reqItem.userName}</span>
                          <span className="text-xs text-neutral-400">
                            {formatHandle(reqItem.userHandle)} · ₹{reqItem.amountInr} ({reqItem.plan})
                          </span>
                          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-200">
                            {reqItem.status}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400 font-mono">
                          UPI Ref: {reqItem.upiRef || 'N/A'} · {formatDateTime(reqItem.createdAt)}
                        </p>
                        {reqItem.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(reqItem.screenshotUrl || null)}
                            className="text-xs text-sky-400 hover:underline font-semibold cursor-pointer"
                          >
                            View Payment Screenshot
                          </button>
                        )}
                      </div>

                      {reqItem.status === 'pending' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Optional note..."
                            value={reviewNotes[reqItem.id] || ''}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [reqItem.id]: e.target.value }))
                            }
                            className="min-h-[38px] px-3 rounded-lg border border-white/10 bg-[#15151f] text-xs text-white outline-none"
                          />
                          <button
                            type="button"
                            disabled={reviewingId === reqItem.id}
                            onClick={() => void handleReviewRequest(reqItem.id, 'approve')}
                            className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === reqItem.id}
                            onClick={() => void handleReviewRequest(reqItem.id, 'reject')}
                            className="min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={(e) => void handleSavePaymentConfig(e)}
                className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4"
              >
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-emerald-400" />
                  <span>UPI / Merchant QR Settings</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Recipient Name</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">UPI ID</label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500 font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">QR Image URL</label>
                    <input
                      type="text"
                      value={qrCodeUrl}
                      onChange={(e) => setQrCodeUrl(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 text-xs font-bold text-white cursor-pointer">
                    <Upload className="h-4 w-4" />
                    <span>{uploadingQr ? 'Uploading...' : 'Upload QR Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadQrImage(f);
                      }}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>{savingConfig ? 'Saving...' : 'Save Payment Settings'}</span>
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151f] p-5 flex flex-col items-center justify-center text-center space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Live QR Preview
                </h3>
                {qrCodeUrl ? (
                  <div className="rounded-2xl bg-white p-3.5 shadow-xl">
                    <img src={qrCodeUrl} alt="Live UPI QR" className="h-52 w-52 object-contain" />
                  </div>
                ) : (
                  <div className="h-52 w-52 rounded-2xl border border-dashed border-white/15 flex items-center justify-center text-neutral-500 text-xs">
                    No QR uploaded
                  </div>
                )}
                <div className="text-xs text-neutral-300">
                  <p className="font-bold text-white">{recipientName || 'Recipient'}</p>
                  <p className="text-neutral-400 font-mono">{upiId || 'UPI ID'}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {!loading && activeTab === 'alerts' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" />
                <span>Send Bell Notification</span>
              </h2>
              <form onSubmit={(e) => void handleSendNotification(e)} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(['all', 'milestone', 'single'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTargetMode(m)}
                      className={`min-h-[38px] rounded-xl text-xs font-bold capitalize cursor-pointer ${
                        targetMode === m
                          ? 'bg-red-600 text-white'
                          : 'bg-[#0f0f15] text-neutral-300 border border-white/10'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {targetMode === 'single' && (
                  <select
                    value={singleCreatorId}
                    onChange={(e) => setSingleCreatorId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none"
                  >
                    {creators.length === 0 ? (
                      <option value="">No creators registered yet</option>
                    ) : (
                      creators.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({formatHandle(c.handle)})
                        </option>
                      ))
                    )}
                  </select>
                )}

                {targetMode === 'milestone' && (
                  <select
                    value={notifMilestone}
                    onChange={(e) => setNotifMilestone(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none"
                  >
                    {MILESTONES.filter((m) => m.threshold > 0).map((m) => (
                      <option key={m.threshold} value={m.threshold}>
                        {m.label} subscribers
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="text"
                  placeholder="Notification title..."
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
                />
                <textarea
                  rows={3}
                  placeholder="Notification message..."
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  className="w-full p-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
                />

                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="w-full min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>{sendingNotif ? 'Sending...' : 'Send Bell Notification'}</span>
                </button>
              </form>

              {recentNotifications.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2 max-h-48 overflow-y-auto">
                  <div className="text-[11px] font-bold uppercase text-neutral-400">
                    Recent Alerts ({recentNotifications.length})
                  </div>
                  {recentNotifications.slice(0, 5).map((n) => (
                    <div key={n.id} className="rounded-lg bg-[#0f0f15] p-2.5 text-xs">
                      <p className="font-bold text-white">{n.title}</p>
                      <p className="text-neutral-400 mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <span>Browser API Live Tester</span>
              </h2>
              <p className="text-xs text-neutral-400">
                Click any endpoint below to test live server & database connectivity directly in your browser.
              </p>

              <div className="flex flex-wrap gap-2">
                {[
                  '/api/admin/overview',
                  '/api/admin/membership-requests',
                  '/api/videos?type=video',
                  '/api/auth/me',
                ].map((ep) => (
                  <button
                    key={ep}
                    type="button"
                    disabled={probingApi}
                    onClick={() => void runBrowserProbe(ep)}
                    className="min-h-[38px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] hover:bg-white/10 text-xs font-mono text-sky-300 cursor-pointer"
                  >
                    GET {ep}
                  </button>
                ))}
              </div>

              {apiProbeResult ? (
                <div className="rounded-xl border border-white/10 bg-[#0b0b10] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-white">{apiProbeResult.endpoint}</span>
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300">
                      {apiProbeResult.status} · {apiProbeResult.durationMs}ms
                    </span>
                  </div>
                  <pre className="max-h-72 overflow-auto text-[11px] leading-relaxed text-neutral-300 font-mono whitespace-pre-wrap break-all">
                    {apiProbeResult.preview}
                  </pre>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0f0f15] p-6 text-center text-xs text-neutral-500">
                  Select an endpoint above to inspect the live response JSON in the browser.
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Admin Panel Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#101018]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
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

      {previewVideo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-3 sm:p-5"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#121218] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">{previewVideo.title}</h3>
                <p className="text-[11px] text-neutral-400 truncate">
                  {previewVideo.channelName} ({formatHandle(previewVideo.channelHandle)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <video
              src={previewVideo.videoUrl}
              poster={previewVideo.thumbnailUrl || undefined}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[60vh] bg-black object-contain"
            />
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl rounded-2xl border border-white/15 bg-[#121218] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute right-3 top-3 rounded-xl bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
              aria-label="Close screenshot"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Payment screenshot"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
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
