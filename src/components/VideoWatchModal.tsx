import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Copy,
  Download,
  Flag,
  Heart,
  MoreHorizontal,
  Repeat,
  Send,
  Share2,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import type { AuthUser, CommentItem, UserSettings, VideoItem } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { hasActiveSubscription } from '../lib/subscription';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';
import { VideoPlaybackEngine } from './VideoPlaybackEngine';

interface VideoWatchModalProps {
  video: VideoItem | null;
  upNext: VideoItem[];
  currentUser: AuthUser | null;
  activeSettings: UserSettings;
  hideBackButton?: boolean;
  hasSidebarOffset?: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onRequireSubscription: () => void;
  onClose: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onToggleLike: (videoId: string) => void;
  onToggleDislike: (videoId: string) => void;
  onToggleSave: (videoId: string) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export function VideoWatchModal({
  video,
  upNext,
  currentUser,
  activeSettings,
  hideBackButton = false,
  hasSidebarOffset = true,
  onUpdateSettings,
  onRequireSubscription,
  onClose,
  onSelectVideo,
  onToggleLike,
  onToggleDislike,
  onToggleSave,
  onToggleSubscribe,
  onOpenChannel,
  onRequireAuth,
  onToast,
}: VideoWatchModalProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Spam or misleading');
  const [thanksOpen, setThanksOpen] = useState(false);
  const [otherOptionsOpen, setOtherOptionsOpen] = useState(false);
  const [loopVideo, setLoopVideo] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!video) return;
    setExpandedDesc(false);
    setMoreMenuOpen(false);
    setReportModalOpen(false);
    setThanksOpen(false);
    setOtherOptionsOpen(false);
    api
      .getVideoComments(video.id)
      .then((res) => setComments(res.comments))
      .catch(() => setComments([]));
  }, [video?.id]);

  if (!video) return null;

  const isOwnChannel = currentUser?.id === video.channelId;
  const hasSubscription = hasActiveSubscription(activeSettings);

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!commentText.trim()) return;
    try {
      const res = await api.addVideoComment(video.id, commentText.trim());
      setComments((prev) => [res.comment, ...prev]);
      setCommentText('');
      onToast('Comment posted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  const handleEnded = () => {
    if (activeSettings.autoplay && upNext.length > 0) {
      onSelectVideo(upNext[0]);
    }
  };

  const handleDownload = () => {
    const safeTitle = video.title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48) || 'zetflix_video';
    const isLocalFile =
      video.videoUrl.startsWith('/uploads/') || video.videoUrl.startsWith('/assets/');
    const downloadHref = isLocalFile
      ? `/api/download?path=${encodeURIComponent(video.videoUrl)}&name=${encodeURIComponent(safeTitle)}`
      : video.videoUrl;
    const a = document.createElement('a');
    a.href = downloadHref;
    a.download = `${safeTitle}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast('Downloading video...');
  };

  return (
    <div
      className={`fixed inset-x-0 top-0 bottom-0 pb-[env(safe-area-inset-bottom)] z-[45] bg-[#0f0f0f] overflow-y-auto ${
        hasSidebarOffset ? 'md:top-14 md:left-[76px]' : ''
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4">
        {!hideBackButton && (
          <button
            type="button"
            onClick={onClose}
            className="hidden md:inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-sm font-medium text-white mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        )}

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Primary Video Column */}
          <div className="flex-1 min-w-0">
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10">
              <VideoPlaybackEngine
                src={video.videoUrl}
                primeSrc={video.primeVideoUrl}
                poster={video.thumbnailUrl}
                title={video.title}
                description={video.description}
                autoPlay
                loop={loopVideo}
                durationLabel={video.duration}
                autoplayEnabled={activeSettings.autoplay}
                subtitlesEnabled={activeSettings.subtitlesEnabled}
                stableVolume={activeSettings.stableVolume}
                volumeBoost={activeSettings.volumeBoost}
                playbackSpeed={activeSettings.playbackSpeed}
                quality={activeSettings.defaultQuality}
                hasSubscription={hasSubscription}
                onUpdateSettings={onUpdateSettings}
                onRequireSubscription={onRequireSubscription}
                onEnded={handleEnded}
                onToast={onToast}
              />
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-white mt-3.5 leading-snug">
              {video.title}
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenChannel(video.channelId)}
                  className="w-10 h-10 rounded-full overflow-hidden shrink-0 cursor-pointer"
                >
                  <MediaImage
                    src={video.channelAvatar}
                    alt={video.channelName}
                    fallbackType="avatar"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenChannel(video.channelId)}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:underline cursor-pointer text-left"
                  >
                    <span>{video.channelName}</span>
                    <VerifiedBadge verified={video.channelVerified} size="sm" />
                  </button>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    {formatSubscribers(video.channelSubscriberCount)}
                  </p>
                </div>

                {!isOwnChannel && (
                  <button
                    type="button"
                    onClick={() => onToggleSubscribe(video.channelId)}
                    className={`ml-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      video.isSubscribed
                        ? 'bg-[#272727] text-white hover:bg-[#383838]'
                        : 'bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    {video.isSubscribed ? 'Subscribed' : 'Subscribe'}
                  </button>
                )}
              </div>

              {/* Action Bar: Like, Dislike, Share, Download, Save, Three Dots */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-full bg-[#272727] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onToggleLike(video.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      video.isLiked
                        ? 'bg-white text-black'
                        : 'text-white hover:bg-[#383838]'
                    }`}
                    aria-label="Like"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span className="tabular-nums">{video.likesCount}</span>
                  </button>
                  <span className="w-px h-5 bg-white/15" />
                  <button
                    type="button"
                    onClick={() => onToggleDislike(video.id)}
                    className={`flex items-center gap-1 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      video.isDisliked
                        ? 'bg-white text-black'
                        : 'text-white hover:bg-[#383838]'
                    }`}
                    aria-label="Dislike"
                  >
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => {});
                    onToast('Video link copied');
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(video.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    video.isSaved
                      ? 'bg-white text-black'
                      : 'bg-[#272727] hover:bg-[#383838] text-white'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                  <span>{video.isSaved ? 'Saved' : 'Save'}</span>
                </button>

                {/* Three Dots Menu: Thanks, Report, Other options */}
                <div className="relative" ref={moreRef}>
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((o) => !o)}
                    className="w-9 h-9 rounded-full bg-[#272727] hover:bg-[#383838] text-white flex items-center justify-center cursor-pointer"
                    aria-label="More options"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {moreMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#202020] border border-white/10 shadow-2xl py-1.5 z-40">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setThanksOpen(true);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-xs font-medium text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-rose-400" />
                        <span>Thanks</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setReportModalOpen(true);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-xs font-medium text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <Flag className="w-4 h-4 text-amber-400" />
                        <span>Report</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setOtherOptionsOpen(true);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-xs font-medium text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                        <span>Other options</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Thanks / Report / Other Options Panels */}
            {thanksOpen && (
              <div className="mt-3 p-4 rounded-xl bg-[#181818] border border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white">Send Thanks to {video.channelName}</div>
                  <div className="text-xs text-neutral-400">
                    Show appreciation for this video with a highlighted Super Thanks badge.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {['₹40', '₹100', '₹200'].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setThanksOpen(false);
                        onToast(`Sent ${amt} Super Thanks to ${video.channelName}!`);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                    >
                      {amt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setThanksOpen(false)}
                    className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {reportModalOpen && (
              <div className="mt-3 p-4 rounded-xl bg-[#181818] border border-amber-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-white">Report Video</div>
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Spam or misleading',
                    'Copyright issue',
                    'Harmful or unsafe content',
                    'Violent or abusive content',
                  ].map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setReportReason(reason)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                        reportReason === reason
                          ? 'bg-amber-500 text-black font-semibold'
                          : 'bg-[#272727] text-neutral-200'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setReportModalOpen(false);
                      onToast(`Report submitted (${reportReason}). Thank you.`);
                    }}
                    className="px-4 py-1.5 rounded-full bg-white text-black text-xs font-bold cursor-pointer"
                  >
                    Submit Report
                  </button>
                </div>
              </div>
            )}

            {otherOptionsOpen && (
              <div className="mt-3 p-4 rounded-xl bg-[#181818] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLoopVideo((l) => !l);
                      onToast(`Loop video ${!loopVideo ? 'enabled' : 'disabled'}`);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      loopVideo ? 'bg-white text-black' : 'bg-[#272727] text-white'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>Loop video: {loopVideo ? 'On' : 'Off'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(window.location.origin + video.videoUrl).catch(() => {});
                      onToast('Direct media URL copied');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#272727] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy media URL</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setOtherOptionsOpen(false)}
                  className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Description */}
            <div
              onClick={() => setExpandedDesc((e) => !e)}
              className="mt-3 p-3.5 rounded-xl bg-[#181818] hover:bg-[#202020] cursor-pointer transition-colors"
            >
              <div className="text-xs font-semibold text-white tabular-nums">
                {formatViews(video.views)} · {formatRelativeTime(video.createdAt)} · {video.category}
              </div>
              <p
                className={`text-sm text-neutral-300 mt-1.5 whitespace-pre-wrap ${
                  expandedDesc ? '' : 'line-clamp-2'
                }`}
              >
                {video.description || 'Published on ZetFlix.'}
              </p>
              {video.tags.length > 0 && (
                <div className="text-xs text-sky-400 mt-2">
                  {video.tags.map((t) => `#${t}`).join(' ')}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="mt-6">
              <h2 className="text-base font-bold text-white mb-4 tabular-nums">
                {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
              </h2>
              <form onSubmit={handleComment} className="flex items-center gap-3 mb-6">
                {currentUser && (
                  <MediaImage
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    fallbackType="avatar"
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                )}
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={currentUser ? 'Add a comment...' : 'Login to add a comment...'}
                  className="flex-1 bg-transparent border-b border-white/20 focus:border-white py-2 text-sm text-white outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>

              <div className="space-y-4 pb-8">
                {comments.map((c) => (
                  <div key={c.id} className="flex gap-3">
                    <MediaImage
                      src={c.userAvatar}
                      alt={c.userName}
                      fallbackType="avatar"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <span>@{c.userHandle.replace(/@+/g, '')}</span>
                        <VerifiedBadge verified={c.userVerified} size="xs" />
                        <span className="text-neutral-400 font-normal">
                          {formatRelativeTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-neutral-200 mt-0.5">{c.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Up Next Queue */}
          <aside className="w-full lg:w-[360px] shrink-0 space-y-3 pb-10">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider text-neutral-400">
              Up Next
            </h2>
            {upNext.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectVideo(item)}
                className="flex gap-2.5 cursor-pointer group"
              >
                <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-[#181818] shrink-0">
                  <MediaImage
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute bottom-1 right-1 bg-black/85 text-white text-[10px] font-semibold px-1 py-0.5 rounded tabular-nums">
                    {item.duration}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1 truncate">
                    <span className="truncate">{item.channelName}</span>
                    <VerifiedBadge verified={item.channelVerified} size="xs" />
                  </p>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    {formatViews(item.views)} · {formatRelativeTime(item.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </aside>
        </div>
      </div>
    </div>
  );
}
