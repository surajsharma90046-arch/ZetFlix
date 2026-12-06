import { Radio, SearchX, Zap } from 'lucide-react';
import type { LiveStreamItem, SearchResults, VideoItem } from '../types';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface SearchResultsViewProps {
  results: SearchResults | null;
  loading: boolean;
  currentUserId: string | null;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onWatchStream: (stream: LiveStreamItem) => void;
  onOpenChannel: (channelId: string) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenPosts: () => void;
}

export function SearchResultsView({
  results,
  loading,
  currentUserId,
  onWatchVideo,
  onWatchShort,
  onWatchStream,
  onOpenChannel,
  onToggleSubscribe,
  onOpenPosts,
}: SearchResultsViewProps) {
  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-neutral-400">
        Searching ZetFlix...
      </div>
    );
  }

  if (!results) return null;

  const totalMatches =
    results.videos.length +
    results.shorts.length +
    results.streams.length +
    results.channels.length +
    results.posts.length;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-lg font-bold text-white">
          Search results for "{results.query}"
        </h1>
        <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
          Showing {totalMatches} relevant {totalMatches === 1 ? 'result' : 'results'}
        </p>
      </div>

      {totalMatches === 0 && (
        <div className="py-16 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <SearchX className="w-10 h-10 text-neutral-500 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-white">
            No relevant videos or channels found
          </h2>
          <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
            Nothing matched "{results.query}". Try a different keyword, creator handle, or category.
          </p>
        </div>
      )}

      {/* Matching Channels */}
      {results.channels.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-300">Channels</h2>
          <div className="space-y-2.5">
            {results.channels.map((ch) => (
              <div
                key={ch.id}
                onClick={() => onOpenChannel(ch.id)}
                className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <MediaImage
                    src={ch.avatarUrl}
                    alt={ch.name}
                    fallbackType="avatar"
                    className="w-14 h-14 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-white flex items-center gap-1.5 truncate">
                      <span className="truncate">{ch.name}</span>
                      <VerifiedBadge verified={ch.isVerified} size="sm" />
                    </h3>
                    <p className="text-xs text-neutral-400 tabular-nums">
                      @{ch.handle.replace(/@+/g, '')} · {formatSubscribers(ch.subscriberCount)} · {ch.videoCount} videos
                    </p>
                    {ch.bio && (
                      <p className="text-xs text-neutral-400 mt-1 line-clamp-1">{ch.bio}</p>
                    )}
                  </div>
                </div>
                {currentUserId !== ch.id && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSubscribe(ch.id);
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                      ch.isSubscribed
                        ? 'bg-[#272727] text-white'
                        : 'bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    {ch.isSubscribed ? 'Subscribed' : 'Subscribe'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matching Live Streams */}
      {results.streams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-red-400 flex items-center gap-1.5">
            <Radio className="w-4 h-4" />
            <span>Live Streams</span>
          </h2>
          <div className="space-y-3">
            {results.streams.map((st) => (
              <div
                key={st.id}
                onClick={() => onWatchStream(st)}
                className="flex flex-col sm:flex-row gap-4 p-3 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer"
              >
                <div className="relative w-full sm:w-60 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                  <MediaImage
                    src={st.thumbnailUrl}
                    alt={st.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    LIVE
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-white line-clamp-2">{st.title}</h3>
                  <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1 flex-wrap">
                    <span>{st.channelName}</span>
                    <VerifiedBadge verified={st.channelVerified} size="xs" />
                    <span>· {st.viewerCount} watching · {st.category}</span>
                  </p>
                  {st.description && (
                    <p className="text-xs text-neutral-400 mt-2 line-clamp-2">{st.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matching Videos */}
      {results.videos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-300">Videos</h2>
          <div className="space-y-3">
            {results.videos.map((v) => (
              <div
                key={v.id}
                onClick={() => onWatchVideo(v)}
                className="flex flex-col sm:flex-row gap-4 p-3 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer"
              >
                <div className="relative w-full sm:w-60 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                  {!v.thumbnailUrl || v.thumbnailUrl.startsWith('/api/artwork/') ? (
                    <video
                      src={`${v.videoUrl}#t=0.5`}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MediaImage
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
                    {v.duration}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-white line-clamp-2">{v.title}</h3>
                  <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                    {formatViews(v.views)} · {formatRelativeTime(v.createdAt)} · {v.category}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenChannel(v.channelId);
                    }}
                    className="flex items-center gap-2 mt-2.5 cursor-pointer"
                  >
                    <MediaImage
                      src={v.channelAvatar}
                      alt={v.channelName}
                      fallbackType="avatar"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs text-neutral-300 hover:text-white inline-flex items-center gap-1">
                      <span>{v.channelName}</span>
                      <VerifiedBadge verified={v.channelVerified} size="xs" />
                    </span>
                  </button>
                  {v.description && (
                    <p className="text-xs text-neutral-400 mt-2 line-clamp-2">{v.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matching Shorts */}
      {results.shorts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-300 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-red-500" />
            <span>Shorts</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {results.shorts.map((s) => (
              <div
                key={s.id}
                onClick={() => onWatchShort(s)}
                className="cursor-pointer group"
              >
                <div className="relative aspect-[9/15] rounded-xl overflow-hidden bg-[#181818]">
                  {!s.thumbnailUrl || s.thumbnailUrl.startsWith('/api/artwork/') ? (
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
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 to-transparent">
                    <h4 className="text-xs font-semibold text-white line-clamp-2">{s.title}</h4>
                    <p className="text-[11px] text-neutral-300 mt-0.5 tabular-nums">
                      {formatViews(s.views)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matching Posts */}
      {results.posts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-300">Community Posts</h2>
          <div className="space-y-2.5">
            {results.posts.map((p) => (
              <div
                key={p.id}
                onClick={onOpenPosts}
                className="p-4 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer"
              >
                <div className="text-xs text-neutral-400 mb-1 flex items-center gap-1 flex-wrap">
                  <span>{p.channelName}</span>
                  <VerifiedBadge verified={p.channelVerified} size="xs" />
                  <span>· {p.postType.toUpperCase()} · {formatRelativeTime(p.createdAt)}</span>
                </div>
                <p className="text-sm text-white line-clamp-3">{p.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
