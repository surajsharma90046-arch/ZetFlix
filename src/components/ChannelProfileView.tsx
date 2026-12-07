import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Camera,
  ChevronRight,
  Clock,
  Film,
  Globe,
  Lock,
  LogOut,
  Pencil,
  Play,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Trash2,
  Video,
  Zap,
} from 'lucide-react';
import type {
  AuthUser,
  ChannelProfile,
  LiveStreamItem,
  PostItem,
  UserSettings,
  VideoItem,
} from '../types';
import { api } from '../lib/api';
import { ZETFLIX_LOGO_URL } from '../lib/branding';
import { getDeviceMediaInfo, openDeviceImagePicker } from '../lib/deviceMedia';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';
import { BannerAdjustModal } from './BannerAdjustModal';
import {
  countBioWords,
  MAX_BIO_WORDS,
  sanitizeHolderHandle,
  slugifyHandleFromName,
  useProfileNameValidation,
} from '../lib/profileValidation';

interface ChannelProfileViewProps {
  channelId: string;
  currentUserId: string | null;
  currentUserEmail?: string;
  deviceMode?: UserSettings['interfaceMode'];
  hideBackButton?: boolean;
  showAccountActions?: boolean;
  refreshKey?: number;
  onBack: () => void;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onWatchStream: (stream: LiveStreamItem) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenSettings: () => void;
  onOpenCreate: (tab?: 'video' | 'short' | 'live' | 'post') => void;
  onOpenSwitchAccount?: () => void;
  onOpenPaymentModal?: () => void;
  onOpenStudio?: () => void;
  onLogout?: () => void;
  onUserUpdated?: (user: AuthUser) => void;
  onVideoMutated: () => void;
  onToast: (msg: string) => void;
}

export function ChannelProfileView({
  channelId,
  currentUserId,
  currentUserEmail,
  deviceMode,
  hideBackButton = false,
  showAccountActions = false,
  refreshKey = 0,
  onBack,
  onWatchVideo,
  onWatchShort,
  onWatchStream,
  onToggleSubscribe,
  onOpenSettings,
  onOpenCreate,
  onOpenSwitchAccount,
  onOpenPaymentModal,
  onOpenStudio,
  onLogout,
  onUserUpdated,
  onVideoMutated,
  onToast,
}: ChannelProfileViewProps) {
  const [channel, setChannel] = useState<ChannelProfile | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [streams, setStreams] = useState<LiveStreamItem[]>([]);
  const [tab, setTab] = useState<'home' | 'shorts' | 'videos' | 'posts' | 'about'>('home');
  const [loading, setLoading] = useState(true);

  const [editingProfile, setEditingProfile] = useState(false);
  const {
    name: editName,
    setName: setEditName,
    nameError,
    isUniqueNameEntered,
    suggestions: holderSuggestions,
  } = useProfileNameValidation(channel?.name ?? '', currentUserId ?? undefined);
  const [editHandle, setEditHandle] = useState('');
  const [editBio, setEditBio] = useState('');
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState<'avatar' | 'banner' | null>(null);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const deviceMediaInfo = getDeviceMediaInfo(deviceMode);

  const loadChannel = async () => {
    setLoading(true);
    try {
      const res = await api.getChannelDetail(channelId);
      setChannel(res.channel);
      setVideos(res.videos);
      setPosts(res.posts);
      setStreams(res.streams);
      setEditName(res.channel.name);
      setEditHandle(sanitizeHolderHandle(res.channel.handle) || res.channel.handle.replace(/@+/g, ''));
      setEditBio(res.channel.bio);
      setHandleManuallyEdited(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load channel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('home');
    setEditingProfile(false);
    setHandleManuallyEdited(false);
    setChannel((prev) => (prev?.id === channelId ? prev : null));
  }, [channelId]);

  useEffect(() => {
    loadChannel();
  }, [channelId, currentUserId, refreshKey]);

  const handleToggleVisibility = async (video: VideoItem) => {
    const nextVis = video.visibility === 'published' ? 'private' : 'published';
    try {
      const res = await api.updateVideo(video.id, { visibility: nextVis });
      setVideos((prev) => prev.map((v) => (v.id === video.id ? res.video : v)));
      onVideoMutated();
      onToast(nextVis === 'published' ? 'Video published publicly' : 'Video set to private');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update visibility');
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      await api.deleteVideo(videoId);
      setVideos((prev) => prev.filter((v) => v.id !== videoId));
      onVideoMutated();
      onToast('Video deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete video');
    }
  };

  const handleSaveQuickProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameError) {
      onToast('Please enter a unique Profile Name before saving');
      return;
    }
    const cleanHandle = sanitizeHolderHandle(editHandle);
    if (!cleanHandle) {
      onToast('Please enter a valid Holder Name');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        name: editName,
        handle: cleanHandle,
        bio: editBio,
      });
      onUserUpdated?.(res.user);
      setEditingProfile(false);
      await loadChannel();
      onToast('Profile updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChannelImageSelected = async (file: File, target: 'avatar' | 'banner') => {
    setUploadingMedia(target);
    try {
      const uploaded = await api.uploadFile(file);
      const res = await api.updateProfile(
        target === 'avatar' ? { avatarUrl: uploaded.url } : { bannerUrl: uploaded.url }
      );
      setChannel((prev) =>
        prev
          ? {
              ...prev,
              avatarUrl: res.user.avatarUrl,
              bannerUrl: res.user.bannerUrl,
            }
          : prev
      );
      onUserUpdated?.(res.user);
      onToast(target === 'avatar' ? 'Profile photo updated' : 'Channel banner updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update image');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleSubscribeClick = async () => {
    await onToggleSubscribe(channelId);
    loadChannel();
  };

  if (loading && !channel) {
    return <div className="py-16 text-center text-sm text-neutral-400">Loading channel...</div>;
  }

  if (!channel) {
    return (
      <>
        <div className="py-12 text-center">
          <p className="text-sm text-neutral-300">Channel not found.</p>
        </div>
        <BannerAdjustModal
          file={pendingBannerFile}
          saving={uploadingMedia === 'banner'}
          onCancel={() => setPendingBannerFile(null)}
          onConfirm={async (adjustedFile) => {
            await handleChannelImageSelected(adjustedFile, 'banner');
            setPendingBannerFile(null);
          }}
        />
      </>
    );
  }

  const isOwner = currentUserId === channel.id;
  const standardVideos = videos.filter((v) => !v.isShort);
  const shortVideos = videos.filter((v) => v.isShort);
  const liveNow = streams.filter((s) => s.isLive);

  const renderShortCard = (s: VideoItem, keyPrefix = 'short') => {
    const useVideoFrame = !s.thumbnailUrl || s.thumbnailUrl.startsWith('/api/artwork/');
    return (
      <div key={`${keyPrefix}_${s.id}`} className="space-y-2">
        <div
          onClick={() => onWatchShort(s)}
          className="relative aspect-[9/15] rounded-xl overflow-hidden bg-[#181818] cursor-pointer group border border-white/10"
        >
          {useVideoFrame ? (
            <video
              src={`${s.videoUrl}#t=0.4`}
              muted
              playsInline
              preload="metadata"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          ) : (
            <MediaImage
              src={s.thumbnailUrl}
              alt={s.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          )}
          {s.visibility !== 'published' && (
            <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-amber-300 text-[10px] font-bold uppercase">
              {s.visibility}
            </span>
          )}
          <div className="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center">
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 to-transparent">
            <h4 className="text-xs font-semibold text-white line-clamp-2">{s.title}</h4>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <p className="text-[11px] text-neutral-300 tabular-nums">
                {formatViews(s.views)}
              </p>
              {isOwner && (
                s.copyrightStatus === 'copyrighted' ? (
                  <span className="px-1.5 py-0.2 rounded bg-red-600/30 text-red-300 border border-red-500/40 text-[9px] font-bold">
                    Copyrighted
                  </span>
                ) : s.copyrightStatus === 'checking' ? (
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[9px] font-bold animate-pulse">
                    Checking (~10s)
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold">
                    No Copyright
                  </span>
                )
              )}
            </div>
          </div>
        </div>
        {isOwner && (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => handleToggleVisibility(s)}
              className="px-2 py-1 rounded bg-[#272727] text-[11px] text-neutral-200 cursor-pointer"
            >
              {s.visibility === 'published' ? 'Public' : 'Private'}
            </button>
            <button
              type="button"
              onClick={() => handleDeleteVideo(s.id)}
              className="p-1 rounded bg-[#272727] text-red-400 cursor-pointer"
              aria-label="Delete short"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderVideoCard = (v: VideoItem, keyPrefix = 'vid') => {
    const useVideoFrame = !v.thumbnailUrl || v.thumbnailUrl.startsWith('/api/artwork/');
    return (
      <article key={`${keyPrefix}_${v.id}`} className="group flex flex-col gap-2.5">
        <div
          onClick={() => onWatchVideo(v)}
          className="relative aspect-video rounded-xl overflow-hidden bg-[#181818] cursor-pointer"
        >
          {useVideoFrame ? (
            <video
              src={`${v.videoUrl}#t=0.5`}
              muted
              playsInline
              preload="metadata"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
            />
          ) : (
            <MediaImage
              src={v.thumbnailUrl}
              alt={v.title}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
            />
          )}
          <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
            {v.duration}
          </span>
          {v.visibility !== 'published' && (
            <span className="absolute top-2 left-2 bg-black/80 text-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded uppercase">
              {v.visibility}
            </span>
          )}
        </div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onWatchVideo(v)}>
            <h3 className="text-sm font-semibold text-white line-clamp-2">{v.title}</h3>
            <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
              {formatViews(v.views)} · {formatRelativeTime(v.createdAt)}
            </p>
            {isOwner && (
              <div className="mt-1">
                {v.copyrightStatus === 'copyrighted' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 text-red-300 text-[10px] font-bold">
                    <ShieldAlert className="w-3 h-3 text-red-400" />
                    <span>Copyright Claim · No Monetization</span>
                  </span>
                ) : v.copyrightStatus === 'checking' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold animate-pulse">
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>Checking Copyright (~10s)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>No Copyright · Monetized</span>
                  </span>
                )}
              </div>
            )}
          </div>
          {isOwner && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleVisibility(v)}
                title={v.visibility === 'published' ? 'Make private' : 'Publish publicly'}
                className="p-1.5 rounded-lg bg-[#272727] hover:bg-[#383838] text-neutral-200 cursor-pointer"
              >
                {v.visibility === 'published' ? (
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteVideo(v.id)}
                title="Delete video"
                className="p-1.5 rounded-lg bg-[#272727] hover:bg-red-600/30 text-neutral-300 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-6xl space-y-5">
      {!hideBackButton && (
        <button
          type="button"
          onClick={onBack}
          className="hidden md:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      )}

      {isOwner && (
        <>
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) setPendingBannerFile(file);
            }}
            className="hidden"
          />
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleChannelImageSelected(file, 'avatar');
            }}
            className="hidden"
          />
        </>
      )}

      {/* Compact YouTube-Proportion Channel Banner (Solid black unless uploaded) */}
      <div className="relative h-24 sm:h-32 md:h-36 rounded-xl sm:rounded-2xl overflow-hidden bg-black border border-white/10 group">
        {channel.bannerUrl ? (
          <MediaImage
            src={channel.bannerUrl}
            alt={`${channel.name} banner`}
            fallbackType="banner"
            className="w-full h-full object-cover"
          />
        ) : null}
        {isOwner && (
          <button
            type="button"
            disabled={uploadingMedia === 'banner'}
            onClick={() => openDeviceImagePicker(bannerInputRef.current, deviceMode)}
            title={`Change Banner (${deviceMediaInfo.pickerHint})`}
            className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-xs font-semibold text-white flex items-center gap-1.5 border border-white/15 cursor-pointer disabled:opacity-60"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{uploadingMedia === 'banner' ? 'Updating...' : 'Change Banner'}</span>
          </button>
        )}
      </div>

      {/* Channel Identity Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0">
            <div
              onClick={
                isOwner
                  ? () => openDeviceImagePicker(avatarInputRef.current, deviceMode)
                  : undefined
              }
              title={isOwner ? `Change Photo (${deviceMediaInfo.pickerHint})` : undefined}
              className={`w-full h-full rounded-full overflow-hidden border-2 border-white/15 ${
                isOwner ? 'cursor-pointer hover:opacity-90' : ''
              }`}
            >
              <MediaImage
                src={channel.avatarUrl}
                alt={channel.name}
                fallbackType="avatar"
                className="w-full h-full object-cover"
              />
            </div>
            {isOwner && (
              <button
                type="button"
                disabled={uploadingMedia === 'avatar'}
                onClick={() => openDeviceImagePicker(avatarInputRef.current, deviceMode)}
                aria-label={`Change profile photo (${deviceMediaInfo.pickerHint})`}
                title={`Change Photo (${deviceMediaInfo.pickerHint})`}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#222222] hover:bg-[#333333] border border-white/25 text-white flex items-center justify-center shadow-lg cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">
                {channel.name}
              </h1>
              <VerifiedBadge verified={channel.isVerified} size="md" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-400 mt-0.5 tabular-nums">
              @{sanitizeHolderHandle(channel.handle) || channel.handle.replace(/@+/g, '')} · {formatSubscribers(channel.subscriberCount)} ·{' '}
              {videos.length} uploads
            </p>
            {channel.bio ? (
              <p className="text-xs text-neutral-300 mt-1.5 max-w-2xl line-clamp-2">
                {channel.bio}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isOwner ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingProfile((v) => {
                    const next = !v;
                    if (next) {
                      setEditName(channel.name);
                      setEditHandle(sanitizeHolderHandle(channel.handle) || channel.handle.replace(/@+/g, ''));
                      setEditBio(channel.bio);
                      setHandleManuallyEdited(false);
                    }
                    return next;
                  });
                }}
                className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editingProfile ? 'Close Editor' : 'Edit Profile'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSubscribeClick}
              className={`px-5 py-2.5 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                channel.isSubscribed
                  ? 'bg-[#272727] text-white hover:bg-[#383838]'
                  : 'bg-white text-black hover:bg-neutral-200'
              }`}
            >
              {channel.isSubscribed ? 'Subscribed' : 'Subscribe'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Edit Profile Form for Owner */}
      {isOwner && editingProfile && (
        <form
          onSubmit={handleSaveQuickProfile}
          className="p-5 rounded-2xl bg-[#181818] border border-white/10 space-y-4"
        >
          <div className="flex flex-wrap items-center gap-2.5 pb-3 border-b border-white/10">
            <button
              type="button"
              disabled={uploadingMedia === 'avatar'}
              onClick={() => openDeviceImagePicker(avatarInputRef.current, deviceMode)}
              className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              <span>{uploadingMedia === 'avatar' ? 'Uploading Photo...' : 'Change Photo'}</span>
            </button>
            <button
              type="button"
              disabled={uploadingMedia === 'banner'}
              onClick={() => openDeviceImagePicker(bannerInputRef.current, deviceMode)}
              className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-400" />
              <span>{uploadingMedia === 'banner' ? 'Uploading Banner...' : 'Change Banner'}</span>
            </button>
            <span className="text-[11px] text-neutral-400 ml-auto">
              {deviceMediaInfo.pickerHint}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Profile Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => {
                  const next = e.target.value;
                  setEditName(next);
                  if (!handleManuallyEdited) {
                    const derived = slugifyHandleFromName(next);
                    if (derived) setEditHandle(derived);
                  }
                }}
                className={`w-full px-3.5 py-2 rounded-lg border text-sm outline-none transition-colors ${
                  nameError
                    ? 'bg-[#0f0f0f] border-red-500 text-white focus:border-red-500'
                    : isUniqueNameEntered
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-100 focus:border-emerald-400'
                      : 'bg-[#0f0f0f] border-white/10 text-white focus:border-white/40'
                }`}
              />
              {nameError && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/40 px-3 py-1.5 rounded-lg">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                  <span>{nameError}</span>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Holder Name <span className="text-red-400">*</span>
              </label>
              <div className="flex items-center bg-[#0f0f0f] border border-white/10 rounded-lg overflow-hidden focus-within:border-white/40">
                <span className="px-3 py-2 bg-[#1a1a1f] border-r border-white/10 text-neutral-300 text-sm font-mono select-none shrink-0">
                  @
                </span>
                <input
                  type="text"
                  required
                  value={editHandle.replace(/@+/g, '')}
                  onChange={(e) => {
                    setHandleManuallyEdited(true);
                    setEditHandle(sanitizeHolderHandle(e.target.value));
                  }}
                  className="flex-1 bg-transparent py-2 px-2.5 text-sm text-white outline-none font-mono"
                />
              </div>
              {holderSuggestions.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-sky-400" />
                    <span>Smart Holder Name Suggestions (1-tap to pick):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {holderSuggestions.map((sug) => {
                      const cleanSug = sanitizeHolderHandle(sug);
                      if (!cleanSug) return null;
                      return (
                        <button
                          key={cleanSug}
                          type="button"
                          onClick={() => {
                            setHandleManuallyEdited(true);
                            setEditHandle(cleanSug);
                          }}
                          className="px-2 py-0.5 rounded-md bg-[#272727] hover:bg-[#383838] border border-white/10 hover:border-sky-400/40 text-[11px] text-sky-300 font-mono transition-colors cursor-pointer"
                        >
                          @{cleanSug}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-neutral-300">
                Channel Bio
              </label>
              <span className="text-[11px] text-neutral-400 tabular-nums">
                {countBioWords(editBio).toLocaleString()} / {MAX_BIO_WORDS.toLocaleString()} words
              </span>
            </div>
            <textarea
              rows={3}
              value={editBio}
              onChange={(e) => {
                const next = e.target.value;
                if (countBioWords(next) <= MAX_BIO_WORDS || next.length <= editBio.length) {
                  setEditBio(next);
                } else {
                  onToast(`Bio limit is ${MAX_BIO_WORDS.toLocaleString()} words`);
                }
              }}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none resize-y focus:border-white/40"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="px-4 py-2 rounded-full bg-[#272727] text-xs font-semibold text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile || Boolean(nameError)}
              className={`px-5 py-2 rounded-full disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold cursor-pointer transition-colors ${
                isUniqueNameEntered
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-white hover:bg-neutral-200 text-black'
              }`}
            >
              {savingProfile ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      )}

      {/* Active Live Stream Banner on Channel */}
      {liveNow.length > 0 && (
        <div
          onClick={() => onWatchStream(liveNow[0])}
          className="p-4 rounded-xl bg-red-600/10 border border-red-500/30 flex items-center justify-between gap-4 cursor-pointer hover:bg-red-600/15"
        >
          <div>
            <div className="text-xs font-bold text-red-400">LIVE NOW</div>
            <div className="text-sm font-bold text-white mt-0.5">{liveNow[0].title}</div>
          </div>
          <span className="px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold shrink-0">
            Watch Live
          </span>
        </div>
      )}

      {/* Channel Tabs: Home, Shorts, Videos, Posts, About */}
      <div className="flex items-center gap-5 sm:gap-7 border-b border-white/10 overflow-x-auto no-scrollbar">
        {[
          { id: 'home', label: 'Home' },
          { id: 'shorts', label: `Shorts (${shortVideos.length})` },
          { id: 'videos', label: `Videos (${standardVideos.length})` },
          { id: 'posts', label: `Posts (${posts.length})` },
          { id: 'about', label: 'About' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'border-white text-white'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* HOME TAB: Shows Shorts + Videos + Posts together */}
      {tab === 'home' && (
        <div className="space-y-8">
          {shortVideos.length === 0 && standardVideos.length === 0 && posts.length === 0 ? (
            <div className="py-10 px-6 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-4">
              <Video className="w-10 h-10 text-neutral-500 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">0 Shorts · 0 Videos · 0 Posts</p>
                <p className="text-xs text-neutral-400">No uploads or posts on this channel yet.</p>
              </div>
              {isOwner && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenCreate('short')}
                    className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>New Shorts Uploaded</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreate('video')}
                    className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>New Video Uploaded</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreate('post')}
                    className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <SquarePen className="w-3.5 h-3.5" />
                    <span>New Post Uploaded</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-red-500 fill-current" />
                    <span>Shorts ({shortVideos.length})</span>
                  </h2>
                  {shortVideos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('shorts')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({shortVideos.length})
                    </button>
                  )}
                </div>
                {shortVideos.length === 0 ? (
                  <div className="py-6 px-4 rounded-xl bg-[#181818] border border-white/10 text-center space-y-2.5">
                    <p className="text-xs font-semibold text-neutral-300">0 Shorts</p>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onOpenCreate('short')}
                        className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>New Shorts Uploaded</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                      {shortVideos.map((s) => renderShortCard(s, 'home_short'))}
                    </div>
                    {isOwner && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCreate('short')}
                          className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>New Shorts Uploaded</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Video className="w-4 h-4 text-neutral-300" />
                    <span>Videos ({standardVideos.length})</span>
                  </h2>
                  {standardVideos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('videos')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({standardVideos.length})
                    </button>
                  )}
                </div>
                {standardVideos.length === 0 ? (
                  <div className="py-6 px-4 rounded-xl bg-[#181818] border border-white/10 text-center space-y-2.5">
                    <p className="text-xs font-semibold text-neutral-300">0 Videos</p>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onOpenCreate('video')}
                        className="px-4 py-2 rounded-full bg-white hover:bg-neutral-200 text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>New Video Uploaded</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {standardVideos.map((v) => renderVideoCard(v, 'home_vid'))}
                    </div>
                    {isOwner && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCreate('video')}
                          className="px-4 py-2 rounded-full bg-white hover:bg-neutral-200 text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>New Video Uploaded</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">Posts ({posts.length})</h2>
                  {posts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('posts')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({posts.length})
                    </button>
                  )}
                </div>
                {posts.length === 0 ? (
                  <div className="py-6 px-4 rounded-xl bg-[#181818] border border-white/10 text-center space-y-2.5">
                    <p className="text-xs font-semibold text-neutral-300">0 Posts</p>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onOpenCreate('post')}
                        className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SquarePen className="w-3.5 h-3.5" />
                        <span>New Post Uploaded</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="space-y-3 max-w-2xl">
                      {posts.slice(0, 3).map((p) => (
                        <div
                          key={`home_post_${p.id}`}
                          className="p-4 rounded-xl bg-[#181818] border border-white/10 space-y-2"
                        >
                          <div className="text-xs text-neutral-400">
                            {p.postType.toUpperCase()} · {formatRelativeTime(p.createdAt)}
                          </div>
                          <p className="text-sm text-white whitespace-pre-wrap">{p.content}</p>
                          {p.imageUrl && (
                            <MediaImage
                              src={p.imageUrl}
                              alt="Post media"
                              className="rounded-lg max-h-72 object-cover"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                    {isOwner && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCreate('post')}
                          className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <SquarePen className="w-3.5 h-3.5" />
                          <span>New Post Uploaded</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {tab === 'shorts' && (
        shortVideos.length === 0 ? (
          <div className="py-10 px-6 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-3">
            <Film className="w-9 h-9 text-neutral-500 mx-auto" />
            <p className="text-sm font-semibold text-white">0 Shorts</p>
            {isOwner && (
              <button
                type="button"
                onClick={() => onOpenCreate('short')}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span>New Shorts Uploaded</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {shortVideos.map((s) => renderShortCard(s, 'tab_short'))}
            </div>
            {isOwner && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenCreate('short')}
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>New Shorts Uploaded</span>
                </button>
              </div>
            )}
          </div>
        )
      )}

      {tab === 'videos' && (
        standardVideos.length === 0 ? (
          <div className="py-10 px-6 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-3">
            <Video className="w-9 h-9 text-neutral-500 mx-auto" />
            <p className="text-sm font-semibold text-white">0 Videos</p>
            {isOwner && (
              <button
                type="button"
                onClick={() => onOpenCreate('video')}
                className="px-5 py-2 rounded-full bg-white hover:bg-neutral-200 text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>New Video Uploaded</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {standardVideos.map((v) => renderVideoCard(v, 'tab_vid'))}
            </div>
            {isOwner && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenCreate('video')}
                  className="px-5 py-2 rounded-full bg-white hover:bg-neutral-200 text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>New Video Uploaded</span>
                </button>
              </div>
            )}
          </div>
        )
      )}

      {tab === 'posts' && (
        posts.length === 0 ? (
          <div className="py-10 px-6 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-3">
            <SquarePen className="w-9 h-9 text-neutral-500 mx-auto" />
            <p className="text-sm font-semibold text-white">0 Posts</p>
            {isOwner && (
              <button
                type="button"
                onClick={() => onOpenCreate('post')}
                className="px-5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SquarePen className="w-3.5 h-3.5" />
                <span>New Post Uploaded</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4 max-w-2xl">
            <div className="space-y-3">
              {posts.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl bg-[#181818] border border-white/10 space-y-2"
                >
                  <div className="text-xs text-neutral-400">
                    {p.postType.toUpperCase()} · {formatRelativeTime(p.createdAt)}
                  </div>
                  <p className="text-sm text-white whitespace-pre-wrap">{p.content}</p>
                  {p.imageUrl && (
                    <MediaImage
                      src={p.imageUrl}
                      alt="Post media"
                      className="rounded-lg max-h-72 object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
            {isOwner && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenCreate('post')}
                  className="px-5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SquarePen className="w-3.5 h-3.5" />
                  <span>New Post Uploaded</span>
                </button>
              </div>
            )}
          </div>
        )
      )}

      {tab === 'about' && (
        <div className="max-w-2xl p-5 rounded-2xl bg-[#181818] border border-white/10 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white mb-1">Description</h2>
            <p className="text-sm text-neutral-300 whitespace-pre-wrap min-h-[1.25rem]">
              {channel.bio}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10 text-xs">
            <div>
              <div className="text-neutral-400">Subscribers</div>
              <div className="text-base font-bold text-white mt-0.5 tabular-nums">
                {channel.subscriberCount.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-neutral-400">Total Views</div>
              <div className="text-base font-bold text-white mt-0.5 tabular-nums">
                {channel.totalViews.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-neutral-400">Joined</div>
              <div className="text-base font-bold text-white mt-0.5">
                {new Date(channel.createdAt).toLocaleDateString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAccountActions && isOwner && (onOpenPaymentModal || onOpenStudio || onOpenSwitchAccount || onLogout) && (
        <section className="rounded-2xl bg-[#181818] border border-white/10 divide-y divide-white/10 overflow-hidden">
          {onOpenPaymentModal && (
            <button
              type="button"
              onClick={onOpenPaymentModal}
              className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer bg-gradient-to-r from-sky-500/10 via-transparent to-transparent"
            >
              <div>
                <div className="flex items-center gap-3 text-sm font-bold text-sky-300">
                  <BadgeCheck className="w-4 h-4 text-sky-400" />
                  <span>Buy Membership / Get Blue Tick</span>
                </div>
                <p className="text-xs text-neutral-400 mt-0.5 pl-7">
                  {channel.isVerified ? 'Blue Tick Unlocked · Active Member' : 'Instant QR / Auto-Pay Scanner'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-sky-400 shrink-0" />
            </button>
          )}
          {onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer bg-gradient-to-r from-red-600/10 via-transparent to-transparent"
            >
              <div>
                <div className="flex items-center gap-3 text-sm font-bold text-white">
                  <img
                    src={ZETFLIX_LOGO_URL}
                    alt="ZetFlix Studio"
                    className="w-4 h-4 rounded object-cover shrink-0"
                  />
                  <span>ZetFlix Studio</span>
                </div>
                <p className="text-xs text-neutral-400 mt-0.5 pl-7">
                  Manage videos, Shorts, analytics & earnings
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-red-400 shrink-0" />
            </button>
          )}
          {onOpenSwitchAccount && (
            <button
              type="button"
              onClick={onOpenSwitchAccount}
              className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-3 text-sm font-semibold text-white">
                  <ArrowLeftRight className="w-4 h-4 text-sky-400" />
                  <span>Switch account</span>
                </div>
                <p className="text-xs text-neutral-400 mt-0.5 pl-7">
                  Create or switch accounts under {currentUserEmail || 'your Gmail'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-red-400">
                <LogOut className="w-4 h-4" />
                <span>Logout (Sign in with another Gmail)</span>
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
            </button>
          )}
        </section>
      )}
    </div>
  );
}
