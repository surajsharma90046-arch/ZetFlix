import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Camera,
  ChevronRight,
  Clock,
  CreditCard,
  Film,
  Globe,
  Lock,
  LogOut,
  Play,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import type { AuthUser, HistoryItem, UserSettings, VideoItem } from '../types';
import type { AccountPanelType } from './AccountPanelsModal';
import { api } from '../lib/api';
import { ZETFLIX_LOGO_URL } from '../lib/branding';
import { getDeviceMediaInfo, openDeviceImagePicker } from '../lib/deviceMedia';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';
import { BannerAdjustModal } from './BannerAdjustModal';
import { PWAInstallButton } from './PWAInstallButton';
import { getSubscriptionRemainingDays, hasActiveSubscription } from '../lib/subscription';
import {
  countBioWords,
  MAX_BIO_WORDS,
  sanitizeHolderHandle,
  slugifyHandleFromName,
  useProfileNameValidation,
} from '../lib/profileValidation';

interface AccountViewProps {
  user: AuthUser | null;
  activeSettings: UserSettings;
  myVideos: VideoItem[];
  onOpenAuth: () => void;
  onOpenSwitchAccount?: () => void;
  onLogout: () => void;
  onOpenCreate: (tab?: 'video' | 'short' | 'live' | 'post') => void;
  onOpenSettings: () => void;
  onOpenStudio?: () => void;
  onOpenPanel: (panel: AccountPanelType) => void;
  onOpenChannel: (channelId: string) => void;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onUserUpdated: (user: AuthUser) => void;
  onToast: (msg: string) => void;
}

export function AccountView({
  user,
  activeSettings,
  myVideos,
  onOpenAuth,
  onOpenSwitchAccount,
  onLogout,
  onOpenCreate,
  onOpenSettings,
  onOpenStudio,
  onOpenPanel,
  onOpenChannel,
  onWatchVideo,
  onWatchShort,
  onUserUpdated,
  onToast,
}: AccountViewProps) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [uploadsTab, setUploadsTab] = useState<'shorts' | 'videos'>('shorts');
  const [editingProfile, setEditingProfile] = useState(false);
  const {
    name,
    setName,
    nameError,
    isUniqueNameEntered,
    suggestions: holderSuggestions,
  } = useProfileNameValidation(user?.name ?? '', user?.id);
  const [handle, setHandle] = useState(sanitizeHolderHandle(user?.handle ?? ''));
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [bio, setBio] = useState(user?.bio ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHandle(sanitizeHolderHandle(user.handle) || user.handle.replace(/@+/g, ''));
    setBio(user.bio);
    setHandleManuallyEdited(false);
    api
      .getHistory()
      .then((res) => setHistory(res.history))
      .catch(() => setHistory([]));
  }, [user?.id, user?.handle, user?.bio]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="py-12 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <img
            src={ZETFLIX_LOGO_URL}
            alt="ZetFlix logo"
            className="w-14 h-14 rounded-2xl object-cover mx-auto mb-3 shadow-lg shadow-red-600/20"
          />
          <h1 className="text-xl font-bold text-white">Your ZetFlix Profile</h1>
          <p className="text-sm text-neutral-400 mt-1.5 mb-6">
            Login with your Gmail and password to receive your starter account, then edit your name, @handle, and channel profile right here.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold text-sm cursor-pointer"
            >
              Login with Gmail & Password
            </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-5 py-2.5 rounded-full bg-[#272727] hover:bg-[#383838] text-white font-semibold text-sm cursor-pointer"
              >
                Open Settings
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </div>
      );
  }

  const handleSaveQuickProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameError) {
      onToast('Please enter a unique Profile Name before saving');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, handle, bio });
      onUserUpdated(res.user);
      setEditingProfile(false);
      onToast('Account profile updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveHistory = async (videoId: string) => {
    try {
      await api.removeHistoryItem(videoId);
      setHistory((prev) => prev.filter((h) => h.video.id !== videoId));
    } catch {
      onToast('Could not remove history item');
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.clearHistory();
      setHistory([]);
      onToast('Watch history cleared');
    } catch {
      onToast('Could not clear history');
    }
  };

  const myShorts = myVideos.filter((v) => v.isShort);
  const myLongVideos = myVideos.filter((v) => !v.isShort);

  return (
    <div className="max-w-5xl space-y-8">
      {/* Profile Summary Card */}
      <div className="p-6 rounded-2xl bg-[#181818] border border-white/10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border border-white/15 shrink-0">
              <MediaImage
                src={user.avatarUrl}
                alt={user.name}
                fallbackType="avatar"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">
                  {user.name}
                </h1>
                <VerifiedBadge verified={user.isVerified} size="md" showLabel />
              </div>
              <p className="text-xs sm:text-sm text-neutral-400 mt-1 tabular-nums">
                @{sanitizeHolderHandle(user.handle) || user.handle.replace(/@+/g, '')} · {formatSubscribers(user.subscriberCount)} · {myVideos.length} uploads
              </p>
              {user.bio ? (
                <p className="text-xs text-neutral-300 mt-2 line-clamp-2 max-w-xl">{user.bio}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:ml-auto">
            <button
              type="button"
              onClick={() => setEditingProfile((v) => !v)}
              className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {editingProfile ? 'Close Editor' : 'Edit Profile'}
            </button>
            <button
              type="button"
              onClick={() => onOpenChannel(user.id)}
              className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              View Account
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenStudio) {
                  onOpenStudio();
                } else {
                  onOpenCreate('video');
                }
              }}
              className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shadow-md shadow-red-600/30"
            >
              <Film className="w-3.5 h-3.5" />
              <span>ZetFlix Studio</span>
            </button>
          </div>
        </div>

        {/* Inline Edit Profile Form (available AFTER logging in) */}
        {editingProfile && (
          <form
            onSubmit={handleSaveQuickProfile}
            className="pt-5 border-t border-white/10 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Profile Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!handleManuallyEdited) {
                      const derived = slugifyHandleFromName(next);
                      if (derived) setHandle(derived);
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
                    value={handle.replace(/@+/g, '')}
                    onChange={(e) => {
                      setHandleManuallyEdited(true);
                      setHandle(sanitizeHolderHandle(e.target.value));
                    }}
                    className="flex-1 bg-transparent py-2 px-2.5 text-sm text-white outline-none font-mono"
                  />
                </div>
                {holderSuggestions.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-sky-400" />
                      <span>Holder Name suggestions (1-tap):</span>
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
                              setHandle(cleanSug);
                            }}
                            className="px-2.5 py-0.5 rounded-full bg-[#202026] hover:bg-sky-500/20 hover:text-sky-300 border border-white/10 text-xs font-mono text-neutral-300 transition-colors cursor-pointer"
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
                  {countBioWords(bio).toLocaleString()} / {MAX_BIO_WORDS.toLocaleString()} words
                </span>
              </div>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => {
                  const next = e.target.value;
                  if (countBioWords(next) <= MAX_BIO_WORDS || next.length <= bio.length) {
                    setBio(next);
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
                onClick={onOpenSettings}
                className="px-4 py-2 rounded-full bg-[#272727] text-xs font-semibold text-white cursor-pointer"
              >
                Avatar & Banner in Settings
              </button>
              <button
                type="submit"
                disabled={saving || Boolean(nameError)}
                title={nameError ? 'Please enter a unique Profile Name before saving' : undefined}
                className={`px-5 py-2 rounded-full disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold cursor-pointer shadow-lg transition-colors ${
                  isUniqueNameEntered
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-white hover:bg-neutral-200 text-black'
                }`}
              >
                {saving ? 'Publishing...' : 'Publish'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Your Uploaded Shorts & Videos directly in Account */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUploadsTab('shorts')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                uploadsTab === 'shorts'
                  ? 'bg-white text-black'
                  : 'bg-[#202020] text-neutral-300 hover:bg-[#2a2a2a]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Your Shorts ({myShorts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setUploadsTab('videos')}
              className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                uploadsTab === 'videos'
                  ? 'bg-white text-black'
                  : 'bg-[#202020] text-neutral-300 hover:bg-[#2a2a2a]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Your Videos ({myLongVideos.length})</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenCreate(uploadsTab === 'shorts' ? 'short' : 'video')}
            className="px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
        </div>

        {uploadsTab === 'shorts' ? (
          myShorts.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-2.5">
              <Film className="w-8 h-8 text-neutral-500 mx-auto" />
              <p className="text-sm font-semibold text-white">0 Shorts</p>
              <button
                type="button"
                onClick={() => onOpenCreate('short')}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                New Shorts Uploaded
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {myShorts.map((s) => {
                  const useVideoFrame = !s.thumbnailUrl || s.thumbnailUrl.startsWith('/api/artwork/');
                  return (
                    <article
                      key={s.id}
                      onClick={() => onWatchShort(s)}
                      className="group cursor-pointer flex flex-col gap-2"
                    >
                      <div className="relative aspect-[9/15] rounded-xl overflow-hidden bg-black border border-white/10">
                        {useVideoFrame ? (
                          <video
                            src={`${s.videoUrl}#t=0.4`}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <MediaImage
                            src={s.thumbnailUrl}
                            alt={s.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        )}
                        {s.visibility !== 'published' && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-amber-300 text-[10px] font-bold uppercase">
                            {s.visibility}
                          </span>
                        )}
                        <div className="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </span>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 via-black/45 to-transparent">
                          <h3 className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                            {s.title}
                          </h3>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <p className="text-[11px] text-neutral-300 tabular-nums">
                              {formatViews(s.views)}
                            </p>
                            {s.copyrightStatus === 'copyrighted' ? (
                              <span className="px-1.5 py-0.2 rounded bg-red-600/30 text-red-300 border border-red-500/40 text-[9px] font-bold">
                                Copyrighted
                              </span>
                            ) : s.copyrightStatus === 'checking' ? (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[9px] font-bold animate-pulse">
                                Checking (~10s)
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold">
                                No Copyright · Monetized
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenCreate('short')}
                  className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>New Shorts Uploaded</span>
                </button>
              </div>
            </div>
          )
        ) : myLongVideos.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-2.5">
            <Video className="w-8 h-8 text-neutral-500 mx-auto" />
            <p className="text-sm font-semibold text-white">0 Videos</p>
            <button
              type="button"
              onClick={() => onOpenCreate('video')}
              className="px-4 py-2 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer"
            >
              New Video Uploaded
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myLongVideos.map((v) => {
                const useVideoFrame = !v.thumbnailUrl || v.thumbnailUrl.startsWith('/api/artwork/');
                return (
                  <article
                    key={v.id}
                    onClick={() => onWatchVideo(v)}
                    className="group cursor-pointer flex flex-col gap-2"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10">
                      {useVideoFrame ? (
                        <video
                          src={`${v.videoUrl}#t=0.5`}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <MediaImage
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      )}
                      <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
                        {v.duration}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white line-clamp-2">{v.title}</h3>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <p className="text-xs text-neutral-400 tabular-nums">
                        {formatViews(v.views)} · {formatRelativeTime(v.createdAt)}
                      </p>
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
                  </article>
                );
              })}
            </div>
            <div>
              <button
                type="button"
                onClick={() => onOpenCreate('video')}
                className="px-4 py-2 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>New Video Uploaded</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Profile Account Controls */}
      <section className="rounded-2xl bg-[#181818] border border-white/10 divide-y divide-white/10 overflow-hidden">
        {onOpenSwitchAccount && (
          <button
            type="button"
            onClick={onOpenSwitchAccount}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-white">
              <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              <span>Switch account</span>
            </span>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (onOpenStudio) {
              onOpenStudio();
            } else {
              onOpenCreate('video');
            }
          }}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-white">
            <Film className="w-4 h-4 text-rose-500" />
            <span>ZetFlix Studio</span>
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
        </button>
        <button
          type="button"
          onClick={() => onOpenPanel('family')}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-white">
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Family Center</span>
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
        </button>
        <button
          type="button"
          onClick={() => onOpenPanel('data')}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-white">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Your data in ZetFlix</span>
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
        </button>
        <button
          type="button"
          onClick={() => onOpenPanel('memberships')}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-white">
            <CreditCard className="w-4 h-4 text-red-400" />
            <span>Purchases and memberships</span>
          </span>
          <span className="flex items-center gap-2 text-xs text-neutral-400">
            <span>
              {!hasActiveSubscription(activeSettings)
                ? 'Free'
                : `${activeSettings.membershipPlan.toUpperCase()} · ${getSubscriptionRemainingDays(activeSettings)}d left · Ad-Free`}
            </span>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => onOpenPanel('location')}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-white">
            <Globe className="w-4 h-4 text-sky-400" />
            <span>Location</span>
          </span>
          <span className="flex items-center gap-2 text-xs text-neutral-300">
            <span>{activeSettings.location}</span>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-white">
            <Settings className="w-4 h-4 text-neutral-300" />
            <span>Settings</span>
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-red-400">
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </span>
          <ChevronRight className="w-4 h-4 text-neutral-500" />
        </button>
      </section>

      {/* Watch History Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-neutral-400" />
            <span>Watch History</span>
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="px-3.5 py-1.5 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-medium text-neutral-200 cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#181818] border border-white/10 text-center text-sm text-neutral-400">
            {user.settings.pauseHistory
              ? 'Watch history is paused in Settings.'
              : 'No watch history yet. Play any video or Short to record it here.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/5"
              >
                <div
                  onClick={() =>
                    item.video.isShort ? onWatchShort(item.video) : onWatchVideo(item.video)
                  }
                  className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`rounded-lg overflow-hidden bg-black shrink-0 ${
                      item.video.isShort ? 'w-14 aspect-[9/15]' : 'w-36 aspect-video'
                    }`}
                  >
                    <MediaImage
                      src={item.video.thumbnailUrl}
                      alt={item.video.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white line-clamp-2">
                      {item.video.title}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                      {item.video.channelName} · {formatViews(item.video.views)} · Watched{' '}
                      {formatRelativeTime(item.watchedAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveHistory(item.video.id)}
                  className="p-2 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/5 cursor-pointer shrink-0"
                  aria-label="Remove from history"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface AccountSettingsViewProps {
  user: AuthUser | null;
  activeSettings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onOpenAuth: () => void;
  onOpenSwitchAccount?: () => void;
  onLogout: () => void;
  onOpenPanel: (panel: AccountPanelType) => void;
  onOpenPaymentModal?: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onWatchVideo?: (video: VideoItem) => void;
  onWatchShort?: (shortItem: VideoItem) => void;
  onToast: (msg: string) => void;
}

export function AccountSettingsView({
  user,
  activeSettings,
  onUpdateSettings,
  onOpenAuth,
  onOpenSwitchAccount,
  onLogout,
  onOpenPanel,
  onOpenPaymentModal,
  onUserUpdated,
  onWatchVideo,
  onWatchShort,
  onToast,
}: AccountSettingsViewProps) {
  const {
    name,
    setName,
    nameError,
    isUniqueNameEntered,
    suggestions: holderSuggestions,
  } = useProfileNameValidation(user?.name ?? '', user?.id);
  const [handle, setHandle] = useState(sanitizeHolderHandle(user?.handle ?? ''));
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    setHandle(sanitizeHolderHandle(user.handle) || user.handle.replace(/@+/g, ''));
    setBio(user.bio);
    setAvatarUrl(user.avatarUrl);
    setBannerUrl(user.bannerUrl);
    setHandleManuallyEdited(false);
    api
      .getHistory()
      .then((res) => setHistory(res.history))
      .catch(() => setHistory([]));
  }, [user]);

  const handleImagePick = async (file: File, target: 'avatar' | 'banner') => {
    try {
      const res = await api.uploadFile(file);
      if (target === 'avatar') setAvatarUrl(res.url);
      else setBannerUrl(res.url);
      const saved = await api.updateProfile(
        target === 'avatar' ? { avatarUrl: res.url } : { bannerUrl: res.url }
      );
      onUserUpdated(saved.user);
      onToast(target === 'avatar' ? 'Profile photo updated' : 'Channel banner updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameError) {
      onToast('Please enter a unique Profile Name before saving');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        name,
        handle,
        bio,
        avatarUrl,
        bannerUrl,
      });
      onUserUpdated(res.user);
      onToast('Profile updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSettingChange = async (patch: Partial<UserSettings>) => {
    setSavingSettings(true);
    try {
      await onUpdateSettings(patch);
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await api.updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      onToast('Password updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Password change failed');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRemoveHistoryItem = async (videoId: string) => {
    try {
      await api.removeHistoryItem(videoId);
      setHistory((prev) => prev.filter((h) => h.video.id !== videoId));
    } catch {
      onToast('Could not remove history item');
    }
  };

  const handleClearAllHistory = async () => {
    try {
      await api.clearHistory();
      setHistory([]);
      onToast('Watch history cleared');
    } catch {
      onToast('Could not clear watch history');
    }
  };

  return (
    <div className="max-w-4xl space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">ZetFlix Settings</h1>
          <p className="text-xs text-neutral-400 mt-1">
            All playback, multi-device layout, location, family center, privacy, and notification settings work immediately—logged in or logged out.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* Section 1: Playback, Multi-Device Adaptive Theme & Privacy (ALWAYS ACCESSIBLE) */}
      <div className="p-6 rounded-2xl bg-[#181818] border border-white/10 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">
            Multi-Device, Playback & Privacy Settings
          </h2>
          {savingSettings && <span className="text-xs text-neutral-400">Saving...</span>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Default Video Quality
            </label>
            <select
              value={activeSettings.defaultQuality}
              onChange={(e) => {
                const q = e.target.value as UserSettings['defaultQuality'];
                if (q === '1080p 60 Prime HD' && !hasActiveSubscription(activeSettings)) {
                  onToast('1080p 60 Prime HD requires an active subscription');
                  onOpenPanel('memberships');
                  return;
                }
                handleSettingChange({ defaultQuality: q });
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
            >
              <option value="Auto">Auto</option>
              <option value="144p">144p</option>
              <option value="240p">240p</option>
              <option value="360p">360p</option>
              <option value="480p">480p</option>
              <option value="720p 60">720p 60</option>
              <option value="1080p 60 HD">1080p 60 HD</option>
              <option value="1080p 60 Prime HD">
                1080p 60 Prime HD {!hasActiveSubscription(activeSettings) ? '(Subscription)' : ''}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Default Playback Speed
            </label>
            <select
              value={activeSettings.playbackSpeed ?? 1}
              onChange={(e) =>
                handleSettingChange({ playbackSpeed: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
            >
              <option value={0.125}>0.125x</option>
              <option value={0.25}>0.25x</option>
              <option value={0.5}>0.5x</option>
              <option value={0.75}>0.75x</option>
              <option value={1}>Normal (1.0x)</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
              <option value={2.5}>2.5x</option>
              <option value={3}>3.0x</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Multi-Device Interface Mode
            </label>
            <select
              value={activeSettings.interfaceMode}
              onChange={(e) =>
                handleSettingChange({
                  interfaceMode: e.target.value as UserSettings['interfaceMode'],
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
            >
              <option value="auto">Auto Detect (Windows / MacBook / Android / iOS / Tablet)</option>
              <option value="desktop">Desktop (Windows / MacBook)</option>
              <option value="tablet">Tablet Layout</option>
              <option value="android">Android (Material UI)</option>
              <option value="ios">iPhone / iPad (iOS Glass UI)</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {[
            {
              key: 'autoplay' as const,
              title: 'Autoplay Up Next video',
              desc: 'Automatically play the next recommended video when playback ends.',
            },
            {
              key: 'subtitlesEnabled' as const,
              title: 'Subtitles / Closed Captions (CC)',
              desc: 'Keep closed captions open by default during video playback.',
            },
            {
              key: 'stableVolume' as const,
              title: 'Stable Volume',
              desc: 'Balance sudden loud and quiet audio jumps automatically.',
            },
            {
              key: 'volumeBoost' as const,
              title: 'Volume Boost',
              desc: 'Boost low audio output for clearer speech and music.',
            },
            {
              key: 'shortsMuted' as const,
              title: 'Start Shorts muted',
              desc: 'Mute audio by default when opening the vertical Shorts feed.',
            },
            {
              key: 'pauseHistory' as const,
              title: 'Pause watch history',
              desc: 'Do not record newly watched videos or Shorts to watch history.',
            },
            {
              key: 'privateSubscriptions' as const,
              title: 'Keep subscriptions private',
              desc: 'Hide the list of channels you follow from your public profile.',
            },
            {
              key: 'notifyUploads' as const,
              title: 'Channel upload notifications',
              desc: 'Receive updates when subscribed creators publish videos or Shorts.',
            },
            {
              key: 'notifyLive' as const,
              title: 'Live stream alerts',
              desc: 'Show alerts when channels you subscribe to go live.',
            },
            {
              key: 'notifyComments' as const,
              title: 'Comment & post replies',
              desc: 'Notify when viewers comment on your videos or community posts.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-4 py-3.5 cursor-pointer"
            >
              <div>
                <div className="text-sm font-medium text-white">{item.title}</div>
                <div className="text-xs text-neutral-400">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={activeSettings[item.key]}
                onChange={(e) => handleSettingChange({ [item.key]: e.target.checked })}
                className="w-5 h-5 accent-red-600 rounded cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Section 2: Channel & Profile Customization (for signed-in accounts) */}
      {user ? (
        <>
          <form
            onSubmit={handleSaveProfile}
            className="p-6 rounded-2xl bg-[#181818] border border-white/10 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Edit Account & Channel Profile</h2>
              <span className="text-xs text-neutral-400">{user.email}</span>
            </div>

            <div className="space-y-3">
              <div className="relative h-32 rounded-xl overflow-hidden bg-black border border-white/10">
                {bannerUrl ? (
                  <MediaImage
                    src={bannerUrl}
                    alt="Channel banner"
                    fallbackType="banner"
                    className="w-full h-full object-cover"
                  />
                ) : null}
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) setPendingBannerFile(f);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() =>
                    openDeviceImagePicker(bannerInputRef.current, activeSettings.interfaceMode)
                  }
                  title={`Change Banner (${getDeviceMediaInfo(activeSettings.interfaceMode).pickerHint})`}
                  className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Change Banner</span>
                </button>
              </div>

              <BannerAdjustModal
                file={pendingBannerFile}
                saving={savingBanner}
                onCancel={() => setPendingBannerFile(null)}
                onConfirm={async (adjustedFile) => {
                  setSavingBanner(true);
                  try {
                    await handleImagePick(adjustedFile, 'banner');
                    setPendingBannerFile(null);
                  } finally {
                    setSavingBanner(false);
                  }
                }}
              />

              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-full overflow-hidden border border-white/15 shrink-0">
                  <MediaImage
                    src={avatarUrl}
                    alt={name}
                    fallbackType="avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleImagePick(f, 'avatar');
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() =>
                    openDeviceImagePicker(avatarInputRef.current, activeSettings.interfaceMode)
                  }
                  title={`Change Photo (${getDeviceMediaInfo(activeSettings.interfaceMode).pickerHint})`}
                  className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Change Photo</span>
                </button>
                <span className="text-[11px] text-neutral-400">
                  {getDeviceMediaInfo(activeSettings.interfaceMode).pickerHint}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Profile Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!handleManuallyEdited) {
                      const derived = slugifyHandleFromName(next);
                      if (derived) setHandle(derived);
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none transition-colors ${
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
                  <span className="px-3 py-2.5 bg-[#1a1a1f] border-r border-white/10 text-neutral-300 text-sm font-mono select-none shrink-0">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={handle.replace(/@+/g, '')}
                    onChange={(e) => {
                      setHandleManuallyEdited(true);
                      setHandle(sanitizeHolderHandle(e.target.value));
                    }}
                    className="flex-1 bg-transparent py-2.5 px-2.5 text-sm text-white outline-none font-mono"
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
                              setHandle(cleanSug);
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
                  {countBioWords(bio).toLocaleString()} / {MAX_BIO_WORDS.toLocaleString()} words
                </span>
              </div>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => {
                  const next = e.target.value;
                  if (countBioWords(next) <= MAX_BIO_WORDS || next.length <= bio.length) {
                    setBio(next);
                  } else {
                    onToast(`Bio limit is ${MAX_BIO_WORDS.toLocaleString()} words`);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none focus:border-white/40 resize-y"
              />
            </div>

            <div className="flex justify-end">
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

          {/* Section 3: Password & Security */}
          <form
            onSubmit={handlePasswordChange}
            className="p-6 rounded-2xl bg-[#181818] border border-white/10 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-neutral-400" />
              <h2 className="text-base font-bold text-white">Account Security</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">
                  New Password (8+ chars, letters & numbers)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="px-5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="p-5 rounded-2xl bg-[#181818] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">Want to edit a channel name or avatar?</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Login with your Gmail and password to get your channel and customize your profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white shrink-0 cursor-pointer"
          >
            Login with Gmail
          </button>
        </div>
      )}

      {/* Section 4: Fixed Account Center, Location (All Countries), Family Center & Your Data */}
      <div className="rounded-2xl bg-[#181818] border border-white/10 divide-y divide-white/10 overflow-hidden">
        {user ? (
          <button
            type="button"
            onClick={onOpenSwitchAccount}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-white flex items-center gap-2.5">
                <ArrowLeftRight className="w-4 h-4 text-sky-400" />
                <span>Switch account</span>
              </div>
              <div className="text-xs text-neutral-400 mt-0.5 pl-6.5">
                Signed in as {user.name} (@{user.handle.replace(/@+/g, '')}) · Create or switch accounts under {user.email}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-white flex items-center gap-2.5">
                <Users className="w-4 h-4 text-neutral-300" />
                <span>Login or Create Account</span>
              </div>
              <div className="text-xs text-neutral-400 mt-0.5 pl-6.5">
                Sign in with your Gmail or create a new ZetFlix account
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenPanel('family')}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-white flex items-center gap-2.5">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Family Center</span>
            </div>
            <div className="text-xs text-neutral-400 mt-0.5 pl-6.5">
              {(activeSettings.familyMembers ?? []).length > 0
                ? `${activeSettings.familyMembers.length} supervised profiles · Restricted Mode ${activeSettings.restrictedMode ? 'On' : 'Off'}`
                : 'Manage teen & kid supervision, screen time, and content filters'}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenPanel('data')}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-white flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Your data in ZetFlix</span>
            </div>
            <div className="text-xs text-neutral-400 mt-0.5 pl-6.5">
              Review activity, download your ZetFlix data, or clear watch history
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenPanel('location')}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-white flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-sky-400" />
              <span>Location (All Countries)</span>
            </div>
            <div className="text-xs text-neutral-400 mt-0.5 pl-6.5">
              Selected country: <span className="text-white font-medium">{activeSettings.location}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
        </button>

        {user && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 cursor-pointer"
          >
            <div className="text-sm font-semibold text-red-400 flex items-center gap-2.5">
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
          </button>
        )}
      </div>

      {/* Section 5: Watch History (Inside Settings) */}
      {user && (
        <section
          id="settings-watch-history"
          className="p-6 rounded-2xl bg-[#181818] border border-white/10 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-neutral-300" />
              <span>Watch History</span>
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllHistory}
                className="px-3.5 py-1.5 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-medium text-neutral-200 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="p-5 rounded-xl bg-[#0f0f0f] border border-white/10 text-center text-xs text-neutral-400">
              {activeSettings.pauseHistory
                ? 'Watch history is paused above.'
                : 'No watch history yet. Play any video or Short to see it here.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0f0f0f] hover:bg-[#222222] border border-white/5"
                >
                  <div
                    onClick={() =>
                      item.video.isShort
                        ? onWatchShort?.(item.video)
                        : onWatchVideo?.(item.video)
                    }
                    className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                  >
                    <div
                      className={`rounded-lg overflow-hidden bg-black shrink-0 ${
                        item.video.isShort ? 'w-12 aspect-[9/15]' : 'w-28 aspect-video'
                      }`}
                    >
                      <MediaImage
                        src={item.video.thumbnailUrl}
                        alt={item.video.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2">
                        {item.video.title}
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                        {item.video.channelName} · {formatViews(item.video.views)} · Watched{' '}
                        {formatRelativeTime(item.watchedAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveHistoryItem(item.video.id)}
                    className="p-2 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/5 cursor-pointer shrink-0"
                    aria-label="Remove from history"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section 6 (Bottom of Settings): Purchases and memberships */}
      <div className="p-6 rounded-2xl bg-[#181818] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <CreditCard className="w-5 h-5 text-sky-400 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-white">Membership & Verified Blue Tick</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {activeSettings.membershipPlan === 'none'
                ? 'Pay via dynamic exact-amount QR or Auto-Pay to unlock Blue Tick & all features.'
                : `Active Membership: ${activeSettings.membershipPlan.charAt(0).toUpperCase() + activeSettings.membershipPlan.slice(1)} Plan · Blue Tick Unlocked`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => (onOpenPaymentModal ? onOpenPaymentModal() : onOpenPanel('memberships'))}
            className="px-5 py-2.5 rounded-full bg-sky-500 text-black hover:bg-sky-400 text-xs font-extrabold cursor-pointer"
          >
            {activeSettings.membershipPlan === 'none' ? 'Buy Membership / Get Blue Tick' : 'Manage Membership'}
          </button>
        </div>
      </div>
    </div>
  );
}
