import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Radio, Sparkles, Zap } from 'lucide-react';
import type { LiveStreamItem, PostItem, UserSettings, VideoItem } from '../types';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface HomeFeedViewProps {
  videos: VideoItem[];
  shorts: VideoItem[];
  liveStreams: LiveStreamItem[];
  posts: PostItem[];
  activeCategory: string;
  deviceMode: UserSettings['interfaceMode'];
  hasSubscription?: boolean;
  onSelectCategory: (cat: string) => void;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (index: number, mode?: 'player' | 'feed') => void;
  onWatchStream: (stream: LiveStreamItem) => void;
  onOpenChannel: (channelId: string) => void;
  onOpenPosts: () => void;
  onOpenMemberships?: () => void;
}

const CATEGORIES = [
  'All',
  'Music',
  'Gaming',
  'Coding',
  'Study Skills',
  'Audio mixing',
  'Video editing',
  'Tech',
  'Vlogs',
];

export function HomeFeedView({
  videos,
  shorts,
  liveStreams,
  posts,
  activeCategory,
  deviceMode,
  hasSubscription = false,
  onSelectCategory,
  onWatchVideo,
  onWatchShort,
  onWatchStream,
  onOpenChannel,
  onOpenPosts,
  onOpenMemberships,
}: HomeFeedViewProps) {
  const [visibleBlocks, setVisibleBlocks] = useState(2);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const filteredVideos =
    activeCategory === 'All'
      ? videos
      : videos.filter((v) => v.category.toLowerCase() === activeCategory.toLowerCase());

  const filteredShorts =
    activeCategory === 'All'
      ? shorts
      : shorts.filter((s) => s.category.toLowerCase() === activeCategory.toLowerCase());

  const activeLive = liveStreams.filter((s) => s.isLive);
  const shortsPoolForFeed =
    activeCategory === 'All' ? shorts : filteredShorts;

  const totalPossibleBlocks = Math.max(
    1,
    Math.ceil(filteredVideos.length / 6),
    Math.ceil(shortsPoolForFeed.length / 4)
  );
  const renderedBlocks = Math.min(visibleBlocks, totalPossibleBlocks);
  const hasMoreContent = renderedBlocks < totalPossibleBlocks;

  // Reset visible blocks when category changes
  useEffect(() => {
    setVisibleBlocks(2);
  }, [activeCategory]);

  // Unlimited / Infinite Scroll Observer (loads only unique additional blocks when available)
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMoreContent) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleBlocks((prev) => Math.min(totalPossibleBlocks, prev + 1));
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreContent, totalPossibleBlocks]);

  const gridClass =
    deviceMode === 'android' || deviceMode === 'ios'
      ? 'grid grid-cols-1 gap-5'
      : deviceMode === 'tablet'
        ? 'grid grid-cols-1 sm:grid-cols-2 gap-5'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7';

  const shortsGridClass =
    deviceMode === 'android' || deviceMode === 'ios'
      ? 'grid grid-cols-2 gap-3'
      : deviceMode === 'tablet'
        ? 'grid grid-cols-2 sm:grid-cols-3 gap-3.5'
        : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5';

  return (
    <div className="space-y-7">
      {/* Category Filter Bar */}
      <div className="z-sticky-chips flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sticky top-14 z-20 bg-[#0f0f0f]/95 backdrop-blur-md py-2 -mx-4 px-4 md:mx-0 md:px-0">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#f1f1f1] text-[#0f0f0f] font-semibold'
                  : 'bg-[#272727] text-neutral-200 hover:bg-[#383838]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Active Live Streams Section */}
      {activeLive.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold text-white">Live Now</h2>
          </div>
          <div className={gridClass}>
            {activeLive.map((stream) => (
              <article
                key={stream.id}
                className="group cursor-pointer flex flex-col gap-2.5"
                onClick={() => onWatchStream(stream)}
              >
                <div className="relative aspect-video rounded-xl overflow-hidden bg-[#181818]">
                  <MediaImage
                    src={stream.thumbnailUrl}
                    alt={stream.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span>LIVE</span>
                  </div>
                  <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-semibold px-2 py-0.5 rounded tabular-nums">
                    {stream.viewerCount} watching
                  </span>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenChannel(stream.channelId);
                    }}
                    className="w-9 h-9 rounded-full overflow-hidden shrink-0 cursor-pointer"
                  >
                    <MediaImage
                      src={stream.channelAvatar}
                      alt={stream.channelName}
                      fallbackType="avatar"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                      {stream.title}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChannel(stream.channelId);
                      }}
                      className="text-xs text-neutral-400 hover:text-white mt-0.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{stream.channelName}</span>
                      <VerifiedBadge verified={stream.channelVerified} size="xs" />
                    </button>
                    <p className="text-xs text-neutral-400">
                      {stream.category} · Started {formatRelativeTime(stream.startedAt)}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {filteredVideos.length === 0 ? (
        <div className="space-y-7">
          {filteredShorts.length > 0 && (
            <section className="py-5 border-y border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-red-500 fill-current" />
                  <h2 className="text-lg font-bold text-white">Shorts in {activeCategory}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onWatchShort(0, 'player')}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  Play all Shorts
                </button>
              </div>
              <div className={shortsGridClass}>
                {filteredShorts.map((shortItem) => {
                  const globalIdx = shorts.findIndex((s) => s.id === shortItem.id);
                  const useVideoFrame =
                    !shortItem.thumbnailUrl || shortItem.thumbnailUrl.startsWith('/api/artwork/');
                  return (
                    <article
                      key={`cat_short_${shortItem.id}`}
                      onClick={() => onWatchShort(globalIdx >= 0 ? globalIdx : 0, 'player')}
                      className="group cursor-pointer flex flex-col gap-2"
                    >
                      <div className="relative aspect-[9/15] rounded-xl overflow-hidden bg-[#181818]">
                        {useVideoFrame ? (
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
                        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
                          <h4 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
                            {shortItem.title}
                          </h4>
                          <p className="text-[11px] text-neutral-300 mt-0.5 tabular-nums">
                            {formatViews(shortItem.views)}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          <div className="py-12 text-center rounded-2xl bg-[#181818] border border-white/10">
            <p className="text-sm text-neutral-300">No published long videos in "{activeCategory}" yet.</p>
            <p className="text-xs text-neutral-500 mt-1">
              Use Create → Upload video to publish the first one.
            </p>
          </div>
        </div>
      ) : (
        /* Unique Paginated Feed Blocks (Never repeats any video, Short, or post) */
        Array.from({ length: renderedBlocks }).map((_, blockIdx) => {
          const row1Videos = filteredVideos.slice(blockIdx * 6, blockIdx * 6 + 3);
          const row2Videos = filteredVideos.slice(blockIdx * 6 + 3, blockIdx * 6 + 6);
          const shelfShorts = shortsPoolForFeed.slice(blockIdx * 4, blockIdx * 4 + 4);
          const blockPost = blockIdx < posts.length ? posts[blockIdx] : null;

          if (
            row1Videos.length === 0 &&
            row2Videos.length === 0 &&
            shelfShorts.length === 0
          ) {
            return null;
          }

          return (
            <div key={`block_${blockIdx}`} className="space-y-7">
              {row1Videos.length > 0 && (
                <div className={gridClass}>
                  {row1Videos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      onWatch={() => onWatchVideo(video)}
                      onOpenChannel={() => onOpenChannel(video.channelId)}
                    />
                  ))}
                </div>
              )}

              {!hasSubscription && blockIdx === 0 && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-[#1a1f2c] via-[#181818] to-[#23171b] border border-sky-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-extrabold uppercase tracking-wider shrink-0 mt-0.5">
                      Ad
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                        <span>Go Ad-Free on ZetFlix & Unlock Your Blue Tick</span>
                        <BadgeCheck className="w-4 h-4 text-sky-400 shrink-0" />
                      </div>
                      <p className="text-xs text-neutral-300 mt-0.5">
                        Zero pre-roll & feed ads, ZetFlix Blue Tick verification, and 1080p 60 Prime HD while your plan stays active.
                      </p>
                    </div>
                  </div>
                  {onOpenMemberships && (
                    <button
                      type="button"
                      onClick={onOpenMemberships}
                      className="px-4 py-2 rounded-full bg-sky-500 hover:bg-sky-400 text-black text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Remove Ads · Plans from ₹79</span>
                    </button>
                  )}
                </div>
              )}

              {shelfShorts.length > 0 && (
                <section className="py-5 border-y border-white/10 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-red-500 fill-current" />
                      <h2 className="text-lg font-bold text-white">Shorts</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onWatchShort(0, 'player')}
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      Play all Shorts
                    </button>
                  </div>
                  <div className={shortsGridClass}>
                    {shelfShorts.map((shortItem) => {
                      const globalIdx = shorts.findIndex((s) => s.id === shortItem.id);
                      const useVideoFrame =
                        !shortItem.thumbnailUrl || shortItem.thumbnailUrl.startsWith('/api/artwork/');
                      return (
                        <article
                          key={shortItem.id}
                          onClick={() => onWatchShort(globalIdx >= 0 ? globalIdx : 0, 'player')}
                          className="group cursor-pointer flex flex-col gap-2"
                        >
                          <div className="relative aspect-[9/15] rounded-xl overflow-hidden bg-[#181818]">
                            {useVideoFrame ? (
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
                            <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
                              <h4 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
                                {shortItem.title}
                              </h4>
                              <p className="text-[11px] text-neutral-300 mt-0.5 tabular-nums">
                                {formatViews(shortItem.views)}
                              </p>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {row2Videos.length > 0 && (
                <div className={gridClass}>
                  {row2Videos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      onWatch={() => onWatchVideo(video)}
                      onOpenChannel={() => onOpenChannel(video.channelId)}
                    />
                  ))}
                </div>
              )}

              {blockPost && (
                <div
                  onClick={onOpenPosts}
                  className="p-4 rounded-xl bg-[#181818] hover:bg-[#202020] border border-white/10 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <MediaImage
                      src={blockPost.channelAvatar}
                      alt={blockPost.channelName}
                      fallbackType="avatar"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-neutral-400 flex items-center gap-1 flex-wrap">
                        <span className="font-semibold text-white">{blockPost.channelName}</span>
                        <VerifiedBadge verified={blockPost.channelVerified} size="xs" />
                        <span>· {blockPost.postType.toUpperCase()} · {formatRelativeTime(blockPost.createdAt)}</span>
                      </div>
                      <p className="text-sm text-neutral-200 mt-1 line-clamp-2">
                        {blockPost.content}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-sky-400 whitespace-nowrap shrink-0">
                    Open post →
                  </span>
                </div>
              )}
            </div>
          );
        })
      )}

      {/* Unlimited Scroll Sentinel */}
      {hasMoreContent && (
        <div ref={sentinelRef} className="h-12 flex items-center justify-center">
          <span className="text-xs text-neutral-500">Loading more videos on ZetFlix...</span>
        </div>
      )}
    </div>
  );
}

export function VideoCard({
  video,
  onWatch,
  onOpenChannel,
}: {
  video: VideoItem;
  onWatch: () => void;
  onOpenChannel: () => void;
}) {
  const useVideoFrame = !video.thumbnailUrl || video.thumbnailUrl.startsWith('/api/artwork/');
  return (
    <article onClick={onWatch} className="group cursor-pointer flex flex-col gap-2.5">
      <div className="relative aspect-video rounded-xl overflow-hidden bg-[#181818]">
        {useVideoFrame ? (
          <video
            src={`${video.videoUrl}#t=0.5`}
            muted
            playsInline
            preload="metadata"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <MediaImage
            src={video.thumbnailUrl}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        )}
        <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
          {video.duration}
        </span>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChannel();
          }}
          className="w-9 h-9 rounded-full overflow-hidden shrink-0 cursor-pointer"
          aria-label={`Open ${video.channelName} channel`}
        >
          <MediaImage
            src={video.channelAvatar}
            alt={video.channelName}
            fallbackType="avatar"
            className="w-full h-full object-cover"
          />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-white line-clamp-2 leading-snug group-hover:text-neutral-100">
            {video.title}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenChannel();
            }}
            className="text-xs text-neutral-400 hover:text-white mt-1 flex items-center gap-1 truncate cursor-pointer"
          >
            <span className="truncate">{video.channelName}</span>
            <VerifiedBadge verified={video.channelVerified} size="xs" />
            <span className="shrink-0">· {formatSubscribers(video.channelSubscriberCount)}</span>
          </button>
          <p className="text-xs text-neutral-400 tabular-nums">
            {formatViews(video.views)} · {formatRelativeTime(video.createdAt)}
          </p>
        </div>
      </div>
    </article>
  );
}
