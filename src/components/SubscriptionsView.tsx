import { useState } from 'react';
import { Clapperboard, Users } from 'lucide-react';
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
  onToggleSubscribe: (channelId: string) => void;
  onRequireAuth: () => void;
}

export function SubscriptionsView({
  channels,
  videos,
  currentUserId,
  onWatchVideo,
  onWatchShort,
  onOpenChannel,
  onToggleSubscribe,
  onRequireAuth,
}: SubscriptionsViewProps) {
  const [selectedChannelId, setSelectedChannelId] = useState<string>('all');

  const subscribedChannels = channels.filter((c) => c.isSubscribed);
  const subChannelIds = new Set(subscribedChannels.map((c) => c.id));

  const feedItems = videos.filter((v) => {
    if (!subChannelIds.has(v.channelId)) return false;
    if (selectedChannelId === 'all') return true;
    return v.channelId === selectedChannelId;
  });

  const discoverChannels = channels.filter(
    (c) => !c.isSubscribed && c.id !== currentUserId
  );

  if (!currentUserId) {
    return (
      <div className="max-w-3xl space-y-6">
        <div className="py-14 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <Clapperboard className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-white">Login to manage subscriptions</h1>
          <p className="text-xs text-neutral-400 mt-1 mb-5 max-w-md mx-auto">
            Subscribe to creators to see their latest videos and Shorts here. Each subscription adds 1 to the channel’s live subscriber count.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2 rounded-full bg-white text-black text-xs font-semibold cursor-pointer"
          >
            Login with Gmail & Password
          </button>
        </div>

        {channels.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-white">Creator Channels on ZetFlix</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {channels.map((ch) => (
                <div
                  key={ch.id}
                  onClick={() => onOpenChannel(ch.id)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#181818] border border-white/10 cursor-pointer hover:bg-[#222222]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MediaImage
                      src={ch.avatarUrl}
                      alt={ch.name}
                      fallbackType="avatar"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1 truncate">
                        <span className="truncate">{ch.name}</span>
                        <VerifiedBadge verified={ch.isVerified} size="xs" />
                      </div>
                      <div className="text-xs text-neutral-400 tabular-nums">
                        @{ch.handle.replace(/@+/g, '')} · {formatSubscribers(ch.subscriberCount)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequireAuth();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Subscribe
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Subscriptions</h1>
          <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
            {subscribedChannels.length} subscribed{' '}
            {subscribedChannels.length === 1 ? 'channel' : 'channels'}
          </p>
        </div>
      </div>

      {/* Subscribed Channels Bar */}
      {subscribedChannels.length > 0 ? (
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => setSelectedChannelId('all')}
            className={`flex flex-col items-center gap-1.5 px-3 py-2 rounded-xl min-w-[76px] shrink-0 cursor-pointer border transition-colors ${
              selectedChannelId === 'all'
                ? 'bg-[#272727] border-white/30 text-white'
                : 'bg-[#181818] border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <span className="w-11 h-11 rounded-full bg-[#2f2f2f] flex items-center justify-center text-xs font-bold">
              ALL
            </span>
            <span className="text-[11px] font-medium">All ({subscribedChannels.length})</span>
          </button>

          {subscribedChannels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setSelectedChannelId(ch.id)}
              className={`flex flex-col items-center gap-1.5 px-3 py-2 rounded-xl min-w-[84px] max-w-[96px] shrink-0 cursor-pointer border transition-colors ${
                selectedChannelId === ch.id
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
          ))}
        </div>
      ) : (
        <div className="py-10 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <p className="text-sm text-neutral-300">
            You haven’t subscribed to any channels yet. Subscribe to creators below to follow their uploads.
          </p>
        </div>
      )}

      {/* Feed from Subscribed Channels */}
      {subscribedChannels.length > 0 && (
        <section className="space-y-4">
          {feedItems.length === 0 ? (
            <p className="text-sm text-neutral-400">
              No published videos from this selection yet.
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
      )}

      {/* Discover More Channels */}
      {discoverChannels.length > 0 && (
        <section className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-neutral-400" />
            <h2 className="text-base font-bold text-white">Discover Channels</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {discoverChannels.map((ch) => (
              <div
                key={ch.id}
                onClick={() => onOpenChannel(ch.id)}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/10 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MediaImage
                    src={ch.avatarUrl}
                    alt={ch.name}
                    fallbackType="avatar"
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white flex items-center gap-1 truncate">
                      <span className="truncate">{ch.name}</span>
                      <VerifiedBadge verified={ch.isVerified} size="xs" />
                    </div>
                    <div className="text-xs text-neutral-400 tabular-nums">
                      @{ch.handle.replace(/@+/g, '')} · {formatSubscribers(ch.subscriberCount)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSubscribe(ch.id);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Subscribe
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
