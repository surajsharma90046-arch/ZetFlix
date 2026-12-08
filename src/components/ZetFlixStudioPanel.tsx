import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Building2,
  CheckCircle2,
  DollarSign,
  Edit3,
  Eye,
  Film,
  Globe2,
  Heart,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  Play,
  Plus,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Trash2,
  TrendingUp,
  Users,
  Video,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type {
  AuthUser,
  LiveStreamItem,
  PostItem,
  StudioEarningsResponse,
  VideoItem,
} from '../types';
import { api } from '../lib/api';
import { ZETFLIX_LOGO_URL } from '../lib/branding';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { hasActiveSubscription } from '../lib/subscription';
import { GooglePayPayoutModal } from './GooglePayPayoutModal';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

type StudioTab = 'dashboard' | 'content' | 'analytics' | 'earn' | 'community' | 'create';

interface ZetFlixStudioPanelProps {
  user: AuthUser | null;
  myVideos: VideoItem[];
  posts: PostItem[];
  streams: LiveStreamItem[];
  onOpenAuth: () => void;
  onOpenCreate: (tab: 'video' | 'short' | 'live' | 'post') => void;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onOpenPaymentModal: () => void;
  onOpenChannel: (channelId: string) => void;
  onBackToZetFlix?: () => void;
  onDataMutated: () => void;
  onToast: (msg: string) => void;
}

const CATEGORIES = [
  'Entertainment',
  'Music',
  'Gaming',
  'Coding',
  'Study Skills',
  'Audio mixing',
  'Video editing',
  'Tech',
  'Vlogs',
];

export function ZetFlixStudioPanel({
  user,
  myVideos,
  posts,
  streams,
  onOpenAuth,
  onOpenCreate,
  onWatchVideo,
  onWatchShort,
  onOpenPaymentModal,
  onOpenChannel,
  onBackToZetFlix,
  onDataMutated,
  onToast,
}: ZetFlixStudioPanelProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('dashboard');
  const [contentFilter, setContentFilter] = useState<'all' | 'videos' | 'shorts' | 'live'>('all');
  const [contentQuery, setContentQuery] = useState('');
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('Entertainment');
  const [editVisibility, setEditVisibility] = useState<'published' | 'unlisted' | 'private'>('published');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Studio Earning, Bank Details & Admin Salary Distribution state
  const [studioEarnings, setStudioEarnings] = useState<StudioEarningsResponse | null>(null);
  const [loadingEarnings, setLoadingEarnings] = useState(false);
  const [bankHolderName, setBankHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfscCode, setBankIfscCode] = useState('');
  const [bankUpiId, setBankUpiId] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [distributeModalOpen, setDistributeModalOpen] = useState(false);
  const [distributingSalaries, setDistributingSalaries] = useState(false);

  const loadStudioEarnings = useCallback(async () => {
    if (!user) return;
    setLoadingEarnings(true);
    try {
      const data = await api.getStudioEarnings();
      setStudioEarnings(data);
      setBankHolderName((prev) => prev || data.myEarnings.accountHolderName || user.name);
      setBankName((prev) => prev || data.myEarnings.bankName || '');
      setBankIfscCode((prev) => prev || data.myEarnings.ifscCode || '');
      setBankUpiId((prev) => prev || data.myEarnings.bankUpiId || '');
    } catch {
      // Ignore silent load errors
    } finally {
      setLoadingEarnings(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && activeTab === 'earn') {
      void loadStudioEarnings();
    }
  }, [user, activeTab, loadStudioEarnings, myVideos.length]);

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      await api.updateBankDetails({
        accountHolderName: bankHolderName,
        bankName,
        accountNumber: bankAccountNumber,
        ifscCode: bankIfscCode,
        upiId: bankUpiId || undefined,
      });
      setBankAccountNumber('');
      await loadStudioEarnings();
      onDataMutated();
      onToast('Bank account details saved for creator payouts');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save bank details');
    } finally {
      setSavingBank(false);
    }
  };

  const handleConfirmDistributeSalaries = async (
    googlePayAuthRef: string,
    creatorIds: string[]
  ) => {
    setDistributingSalaries(true);
    try {
      const res = await api.distributeStudioSalaries({ googlePayAuthRef, creatorIds });
      setDistributeModalOpen(false);
      await loadStudioEarnings();
      onDataMutated();
      onToast(
        `Authorized ₹${res.batch.totalAmountInr.toFixed(2)} via Google Pay and distributed salaries to ${res.batch.creatorCount} creator(s)`
      );
    } finally {
      setDistributingSalaries(false);
    }
  };

  const myLongVideos = useMemo(() => myVideos.filter((v) => !v.isShort), [myVideos]);
  const myShorts = useMemo(() => myVideos.filter((v) => v.isShort), [myVideos]);
  const myStreams = useMemo(
    () => (user ? streams.filter((s) => s.channelId === user.id) : []),
    [streams, user]
  );
  const myPosts = useMemo(
    () => (user ? posts.filter((p) => p.channelId === user.id) : []),
    [posts, user]
  );

  const stats = useMemo(() => {
    const totalViews = myVideos.reduce((sum, v) => sum + v.views, 0);
    const totalLikes = myVideos.reduce((sum, v) => sum + v.likesCount, 0);
    const totalComments = myVideos.reduce((sum, v) => sum + v.commentsCount, 0);
    const longViews = myLongVideos.reduce((sum, v) => sum + v.views, 0);
    const shortViews = myShorts.reduce((sum, v) => sum + v.views, 0);
    const cleanUploads = myVideos.filter((v) => v.copyrightStatus !== 'copyrighted').length;
    const copyrightedUploads = myVideos.filter((v) => v.copyrightStatus === 'copyrighted').length;
    const avgViews = myVideos.length > 0 ? Math.round(totalViews / myVideos.length) : 0;
    const engagementRate =
      totalViews > 0 ? (((totalLikes + totalComments) / totalViews) * 100).toFixed(1) : '0.0';
    return {
      totalViews,
      totalLikes,
      totalComments,
      longViews,
      shortViews,
      cleanUploads,
      copyrightedUploads,
      avgViews,
      engagementRate,
    };
  }, [myVideos, myLongVideos, myShorts]);

  const sortedTopVideos = useMemo(
    () => [...myVideos].sort((a, b) => b.views - a.views || b.likesCount - a.likesCount),
    [myVideos]
  );

  const latestUpload = useMemo(
    () =>
      [...myVideos].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )[0] ?? null,
    [myVideos]
  );

  const filteredContent = useMemo(() => {
    const q = contentQuery.trim().toLowerCase();
    return myVideos.filter((v) => {
      if (contentFilter === 'videos' && v.isShort) return false;
      if (contentFilter === 'shorts' && !v.isShort) return false;
      if (contentFilter === 'live') return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [myVideos, contentFilter, contentQuery]);

  const openEditVideo = (video: VideoItem) => {
    setEditingVideo(video);
    setEditTitle(video.title);
    setEditDescription(video.description);
    setEditCategory(video.category || 'Entertainment');
    setEditVisibility(video.visibility);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    if (!editTitle.trim()) {
      onToast('Title is required');
      return;
    }
    setSavingEdit(true);
    try {
      await api.updateVideo(editingVideo.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        visibility: editVisibility,
      });
      setEditingVideo(null);
      onDataMutated();
      onToast('Video updated in ZetFlix Studio');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update video');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteVideo = async (video: VideoItem) => {
    setDeletingVideoId(video.id);
    try {
      await api.deleteVideo(video.id);
      setConfirmDeleteVideoId(null);
      onDataMutated();
      onToast(`Deleted "${video.title}"`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete video');
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setDeletingPostId(postId);
    try {
      await api.deletePost(postId);
      onDataMutated();
      onToast('Community post deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete post');
    } finally {
      setDeletingPostId(null);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0b0b0f] text-white px-4 py-10 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl bg-[#15151d]/90 backdrop-blur-xl border border-white/10 p-7 text-center space-y-5 shadow-2xl">
          <img
            src={ZETFLIX_LOGO_URL}
            alt="ZetFlix Studio logo"
            className="w-16 h-16 rounded-2xl object-cover mx-auto shadow-lg shadow-red-600/20"
          />
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-white">ZetFlix Studio</h1>
            <p className="text-sm text-neutral-400">
              Sign in with your ZetFlix account to manage uploads, real-time analytics, earnings, and community posts.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-bold text-white transition cursor-pointer"
            >
              Login to Open Studio
            </button>
            {onBackToZetFlix && (
              <button
                type="button"
                onClick={onBackToZetFlix}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-neutral-200 inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to ZetFlix</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'content', label: 'Content', icon: Video },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'earn', label: 'Earn', icon: DollarSign },
    { id: 'community', label: 'Community', icon: MessageSquare },
    { id: 'create', label: 'Create', icon: Plus },
  ];

  const subProgressPct = Math.min(100, Math.round((user.subscriberCount / 1000) * 100));
  const isSubscribedMember = hasActiveSubscription(user.settings);

  return (
    <div className="min-h-screen bg-[#0b0b0f] text-white pb-24 md:pb-10">
      {/* Studio Brand Bar */}
      <div className="border-b border-white/10 bg-[#111118]/90 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {onBackToZetFlix && (
              <button
                type="button"
                onClick={onBackToZetFlix}
                aria-label="Back to ZetFlix"
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-neutral-200 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">ZetFlix</span>
              </button>
            )}
            <img
              src={ZETFLIX_LOGO_URL}
              alt="ZetFlix Studio"
              className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-md shadow-red-600/20"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-white truncate">
                  ZetFlix Studio
                </h1>
                <VerifiedBadge verified={user.isVerified} size="xs" />
              </div>
              <p className="text-[11px] text-neutral-400 truncate">
                {user.name} · @{user.handle.replace(/@+/g, '')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenChannel(user.id)}
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-neutral-200 whitespace-nowrap cursor-pointer"
            >
              View Channel
            </button>
            <button
              type="button"
              onClick={() => onOpenCreate('video')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white whitespace-nowrap shadow-md shadow-red-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Create</span>
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Tab Strip */}
        <div className="hidden md:flex max-w-6xl mx-auto px-4 pb-2.5 gap-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl inline-flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/20'
                    : 'bg-[#171720] text-neutral-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 py-5 space-y-6">
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Creator Hero Card */}
            <section className="rounded-2xl bg-[#15151d]/90 backdrop-blur-xl border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <MediaImage
                  src={user.avatarUrl}
                  alt={user.name}
                  fallbackType="avatar"
                  className="w-16 h-16 rounded-full object-cover border border-white/15 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-lg font-extrabold text-white truncate">{user.name}</h2>
                    <VerifiedBadge verified={user.isVerified} size="sm" />
                  </div>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    @{user.handle.replace(/@+/g, '')} · {formatSubscribers(user.subscriberCount)} ·{' '}
                    {myVideos.length} uploads
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenCreate('video')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>Upload Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreate('short')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22222c] hover:bg-[#2c2c38] border border-white/10 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-red-400" />
                  <span>New Short</span>
                </button>
              </div>
            </section>

            {/* 4-Card KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-400">
                  <span>Subscribers</span>
                  <Users className="w-4 h-4 text-sky-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {user.subscriberCount.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">Real channel followers</p>
              </div>

              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-400">
                  <span>Total Views</span>
                  <Eye className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.totalViews.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {myLongVideos.length} videos · {myShorts.length} Shorts
                </p>
              </div>

              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-400">
                  <span>Total Likes</span>
                  <Heart className="w-4 h-4 text-rose-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.totalLikes.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                  {stats.engagementRate}% engagement rate
                </p>
              </div>

              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-400">
                  <span>Monetization Ready</span>
                  <CheckCircle2 className="w-4 h-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.cleanUploads}/{myVideos.length}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {stats.copyrightedUploads} copyright claims
                </p>
              </div>
            </section>

            {/* Latest Upload + Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-7 rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-white">Latest Upload Performance</h3>
                  {myVideos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
                    >
                      Manage all
                    </button>
                  )}
                </div>

                {latestUpload ? (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="w-full sm:w-52 aspect-video rounded-xl overflow-hidden bg-black shrink-0">
                        <MediaImage
                          src={latestUpload.thumbnailUrl}
                          alt={latestUpload.title}
                          fallbackType="video"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <h4 className="text-sm font-bold text-white line-clamp-2">
                          {latestUpload.title}
                        </h4>
                        <p className="text-xs text-neutral-400 tabular-nums">
                          {latestUpload.isShort ? 'Short' : 'Video'} · {latestUpload.category} ·{' '}
                          {formatRelativeTime(latestUpload.createdAt)}
                        </p>
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center rounded-xl bg-[#0f0f15] p-2.5">
                          <div>
                            <p className="text-sm font-bold text-white tabular-nums">
                              {latestUpload.views.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-neutral-400">Views</p>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white tabular-nums">
                              {latestUpload.likesCount.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-neutral-400">Likes</p>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white tabular-nums">
                              {latestUpload.commentsCount.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-neutral-400">Comments</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          latestUpload.isShort
                            ? onWatchShort(latestUpload)
                            : onWatchVideo(latestUpload)
                        }
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Watch Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditVideo(latestUpload)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Details</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/15 bg-[#0f0f15] p-8 text-center space-y-3">
                    <Film className="w-9 h-9 text-neutral-500 mx-auto" />
                    <div>
                      <p className="text-sm font-bold text-white">No uploads published yet</p>
                      <p className="text-xs text-neutral-400 mt-1">
                        Publish your first video or Short to start tracking real views and engagement.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenCreate('video')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
                    >
                      Publish First Video
                    </button>
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
                <h3 className="text-base font-extrabold text-white">Quick Create Actions</h3>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenCreate('video')}
                    className="min-h-[78px] rounded-xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-3.5 text-left space-y-1.5 transition cursor-pointer"
                  >
                    <Video className="w-5 h-5 text-red-400" />
                    <div className="text-xs font-bold text-white">Upload Video</div>
                    <div className="text-[11px] text-neutral-400">Long-form HD</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreate('short')}
                    className="min-h-[78px] rounded-xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-3.5 text-left space-y-1.5 transition cursor-pointer"
                  >
                    <Zap className="w-5 h-5 text-amber-400" />
                    <div className="text-xs font-bold text-white">Create Short</div>
                    <div className="text-[11px] text-neutral-400">Vertical 9:16</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreate('live')}
                    className="min-h-[78px] rounded-xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-3.5 text-left space-y-1.5 transition cursor-pointer"
                  >
                    <Radio className="w-5 h-5 text-rose-400" />
                    <div className="text-xs font-bold text-white">Go Live</div>
                    <div className="text-[11px] text-neutral-400">Real-time chat</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreate('post')}
                    className="min-h-[78px] rounded-xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-3.5 text-left space-y-1.5 transition cursor-pointer"
                  >
                    <SquarePen className="w-5 h-5 text-sky-400" />
                    <div className="text-xs font-bold text-white">Community Post</div>
                    <div className="text-[11px] text-neutral-400">Poll, quiz, photo</div>
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: CONTENT */}
        {activeTab === 'content' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${myVideos.length})` },
                      { id: 'videos', label: `Videos (${myLongVideos.length})` },
                      { id: 'shorts', label: `Shorts (${myShorts.length})` },
                      { id: 'live', label: `Live (${myStreams.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setContentFilter(f.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        contentFilter === f.id
                          ? 'bg-white text-black'
                          : 'bg-[#0f0f15] text-neutral-300 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={contentQuery}
                    onChange={(e) => setContentQuery(e.target.value)}
                    placeholder="Filter your uploads..."
                    className="w-full rounded-xl bg-[#0f0f15] border border-white/10 py-2 pl-9 pr-3 text-xs text-white placeholder:text-neutral-500 outline-none focus:border-red-500"
                  />
                </div>
              </div>

              {contentFilter === 'live' ? (
                myStreams.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
                    No live stream sessions recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myStreams.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-xl bg-[#0f0f15] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{st.title}</div>
                          <div className="text-xs text-neutral-400 mt-0.5 tabular-nums">
                            {st.isLive ? 'LIVE NOW' : 'Ended'} · {st.category} ·{' '}
                            {st.viewerCount.toLocaleString()} viewers
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : filteredContent.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
                  No uploads found for this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredContent.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl bg-[#0f0f15] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          onClick={() => (v.isShort ? onWatchShort(v) : onWatchVideo(v))}
                          className="w-28 aspect-video rounded-lg overflow-hidden bg-black shrink-0 cursor-pointer"
                        >
                          <MediaImage
                            src={v.thumbnailUrl}
                            alt={v.title}
                            fallbackType="video"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <h4 className="text-sm font-bold text-white line-clamp-1">{v.title}</h4>
                          <p className="text-xs text-neutral-400 tabular-nums">
                            {v.isShort ? 'Short' : 'Video'} · {v.visibility} ·{' '}
                            {formatViews(v.views)} · {v.likesCount} likes
                          </p>
                          <p
                            className={`text-[11px] font-semibold ${
                              v.copyrightStatus === 'copyrighted'
                                ? 'text-red-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {v.copyrightStatus === 'copyrighted'
                              ? 'Copyright Claim · Monetization Disabled'
                              : 'Monetization Clean'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => (v.isShort ? onWatchShort(v) : onWatchVideo(v))}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Play</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditVideo(v)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-xs font-bold text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteVideoId === v.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingVideoId === v.id}
                              onClick={() => void handleDeleteVideo(v)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteVideoId(null)}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/10 text-xs font-semibold text-neutral-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVideoId(v.id)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600/10 hover:bg-red-600/20 border border-red-500/30 text-xs font-bold text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-5">
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Total Channel Views</span>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.totalViews.toLocaleString()}
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  Avg {stats.avgViews.toLocaleString()} per upload
                </p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Long Video Views</span>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.longViews.toLocaleString()}
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  Across {myLongVideos.length} videos
                </p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Shorts Views</span>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {stats.shortViews.toLocaleString()}
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  Across {myShorts.length} Shorts
                </p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Engagement Rate</span>
                <p className="mt-2 text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {stats.engagementRate}%
                </p>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  {stats.totalLikes} likes · {stats.totalComments} comments
                </p>
              </div>
            </section>

            {/* Format View Split */}
            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-red-400" />
                  <span>Views Distribution (Videos vs Shorts)</span>
                </h3>
                <span className="text-xs text-neutral-400 tabular-nums">
                  {stats.totalViews.toLocaleString()} total
                </span>
              </div>
              <div className="h-3 rounded-full bg-[#0f0f15] overflow-hidden flex">
                <div
                  className="bg-red-600 h-full transition-all"
                  style={{
                    width: `${
                      stats.totalViews > 0
                        ? Math.round((stats.longViews / stats.totalViews) * 100)
                        : 50
                    }%`,
                  }}
                />
                <div
                  className="bg-sky-500 h-full transition-all"
                  style={{
                    width: `${
                      stats.totalViews > 0
                        ? Math.round((stats.shortViews / stats.totalViews) * 100)
                        : 50
                    }%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-neutral-400 tabular-nums">
                <span>Long Videos: {stats.longViews.toLocaleString()} views</span>
                <span>Shorts: {stats.shortViews.toLocaleString()} views</span>
              </div>
            </section>

            {/* Top Performing Uploads */}
            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-white">Top Performing Content</h3>
              {sortedTopVideos.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Publish videos or Shorts to see top-performing content analytics here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {sortedTopVideos.slice(0, 8).map((v, idx) => (
                    <div
                      key={v.id}
                      onClick={() => (v.isShort ? onWatchShort(v) : onWatchVideo(v))}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#0f0f15] hover:bg-white/5 border border-white/10 p-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-xs font-bold text-neutral-400 tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <MediaImage
                          src={v.thumbnailUrl}
                          alt={v.title}
                          fallbackType="video"
                          className="w-16 aspect-video rounded-md object-cover bg-black shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{v.title}</p>
                          <p className="text-[11px] text-neutral-400">
                            {v.isShort ? 'Short' : 'Video'} · {v.category}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-bold text-white">{v.views.toLocaleString()} views</p>
                        <p className="text-[11px] text-neutral-400">{v.likesCount} likes</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: EARN */}
        {activeTab === 'earn' && (
          <div className="space-y-5">
            {/* Location-Based Earnings Calculator Summary */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Clean Monetized Views</span>
                <p className="mt-2 text-2xl font-extrabold text-white tabular-nums">
                  {(studioEarnings?.myEarnings.eligibleViews ?? stats.totalViews).toLocaleString()}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                  {studioEarnings?.myEarnings.claimedViews
                    ? `${studioEarnings.myEarnings.claimedViews.toLocaleString()} claimed excluded`
                    : 'Copyright-clean views'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Gross Location Earnings</span>
                <p className="mt-2 text-2xl font-extrabold text-sky-400 tabular-nums">
                  ₹{(studioEarnings?.myEarnings.grossEarnedInr ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">Calculated from viewer location</p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4">
                <span className="text-xs font-semibold text-neutral-400">Already Distributed</span>
                <p className="mt-2 text-2xl font-extrabold text-neutral-200 tabular-nums">
                  ₹{(studioEarnings?.myEarnings.alreadyPaidInr ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">Authorized via Google Pay</p>
              </div>
              <div className="rounded-2xl bg-[#15151d] border border-emerald-500/30 p-4">
                <span className="text-xs font-semibold text-emerald-300">Net Payable Balance</span>
                <p className="mt-2 text-2xl font-extrabold text-emerald-400 tabular-nums">
                  ₹{(studioEarnings?.myEarnings.netPayableInr ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  {studioEarnings?.myEarnings.hasBankAccount
                    ? `To ${studioEarnings.myEarnings.bankName} (${studioEarnings.myEarnings.bankAccountMasked})`
                    : 'Add bank account below'}
                </p>
              </div>
            </section>

            {/* Admin Salary Distribution Dashboard inside ZetFlix Studio Earning */}
            {studioEarnings?.isAdminOwner && studioEarnings.adminPayroll && (
              <section className="rounded-2xl bg-gradient-to-br from-[#191926] to-[#12121a] border border-emerald-500/35 p-5 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-emerald-400" />
                      <h3 className="text-base font-extrabold text-white">
                        Admin Creator Payroll & Salary Distribution
                      </h3>
                    </div>
                    <p className="text-xs text-neutral-300 mt-0.5">
                      Real-time creator earnings calculated from view counts and user location. Authorize via Google Pay before distributing to creators&apos; bank accounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDistributeModalOpen(true)}
                    disabled={studioEarnings.adminPayroll.totalPayableInr <= 0}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-lg shadow-emerald-600/20"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>
                      Distribute Salaries (₹{studioEarnings.adminPayroll.totalPayableInr.toFixed(2)})
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3">
                    <div className="text-[11px] text-neutral-400">Total Unpaid Pool</div>
                    <div className="text-lg font-extrabold text-emerald-400 tabular-nums">
                      ₹{studioEarnings.adminPayroll.totalPayableInr.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3">
                    <div className="text-[11px] text-neutral-400">Total Gross Earned</div>
                    <div className="text-lg font-extrabold text-white tabular-nums">
                      ₹{studioEarnings.adminPayroll.totalGrossInr.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3">
                    <div className="text-[11px] text-neutral-400">Salaries Distributed</div>
                    <div className="text-lg font-extrabold text-sky-400 tabular-nums">
                      ₹{studioEarnings.adminPayroll.totalDistributedInr.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {studioEarnings.adminPayroll.creatorsEarnings.map((creatorRow) => (
                    <div
                      key={creatorRow.creatorId}
                      className="rounded-xl bg-[#0d0d14] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {creatorRow.creatorName}
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            @{creatorRow.creatorHandle}
                          </span>
                          <VerifiedBadge verified={creatorRow.isVerified} size="xs" />
                        </div>
                        <p className="text-[11px] text-neutral-400 tabular-nums">
                          {creatorRow.eligibleViews.toLocaleString()} clean views · Location:{' '}
                          <strong className="text-neutral-200">{creatorRow.primaryLocation}</strong>
                          {creatorRow.locationBreakdown.length > 0
                            ? ` (${creatorRow.locationBreakdown
                                .slice(0, 3)
                                .map((l) => `${l.location}: ${l.views}`)
                                .join(', ')})`
                            : ''}
                        </p>
                        <p className="text-[11px] text-neutral-400 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-sky-400 shrink-0" />
                          {creatorRow.hasBankAccount
                            ? `${creatorRow.bankName} · ${creatorRow.bankAccountMasked} (${creatorRow.ifscCode})`
                            : 'Bank account not linked yet'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-sm font-extrabold text-emerald-400">
                          ₹{creatorRow.netPayableInr.toFixed(2)} payable
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          Gross ₹{creatorRow.grossEarnedInr.toFixed(2)} · Paid ₹
                          {creatorRow.alreadyPaidInr.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Views & User Location Breakdown + RPM Rates */}
            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-sky-400" />
                    <span>Location-Based Earnings Calculator (Views × Region RPM)</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Earnings update automatically from your copyright-clean views and viewer/user location.
                  </p>
                </div>
                {loadingEarnings && (
                  <span className="text-[11px] text-neutral-400">Refreshing...</span>
                )}
              </div>

              {studioEarnings?.myEarnings.locationBreakdown.length ? (
                <div className="space-y-2">
                  {studioEarnings.myEarnings.locationBreakdown.map((loc) => (
                    <div
                      key={loc.location}
                      className="rounded-xl bg-[#0f0f15] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{loc.location}</span>
                        <span className="text-neutral-400 ml-2 tabular-nums">
                          {loc.views.toLocaleString()} views · ₹{loc.rpmInr} / 1,000 views
                        </span>
                      </div>
                      <span className="font-extrabold text-emerald-400 tabular-nums">
                        ₹{loc.earnedInr.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400 rounded-xl bg-[#0f0f15] border border-white/10 p-3.5">
                  No monetizable views recorded yet. Once viewers watch your copyright-clean videos or Shorts, location earnings will appear here.
                </p>
              )}

              {studioEarnings?.locationRpmRates && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  {studioEarnings.locationRpmRates.map((rate) => (
                    <div
                      key={rate.region}
                      className="rounded-xl bg-[#0f0f15] border border-white/10 p-2.5 text-[11px]"
                    >
                      <div className="text-neutral-400 truncate" title={rate.region}>
                        {rate.region}
                      </div>
                      <div className="font-extrabold text-white tabular-nums mt-0.5">
                        ₹{rate.rpmInr} / 1K views
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Creator Bank Account Setup for Payouts */}
            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-emerald-400" />
                    <span>Bank Account for Salary Payouts</span>
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Save your bank account so authorized Google Pay payouts distribute directly to your account.
                  </p>
                </div>
                {studioEarnings?.myEarnings.hasBankAccount && (
                  <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    Linked · {studioEarnings.myEarnings.bankAccountMasked}
                  </span>
                )}
              </div>

              <form onSubmit={(e) => void handleSaveBankDetails(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Account Holder Name</label>
                  <input
                    type="text"
                    required
                    value={bankHolderName}
                    onChange={(e) => setBankHolderName(e.target.value)}
                    placeholder="Full name on bank account"
                    className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#0f0f15] px-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Bank Name</label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. State Bank of India, HDFC"
                    className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#0f0f15] px-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">
                    Account Number (6–20 digits)
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder={
                      studioEarnings?.myEarnings.bankAccountMasked
                        ? `Current: ${studioEarnings.myEarnings.bankAccountMasked} (re-enter to update)`
                        : 'Enter bank account number'
                    }
                    className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#0f0f15] px-3 text-xs font-mono text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">IFSC / Routing Code</label>
                  <input
                    type="text"
                    required
                    value={bankIfscCode}
                    onChange={(e) => setBankIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#0f0f15] px-3 text-xs font-mono text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Optional UPI ID</label>
                  <input
                    type="text"
                    value={bankUpiId}
                    onChange={(e) => setBankUpiId(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#0f0f15] px-3 text-xs font-mono text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingBank}
                    className="w-full min-h-[40px] rounded-xl bg-white text-black hover:bg-neutral-200 disabled:opacity-50 text-xs font-extrabold cursor-pointer"
                  >
                    {savingBank ? 'Saving Bank Details...' : 'Save Bank Account'}
                  </button>
                </div>
              </form>

              {studioEarnings?.myPayoutHistory && studioEarnings.myPayoutHistory.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Your Salary Payout History
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {studioEarnings.myPayoutHistory.map((item) => (
                      <div
                        key={item.batchId}
                        className="rounded-xl bg-[#0f0f15] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            ₹{item.amountInr.toFixed(2)} · {item.bankName || 'Bank Account'} (
                            {item.bankAccountMasked || 'Pending'})
                          </p>
                          <p className="text-[11px] text-neutral-400 font-mono truncate">
                            GPay Ref: {item.googlePayAuthRef} · {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${
                            item.status === 'distributed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {item.status === 'distributed' ? 'Distributed' : 'Awaiting Bank'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Partner Milestone & Copyright Monetization */}
            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Creator Monetization & Partner Readiness
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Reach 1,000 real subscribers and keep uploads copyright-clean to maximize revenue.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenPaymentModal}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <BadgeCheck className="w-4 h-4" />
                  <span>
                    {user.isVerified || isSubscribedMember
                      ? 'Membership / Blue Tick Active'
                      : 'Get Blue Tick Verification'}
                  </span>
                </button>
              </div>

              <div className="space-y-2 rounded-xl bg-[#0f0f15] border border-white/10 p-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-neutral-300">Subscriber Milestone (1,000 goal)</span>
                  <span className="text-white tabular-nums">
                    {user.subscriberCount.toLocaleString()} / 1,000 ({subProgressPct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${subProgressPct}%` }}
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-white">Copyright & Ad Monetization Status</h3>
              {myVideos.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No uploaded videos yet. Clean uploads automatically show green monetization status here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myVideos.map((v) => {
                    const isFlagged = v.copyrightStatus === 'copyrighted';
                    return (
                      <div
                        key={v.id}
                        className="rounded-xl bg-[#0f0f15] border border-white/10 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{v.title}</p>
                          <p className="text-[11px] text-neutral-400 tabular-nums">
                            {v.isShort ? 'Short' : 'Video'} · {formatViews(v.views)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${
                            isFlagged ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {isFlagged ? (
                            <>
                              <ShieldAlert className="w-4 h-4" />
                              <span>Claimed</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Monetized</span>
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: COMMUNITY */}
        {activeTab === 'community' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-[#15151d] border border-white/10 p-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-white">Creator Community Posts</h3>
                <p className="text-xs text-neutral-400">
                  Share polls, quizzes, photo updates, and video announcements with subscribers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCreate('post')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Post</span>
              </button>
            </div>

            {myPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#15151d] p-10 text-center space-y-2">
                <MessageSquare className="w-9 h-9 text-neutral-500 mx-auto" />
                <p className="text-sm font-bold text-white">No community posts yet</p>
                <p className="text-xs text-neutral-400">
                  Create your first poll, quiz, or announcement post from Quick Create.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myPosts.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-2xl bg-[#15151d] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-neutral-400 capitalize">
                          {post.postType} post · {formatRelativeTime(post.createdAt)}
                        </p>
                        <p className="text-sm text-white whitespace-pre-wrap">{post.content}</p>
                      </div>
                      <button
                        type="button"
                        disabled={deletingPostId === post.id}
                        onClick={() => void handleDeletePost(post.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-red-600/10 hover:bg-red-600/20 border border-red-500/30 text-xs font-bold text-red-300 shrink-0 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="text-xs text-neutral-400 tabular-nums">
                      {post.likesCount} likes · {post.commentsCount} comments · {post.totalVotes} votes
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 6: QUICK CREATE */}
        {activeTab === 'create' && (
          <section className="rounded-2xl bg-[#15151d] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-red-400" />
              <div>
                <h3 className="text-base font-extrabold text-white">Studio Quick Create</h3>
                <p className="text-xs text-neutral-400">
                  Pick a format to record from camera or upload directly from your Android gallery.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onOpenCreate('video')}
                className="min-h-[88px] rounded-2xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-4 flex items-center gap-4 text-left transition cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-red-600/20 flex items-center justify-center shrink-0">
                  <Video className="w-6 h-6 text-red-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Upload Long Video</div>
                  <div className="text-xs text-neutral-400">Full HD video with thumbnail & category</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenCreate('short')}
                className="min-h-[88px] rounded-2xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-4 flex items-center gap-4 text-left transition cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                  <Zap className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Record or Upload Short</div>
                  <div className="text-xs text-neutral-400">60-second vertical Shorts camera studio</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenCreate('live')}
                className="min-h-[88px] rounded-2xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-4 flex items-center gap-4 text-left transition cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-rose-500/20 flex items-center justify-center shrink-0">
                  <Radio className="w-6 h-6 text-rose-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Start Live Broadcast</div>
                  <div className="text-xs text-neutral-400">Live camera feed with real-time viewer chat</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenCreate('post')}
                className="min-h-[88px] rounded-2xl bg-[#0f0f15] hover:bg-white/10 border border-white/10 p-4 flex items-center gap-4 text-left transition cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-sky-500/20 flex items-center justify-center shrink-0">
                  <SquarePen className="w-6 h-6 text-sky-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Create Community Post</div>
                  <div className="text-xs text-neutral-400">Text, photo, poll, or interactive quiz</div>
                </div>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Android Bottom Tab Bar for ZetFlix Studio */}
      <nav
        aria-label="ZetFlix Studio Tabs"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#111118]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-6 items-center"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-red-400' : 'text-neutral-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-semibold truncate max-w-full px-0.5">
                {t.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Edit Video Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl bg-[#15151d] border border-white/15 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Edit Upload Details</h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-neutral-300">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={140}
                className="w-full rounded-xl bg-[#0f0f15] border border-white/10 px-3.5 py-2.5 text-sm text-white outline-none focus:border-red-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-neutral-300">Description</label>
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                maxLength={2000}
                className="w-full rounded-xl bg-[#0f0f15] border border-white/10 px-3.5 py-2.5 text-sm text-white outline-none focus:border-red-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-300">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full rounded-xl bg-[#0f0f15] border border-white/10 px-3 py-2.5 text-xs text-white outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-300">Visibility</label>
                <select
                  value={editVisibility}
                  onChange={(e) =>
                    setEditVisibility(e.target.value as 'published' | 'unlisted' | 'private')
                  }
                  className="w-full rounded-xl bg-[#0f0f15] border border-white/10 px-3 py-2.5 text-xs text-white outline-none"
                >
                  <option value="published">Published</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-neutral-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Google Pay Salary Distribution Modal (Owner Admin inside Studio Earn) */}
      <GooglePayPayoutModal
        open={distributeModalOpen}
        title="Distribute Creator Salaries via Google Pay"
        subtitle="Review location-calculated salaries and authorize the total amount in Google Pay before funds are sent to creators' bank accounts."
        actionLabel="Distribute Salaries"
        creatorsEarnings={studioEarnings?.adminPayroll?.creatorsEarnings ?? []}
        paymentConfig={studioEarnings?.paymentConfig}
        submitting={distributingSalaries}
        onClose={() => setDistributeModalOpen(false)}
        onConfirm={handleConfirmDistributeSalaries}
      />
    </div>
  );
}
