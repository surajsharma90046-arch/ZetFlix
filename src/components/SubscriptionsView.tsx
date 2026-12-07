import { useState } from 'react';
import { Clapperboard, ExternalLink, Film, PlaySquare } from 'lucide-react';
import type { ChannelProfile, VideoItem } from '../types';
import { formatRelativeTime, formatSubscribers, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface SubscriptionsViewProps {
  channels: ChannelProfile[];
  videos: VideoItem[];
  currentUserId: string | null;
  onWatchVideo: (video: VideoItem) => void;
  onWatchShort: (shortItem: VideoItem) => void;
  onOpenChannel: (channelId: string) => void;
  onToggleSubscribe?: (channelId: string) => void;
  onRequireAuth: () => void;
}

export function SubscriptionsView({
  channels,
  videos,
  currentUserId,
  onWatchVideo,
  onWatchShort,
  onOpenChannel,
  onRequireAuth,
}: SubscriptionsViewProps) {
  const [selectedChannelId, setSelectedChannelId] = useState<string>('all');
  const [channelSection, setChannelSection] = useState<'videos' | 'overview'>('overview');

  const subscribedChannels = channels.filter((c) => c.isSubscribed);
  const subChannelIds = new Set(subscribedChannels.map((c) => c.id));

  const selectedChannel =
    selectedChannelId !== 'all'
      ? subscribedChannels.find((c) => c.id === selectedChannelId) ?? null
      : null;

  const feedItems = videos.filter((v) => {
    if (!subChannelIds.has(v.channelId)) return false;
    if (selectedChannel) return v.channelId === selectedChannel.id;
    return true;
  });

  if (!currentUserId) {
    return (
      <div className="max-w-3xl space-y-6">
        <div className="py-14 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <Clapperboard className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-white">Login to manage subscriptions</h1>
          <p className="text-xs text-neutral-400 mt-1 mb-5 max-w-md mx-auto">
            Subscribe to creators to see only your subscribed channels and their videos here.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2 rounded-full bg-white text-black text-xs font-semibold cursor-pointer"
          >
            Login with Gmail & Password
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Subscriptions</h1>
          <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
            {subscribedChannels.length} subscribed{' '}
            {subscribedChannels.length === 1 ? 'channel' : 'channels'}
          </p>
        </div>
      </div>

      {/* Subscribed Channels Bar ONLY (no Discover Channels) */}
      {subscribedChannels.length > 0 ? (
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setSelectedChannelId('all');
              setChannelSection('overview');
            }}
            className={`flex flex-col items-center gap-1.5 px-3 py-2 rounded-xl min-w-[76px] shrink-0 cursor-pointer border transition-colors ${
              !selectedChannel
                ? 'bg-[#272727] border-white/30 text-white'
                : 'bg-[#181818] border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <span className="w-11 h-11 rounded-full bg-[#2f2f2f] flex items-center justify-center text-xs font-bold">
              ALL
            </span>
            <span className="text-[11px] font-medium">All ({subscribedChannels.length})</span>
          </button>

          {subscribedChannels.map((ch) => {
            const active = selectedChannel?.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedChannelId(ch.id);
                  setChannelSection('overview');
                }}
                className={`flex flex-col items-center gap-1.5 px-3 py-2 rounded-xl min-w-[84px] max-w-[100px] shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#272727] border-white/30 text-white'
                    : 'bg-[#181818] border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                <MediaImage
                  src={ch.avatarUrl}
                  alt={ch.name}
                  fallbackType="avatar"
                  className="w-11 h-11 rounded-full object-cover"
                />
                <span className="text-[11px] font-medium truncate w-full text-center">
                  {ch.name}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <Clapperboard className="w-9 h-9 text-neutral-500 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-neutral-300">
            You haven&apos;t subscribed to any channels yet.
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            When you subscribe to channels, they and their videos will appear here.
          </p>
        </div>
      )}

      {/* When a Subscribed Channel is Clicked: Show Two Options -> "Channel Videos" and "Channel View" */}
      {selectedChannel ? (
        <section className="space-y-5">
          <div className="p-5 rounded-2xl bg-[#181818] border border-white/10 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <MediaImage
                  src={selectedChannel.avatarUrl}
                  alt={selectedChannel.name}
                  fallbackType="avatar"
                  className="w-14 h-14 rounded-full object-cover shrink-0 border border-white/10"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-lg font-extrabold text-white truncate">
                      {selectedChannel.name}
                    </h2>
                    <VerifiedBadge verified={selectedChannel.isVerified} size="sm" />
                  </div>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    @{selectedChannel.handle.replace(/@+/g, '')} ·{' '}
                    {formatSubscribers(selectedChannel.subscriberCount)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedChannelId('all');
                  setChannelSection('overview');
                }}
                className="px-3.5 py-1.5 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
              >
                All Subscriptions
              </button>
            </div>

            {/* Two Clear Options: "Channel Videos" and "Channel View" */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChannelSection('videos')}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition cursor-pointer ${
                  channelSection === 'videos'
                    ? 'bg-red-600/20 border-red-500 text-white'
                    : 'bg-[#0f0f0f] border-white/10 text-neutral-200 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-red-600/20 text-red-400 flex items-center justify-center shrink-0">
                    <PlaySquare className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">Channel Videos</div>
                    <div className="text-xs text-neutral-400">
                      View all videos from {selectedChannel.name} in a line ({feedItems.length})
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenChannel(selectedChannel.id)}
                className="flex items-center justify-between gap-3 p-4 rounded-xl border border-white/10 bg-[#0f0f0f] text-neutral-200 hover:bg-white/5 text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                    <ExternalLink className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">Channel View</div>
                    <div className="text-xs text-neutral-400">
                      Go to {selectedChannel.name}&apos;s main channel page
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Selected Channel Videos displayed in a single vertical line */}
          {channelSection === 'videos' && (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-red-500" />
                <span>Channel Videos — {selectedChannel.name}</span>
              </h3>

              {feedItems.length === 0 ? (
                <div className="py-10 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
                  <p className="text-sm text-neutral-400">
                    No videos uploaded by {selectedChannel.name} yet.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {feedItems.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => (item.isShort ? onWatchShort(item) : onWatchVideo(item))}
                      className="flex flex-col sm:flex-row gap-3.5 p-3 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer transition-colors group"
                    >
                      <div className="relative w-full sm:w-56 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                        <MediaImage
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                        />
                        <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
                          {item.isShort ? `SHORT · ${item.duration}` : item.duration}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-center">
                        <h4 className="text-sm sm:text-base font-semibold text-white line-clamp-2 leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                          {formatViews(item.views)} · {formatRelativeTime(item.createdAt)}
                        </p>
                        {item.description ? (
                          <p className="text-xs text-neutral-400 mt-1.5 line-clamp-2">
                            {item.description}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        /* Feed showing ONLY videos from Subscribed Channels */
        subscribedChannels.length > 0 && (
          <section className="space-y-4">
            {feedItems.length === 0 ? (
              <p className="text-sm text-neutral-400">
                No published videos from your subscribed channels yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {feedItems.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => (item.isShort ? onWatchShort(item) : onWatchVideo(item))}
                    className="cursor-pointer group flex flex-col gap-2.5"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-[#181818]">
                      <MediaImage
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                      <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums">
                        {item.isShort ? `SHORT · ${item.duration}` : item.duration}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenChannel(item.channelId);
                        }}
                        className="w-9 h-9 rounded-full overflow-hidden shrink-0 cursor-pointer"
                      >
                        <MediaImage
                          src={item.channelAvatar}
                          alt={item.channelName}
                          fallbackType="avatar"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1 truncate">
                          <span className="truncate">{item.channelName}</span>
                          <VerifiedBadge verified={item.channelVerified} size="xs" />
                          <span>· {formatSubscribers(item.channelSubscriberCount)}</span>
                        </p>
                        <p className="text-xs text-neutral-400 tabular-nums">
                          {formatViews(item.views)} · {formatRelativeTime(item.createdAt)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )
      )}
    </div>
  );
}
