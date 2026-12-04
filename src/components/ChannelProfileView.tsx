import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Globe,
  Lock,
  Pencil,
  Play,
  Plus,
  Settings,
  Trash2,
  Video,
  Zap,
} from 'lucide-react';
import type {
  AuthUser,
  ChannelProfile,
  LiveStreamItem,
  PostItem,
  VideoItem,
} from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';

interface ChannelProfileViewProps {
  channelId: string;
  currentUserId: string | null;
  hideBackButton?: boolean;
  refreshKey?: number;
  onBack: () => void;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onWatchStream: (stream: LiveStreamItem) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenSettings: () => void;
  onOpenCreate: () => void;
  onUserUpdated?: (user: AuthUser) => void;
  onVideoMutated: () => void;
  onToast: (msg: string) => void;
}

export function ChannelProfileView({
  channelId,
  currentUserId,
  hideBackButton = false,
  refreshKey = 0,
  onBack,
  onWatchVideo,
  onWatchShort,
  onWatchStream,
  onToggleSubscribe,
  onOpenSettings,
  onOpenCreate,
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
  const [editName, setEditName] = useState('');
  const [editHandle, setEditHandle] = useState('');
  const [editBio, setEditBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadChannel = async () => {
    setLoading(true);
    try {
      const res = await api.getChannelDetail(channelId);
      setChannel(res.channel);
      setVideos(res.videos);
      setPosts(res.posts);
      setStreams(res.streams);
      setEditName(res.channel.name);
      setEditHandle(res.channel.handle);
      setEditBio(res.channel.bio);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load channel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('home');
    setEditingProfile(false);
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
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        name: editName,
        handle: editHandle,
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

  const handleSubscribeClick = async () => {
    await onToggleSubscribe(channelId);
    loadChannel();
  };

  if (loading && !channel) {
    return <div className="py-16 text-center text-sm text-neutral-400">Loading channel...</div>;
  }

  if (!channel) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-neutral-300">Channel not found.</p>
      </div>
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
            <p className="text-[11px] text-neutral-300 mt-0.5 tabular-nums">
              {formatViews(s.views)}
            </p>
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
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      )}

      {/* Compact YouTube-Proportion Channel Banner */}
      <div className="h-24 sm:h-32 md:h-36 rounded-xl sm:rounded-2xl overflow-hidden bg-[#181818] border border-white/10">
        <MediaImage
          src={channel.bannerUrl}
          alt={`${channel.name} banner`}
          fallbackType="banner"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Channel Identity Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-white/15 shrink-0">
            <MediaImage
              src={channel.avatarUrl}
              alt={channel.name}
              fallbackType="avatar"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">
              {channel.name}
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 mt-0.5 tabular-nums">
              @{channel.handle} · {formatSubscribers(channel.subscriberCount)} ·{' '}
              {videos.length} uploads
            </p>
            {channel.bio && (
              <p className="text-xs text-neutral-300 mt-1.5 max-w-2xl line-clamp-2">
                {channel.bio}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isOwner ? (
            <>
              <button
                type="button"
                onClick={onOpenCreate}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile((v) => !v)}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Channel Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Handle
              </label>
              <div className="flex items-center bg-[#0f0f0f] border border-white/10 rounded-lg px-3.5">
                <span className="text-neutral-500 text-sm">@</span>
                <input
                  type="text"
                  required
                  value={editHandle}
                  onChange={(e) => setEditHandle(e.target.value.replace(/^@+/, ''))}
                  className="flex-1 bg-transparent py-2 pl-1 text-sm text-white outline-none"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Channel Bio
            </label>
            <textarea
              rows={2}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none resize-none"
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
              disabled={savingProfile}
              className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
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
            <div className="py-12 px-6 rounded-2xl bg-[#181818] border border-white/10 text-center space-y-3">
              <Video className="w-10 h-10 text-neutral-500 mx-auto" />
              <p className="text-sm text-neutral-300">No uploads or posts on this channel yet.</p>
              {isOwner && (
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
                >
                  Upload Video or Short
                </button>
              )}
            </div>
          ) : (
            <>
              {shortVideos.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-red-500 fill-current" />
                      <span>Shorts</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('shorts')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({shortVideos.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    {shortVideos.map((s) => renderShortCard(s, 'home_short'))}
                  </div>
                </section>
              )}

              {standardVideos.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Video className="w-4 h-4 text-neutral-300" />
                      <span>Videos</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('videos')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({standardVideos.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {standardVideos.map((v) => renderVideoCard(v, 'home_vid'))}
                  </div>
                </section>
              )}

              {posts.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white">Posts</h2>
                    <button
                      type="button"
                      onClick={() => setTab('posts')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      View all ({posts.length})
                    </button>
                  </div>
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
                </section>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'shorts' && (
        shortVideos.length === 0 ? (
          <p className="text-sm text-neutral-400 py-8">No Shorts uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {shortVideos.map((s) => renderShortCard(s, 'tab_short'))}
          </div>
        )
      )}

      {tab === 'videos' && (
        standardVideos.length === 0 ? (
          <p className="text-sm text-neutral-400 py-8">No videos uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {standardVideos.map((v) => renderVideoCard(v, 'tab_vid'))}
          </div>
        )
      )}

      {tab === 'posts' && (
        posts.length === 0 ? (
          <p className="text-sm text-neutral-400 py-8">No community posts published yet.</p>
        ) : (
          <div className="space-y-3 max-w-2xl">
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
        )
      )}

      {tab === 'about' && (
        <div className="max-w-2xl p-5 rounded-2xl bg-[#181818] border border-white/10 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white mb-1">Description</h2>
            <p className="text-sm text-neutral-300 whitespace-pre-wrap">
              {channel.bio || 'No channel description provided yet.'}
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
    </div>
  );
}
