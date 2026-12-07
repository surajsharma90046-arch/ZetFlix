import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Crown,
  MessageSquare,
  Music2,
  Play,
  Repeat2,
  Send,
  Share2,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { CommentItem, UserSettings, VideoItem, VideoQualityOption } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';
import { VideoPlaybackEngine } from './VideoPlaybackEngine';

interface ShortsPlayerViewProps {
  shorts: VideoItem[];
  initialIndex: number;
  initialMode?: 'player' | 'feed';
  defaultMuted: boolean;
  isMobileLayout?: boolean;
  hideBackButton?: boolean;
  quality?: VideoQualityOption;
  hasSubscription?: boolean;
  currentUserId: string | null;
  onClose: () => void;
  onUpdateSettings?: (patch: Partial<UserSettings>) => void;
  onRequireSubscription?: () => void;
  onToggleLike: (videoId: string) => void;
  onToggleSave: (videoId: string) => void;
  onRemixShort: (shortItem: VideoItem) => void;
  onUseSongTemplate: (shortItem: VideoItem) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onRequireAuth: () => void;
  onRecordView: (videoId: string) => void;
  onToast: (msg: string) => void;
}

export function ShortsPlayerView({
  shorts,
  initialIndex,
  initialMode = 'player',
  defaultMuted,
  isMobileLayout = false,
  hideBackButton = false,
  quality = 'Auto',
  hasSubscription = false,
  currentUserId,
  onClose,
  onUpdateSettings,
  onRequireSubscription,
  onToggleLike,
  onToggleSave,
  onRemixShort,
  onUseSongTemplate,
  onToggleSubscribe,
  onOpenChannel,
  onRequireAuth,
  onRecordView,
  onToast,
}: ShortsPlayerViewProps) {
  const [viewMode, setViewMode] = useState<'player' | 'feed'>(initialMode);
  const [feedQueue, setFeedQueue] = useState<VideoItem[]>(shorts);
  const [index, setIndex] = useState(initialIndex);
  const [muted, setMuted] = useState(defaultMuted);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [songSheetOpen, setSongSheetOpen] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const touchStartY = useRef(0);
  const wheelLockRef = useRef(0);
  const indexRef = useRef(index);

  const safeIndex =
    feedQueue.length > 0 ? Math.max(0, Math.min(feedQueue.length - 1, index)) : 0;
  indexRef.current = safeIndex;

  const activeShort = feedQueue[safeIndex];

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setFeedQueue(shorts);
    setIndex(Math.max(0, Math.min(Math.max(0, shorts.length - 1), initialIndex)));
  }, [initialIndex]);

  // Keep queue synced when Shorts metadata updates or a new Short is published mid-scroll
  useEffect(() => {
    setFeedQueue((prev) => {
      if (prev.length === 0) return shorts;
      const byId = new Map(shorts.map((s) => [s.id, s]));
      const updatedExisting = prev
        .map((item) => byId.get(item.id))
        .filter((item): item is VideoItem => Boolean(item));
      const existingIds = new Set(updatedExisting.map((item) => item.id));
      const newlyPublished = shorts.filter((s) => !existingIds.has(s.id));

      if (newlyPublished.length === 0) {
        return updatedExisting;
      }

      // Insert newly published Shorts right after the currently watching Short so scrolling immediately surfaces them
      const insertAt = Math.min(updatedExisting.length, indexRef.current + 1);
      const nextQueue = [...updatedExisting];
      nextQueue.splice(insertAt, 0, ...newlyPublished);
      return nextQueue;
    });
  }, [shorts]);

  useEffect(() => {
    setSongSheetOpen(false);
    if (viewMode !== 'player' || !activeShort) return;
    onRecordView(activeShort.id);
    if (commentsOpen) {
      api.getVideoComments(activeShort.id).then((r) => setComments(r.comments)).catch(() => {});
    }
  }, [activeShort?.id, commentsOpen, viewMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewMode !== 'player') {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIndex((i) => Math.min(Math.max(0, feedQueue.length - 1), i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, viewMode, feedQueue.length]);

  const handleWheelScroll = (e: React.WheelEvent) => {
    if (viewMode !== 'player' || commentsOpen || songSheetOpen || feedQueue.length <= 1) return;
    if (Math.abs(e.deltaY) < 22) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 380) return;
    wheelLockRef.current = now;
    setIndex((i) =>
      e.deltaY > 0
        ? Math.min(Math.max(0, feedQueue.length - 1), i + 1)
        : Math.max(0, i - 1)
    );
  };

  const handleSelectFromFeed = (shortId: string) => {
    setFeedQueue(shorts);
    const targetIdx = shorts.findIndex((s) => s.id === shortId);
    setIndex(targetIdx >= 0 ? targetIdx : 0);
    setCommentsOpen(false);
    setSongSheetOpen(false);
    setViewMode('player');
  };

  if (shorts.length === 0) {
    return (
      <div className="fixed inset-0 z-[45] bg-black flex flex-col items-center justify-center p-6 text-center">
        <p className="text-white font-semibold mb-3">No Shorts published yet.</p>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full bg-white text-black text-sm font-semibold cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  // Shorts Feed Grid Mode (Browse without scrolling, tap any Short to play)
  if (viewMode === 'feed') {
    return (
      <div className="fixed inset-0 md:left-[76px] top-14 bottom-[calc(58px+env(safe-area-inset-bottom))] md:bottom-0 z-30 bg-[#0f0f0f] overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              {!hideBackButton && (
                <button
                  type="button"
                  onClick={onClose}
                  className="hidden md:flex w-9 h-9 rounded-full bg-[#272727] hover:bg-[#383838] text-white items-center justify-center cursor-pointer"
                  aria-label="Back to Home"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-red-500 fill-current" />
                <div>
                  <h2 className="text-lg font-bold text-white leading-tight">Shorts Feed</h2>
                  <p className="text-xs text-neutral-400">
                    Tap any Short to play · {shorts.length} published Shorts
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setFeedQueue(shorts);
                setIndex(0);
                setViewMode('player');
              }}
              className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Scroll & Play Shorts</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {shorts.map((shortItem) => (
              <article
                key={shortItem.id}
                onClick={() => handleSelectFromFeed(shortItem.id)}
                className="group cursor-pointer flex flex-col gap-2"
              >
                <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#181818] border border-white/10">
                  {!shortItem.thumbnailUrl || shortItem.thumbnailUrl.startsWith('/api/artwork/') ? (
                    <video
                      src={`${shortItem.videoUrl}#t=0.4`}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <MediaImage
                      src={shortItem.thumbnailUrl}
                      alt={shortItem.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  )}
                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    {hasSubscription && shortItem.primeVideoUrl ? (
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-extrabold flex items-center gap-1">
                        <Crown className="w-2.5 h-2.5" />
                        <span>Double HD</span>
                      </span>
                    ) : shortItem.qualityStatus ? (
                      <span className="px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold">
                        HD
                      </span>
                    ) : null}
                  </div>
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="w-11 h-11 rounded-full bg-black/70 border border-white/25 text-white flex items-center justify-center">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 via-black/45 to-transparent">
                    <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
                      {shortItem.title}
                    </h3>
                    <p className="text-[11px] text-neutral-300 mt-1 flex items-center gap-1 truncate">
                      <span className="truncate">@{shortItem.channelHandle.replace(/@+/g, '')}</span>
                      <VerifiedBadge verified={shortItem.channelVerified} size="xs" />
                      <span>· {formatViews(shortItem.views)}</span>
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!activeShort) {
    return null;
  }

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireAuth();
      return;
    }
    if (!commentText.trim()) return;
    try {
      const res = await api.addVideoComment(activeShort.id, commentText.trim());
      setComments((prev) => [res.comment, ...prev]);
      setCommentText('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  const isOwnChannel = currentUserId === activeShort.channelId;

  return (
    <div
      onWheel={handleWheelScroll}
      className={`fixed inset-0 top-14 z-30 bg-black flex items-center justify-center ${
        isMobileLayout
          ? 'bottom-[calc(58px+env(safe-area-inset-bottom))] p-0'
          : 'md:left-[76px] bottom-[calc(58px+env(safe-area-inset-bottom))] md:bottom-0 p-0 md:p-4'
      }`}
    >
      <div
        className="relative h-full w-full md:w-auto md:aspect-[9/16] md:rounded-2xl overflow-hidden bg-[#111] shadow-2xl flex items-center justify-center"
        onTouchStart={(e) => {
          touchStartY.current = e.changedTouches[0].screenY;
        }}
        onTouchEnd={(e) => {
          const delta = touchStartY.current - e.changedTouches[0].screenY;
          if (Math.abs(delta) > 45 && feedQueue.length > 1) {
            setIndex((i) =>
              delta > 0
                ? Math.min(Math.max(0, feedQueue.length - 1), i + 1)
                : Math.max(0, i - 1)
            );
          }
        }}
      >
        <VideoPlaybackEngine
          src={activeShort.videoUrl}
          primeSrc={activeShort.primeVideoUrl}
          poster={activeShort.thumbnailUrl}
          title={activeShort.title}
          description={activeShort.description}
          autoPlay
          muted={muted}
          loop
          isShort
          durationLabel={activeShort.duration}
          quality={quality}
          hasSubscription={hasSubscription}
          onUpdateSettings={onUpdateSettings}
          onRequireSubscription={onRequireSubscription}
          onToast={onToast}
        />

        {/* Top Controls */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-20 pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            {!hideBackButton && (
              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white items-center justify-center cursor-pointer"
                aria-label="Exit Shorts"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            {hasSubscription && quality === '1080p 60 Prime HD' && (
              <span className="px-2.5 py-1 rounded-full bg-amber-400 text-black text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1">
                <Crown className="w-3 h-3" />
                <span>Double HD</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center cursor-pointer"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Bottom Info */}
        <div className="absolute inset-x-0 bottom-0 p-4 pr-20 pt-16 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-10">
          <div className="flex items-center gap-2.5 mb-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenChannel(activeShort.channelId)}
              className="flex items-center gap-2 cursor-pointer"
            >
              <MediaImage
                src={activeShort.channelAvatar}
                alt={activeShort.channelName}
                fallbackType="avatar"
                className="w-9 h-9 rounded-full object-cover border border-white/20"
              />
              <div className="text-left">
                <div className="text-sm font-semibold text-white flex items-center gap-1">
                  <span>@{activeShort.channelHandle.replace(/@+/g, '')}</span>
                  <VerifiedBadge verified={activeShort.channelVerified} size="xs" />
                </div>
                <div className="text-[11px] text-neutral-300 tabular-nums">
                  {formatSubscribers(activeShort.channelSubscriberCount)}
                </div>
              </div>
            </button>
            {!isOwnChannel && (
              <button
                type="button"
                onClick={() => onToggleSubscribe(activeShort.channelId)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  activeShort.isSubscribed
                    ? 'bg-white/20 text-white'
                    : 'bg-white text-black hover:bg-neutral-200'
                }`}
              >
                {activeShort.isSubscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            )}
          </div>
          <p className="text-sm font-medium text-white line-clamp-2">{activeShort.title}</p>
          <p className="text-xs text-neutral-300 mt-1 tabular-nums">
            {formatViews(activeShort.views)} · {formatRelativeTime(activeShort.createdAt)}
          </p>
        </div>

        {/* Right Action Rail: Like, Comment, Save, Share, Remix, Song template */}
        <div className="absolute right-2.5 bottom-4 flex flex-col items-center gap-3 z-20">
          <button
            type="button"
            onClick={() => onToggleLike(activeShort.id)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span
              className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                activeShort.isLiked ? 'bg-white text-black' : 'bg-black/60 text-white border border-white/15'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-semibold text-white tabular-nums">
              {activeShort.likesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-black/60 border border-white/15 text-white flex items-center justify-center backdrop-blur-md">
              <MessageSquare className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-semibold text-white tabular-nums">
              {activeShort.commentsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSave(activeShort.id)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span
              className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                activeShort.isSaved ? 'bg-white text-black' : 'bg-black/60 text-white border border-white/15'
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-semibold text-white">
              {activeShort.isSaved ? 'Saved' : 'Save'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href).catch(() => {});
              onToast('Short link copied');
            }}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-black/60 border border-white/15 text-white flex items-center justify-center backdrop-blur-md">
              <Share2 className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-semibold text-white">Share</span>
          </button>

          <button
            type="button"
            onClick={() => onRemixShort(activeShort)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-black/60 border border-white/15 text-white flex items-center justify-center backdrop-blur-md">
              <Repeat2 className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-semibold text-white">Remix</span>
          </button>

          <button
            type="button"
            onClick={() => setSongSheetOpen(true)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-black/75 border border-white/25 text-white flex items-center justify-center backdrop-blur-md">
              <Music2 className="w-4 h-4 text-red-400" />
            </span>
            <span className="text-[10px] font-semibold text-white leading-tight text-center">
              Song template
            </span>
          </button>
        </div>

        {/* Slide-up Comments Drawer */}
        {commentsOpen && (
          <div className="absolute inset-x-0 bottom-0 h-[65%] bg-[#181818] border-t border-white/15 rounded-t-2xl z-30 flex flex-col p-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">Comments ({comments.length})</h3>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              {comments.length === 0 ? (
                <p className="text-xs text-neutral-400">No comments yet. Start the conversation.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex gap-2.5">
                    <MediaImage
                      src={c.userAvatar}
                      alt={c.userName}
                      fallbackType="avatar"
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-300 flex items-center gap-1">
                        <span>@{c.userHandle.replace(/@+/g, '')}</span>
                        <VerifiedBadge verified={c.userVerified} size="xs" />
                        <span>· {formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-xs text-white mt-0.5">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleCommentSubmit} className="pt-2 border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-[#0f0f0f] border border-white/15 rounded-full px-3.5 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Slide-up Song Template Drawer */}
        {songSheetOpen && (
          <div className="absolute inset-x-0 bottom-0 bg-[#181818] border-t border-white/15 rounded-t-2xl z-30 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
                  <Music2 className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Song template</h3>
                  <p className="text-xs text-neutral-400 truncate max-w-[210px]">
                    Original Sound — @{activeShort.channelHandle.replace(/@+/g, '')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSongSheetOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-300">
              Use this audio & Short template to record or upload your own Short with "{activeShort.title}".
            </p>
            <button
              type="button"
              onClick={() => {
                setSongSheetOpen(false);
                onUseSongTemplate(activeShort);
              }}
              className="w-full py-2.5 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-bold cursor-pointer"
            >
              Use Song template
            </button>
          </div>
        )}
      </div>

      {/* Desktop Up / Down Controls */}
      <div className="hidden md:flex flex-col gap-3 ml-5">
        <button
          type="button"
          disabled={safeIndex <= 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="w-12 h-12 rounded-full bg-[#272727] hover:bg-[#383838] disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center cursor-pointer"
          aria-label="Previous Short"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <button
          type="button"
          disabled={safeIndex >= feedQueue.length - 1}
          onClick={() => setIndex((i) => Math.min(Math.max(0, feedQueue.length - 1), i + 1))}
          className="w-12 h-12 rounded-full bg-[#272727] hover:bg-[#383838] disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center cursor-pointer"
          aria-label="Next Short"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
