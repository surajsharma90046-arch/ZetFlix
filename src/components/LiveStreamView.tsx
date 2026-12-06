import { useEffect, useRef, useState } from 'react';
import {
  acquireCameraAndMicStream,
  pausePersistentCameraStream,
} from '../lib/mediaPermissions';
import {
  Camera,
  MonitorUp,
  Radio,
  Send,
  Sparkles,
  Square,
  Users,
  ArrowLeft,
} from 'lucide-react';
import type { AuthUser, LiveChatMessage, LiveStreamItem, VideoItem } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatSubscribers } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface LiveStreamViewProps {
  streams: LiveStreamItem[];
  activeStream: LiveStreamItem | null;
  currentUser: AuthUser | null;
  wsSocket: WebSocket | null;
  hideBackButton?: boolean;
  onSelectStream: (stream: LiveStreamItem | null) => void;
  onStartNewLive: () => void;
  onStreamEnded: (streamId: string, vod: VideoItem | null) => void;
  onToggleSubscribe: (channelId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export function LiveStreamView({
  streams,
  activeStream,
  currentUser,
  wsSocket,
  hideBackButton = false,
  onSelectStream,
  onStartNewLive,
  onStreamEnded,
  onToggleSubscribe,
  onOpenChannel,
  onRequireAuth,
  onToast,
}: LiveStreamViewProps) {
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [viewerCount, setViewerCount] = useState(activeStream?.viewerCount ?? 0);
  const [remoteFrame, setRemoteFrame] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'camera' | 'screen' | 'studio'>('studio');
  const [isRecording, setIsRecording] = useState(false);
  const [ending, setEnding] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const studioCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(Date.now());
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const isBroadcaster = Boolean(
    activeStream && currentUser && activeStream.channelId === currentUser.id && activeStream.isLive
  );

  // Sync viewer count & load initial chat history
  useEffect(() => {
    if (!activeStream) return;
    setViewerCount(activeStream.viewerCount);
    setRemoteFrame(null);
    startedAtRef.current = new Date(activeStream.startedAt).getTime();

    api
      .getStreamChat(activeStream.id)
      .then((res) => setChatMessages(res.messages))
      .catch(() => setChatMessages([]));

    if (wsSocket && wsSocket.readyState === WebSocket.OPEN) {
      wsSocket.send(
        JSON.stringify({
          event: 'stream:join',
          payload: {
            streamId: activeStream.id,
            role: isBroadcaster ? 'broadcaster' : 'viewer',
          },
        })
      );
    }

    return () => {
      if (wsSocket && wsSocket.readyState === WebSocket.OPEN) {
        wsSocket.send(JSON.stringify({ event: 'stream:leave', payload: {} }));
      }
    };
  }, [activeStream?.id, isBroadcaster, wsSocket]);

  // Listen to WebSocket events for chat, viewers, and live frames
  useEffect(() => {
    if (!wsSocket || !activeStream) return;
    const onMessage = (ev: MessageEvent) => {
      try {
        const msg = JSON.parse(ev.data) as { event: string; payload: any };
        if (msg.event === 'stream:viewers' && msg.payload.streamId === activeStream.id) {
          setViewerCount(msg.payload.viewerCount);
        } else if (msg.event === 'stream:chat' && msg.payload.streamId === activeStream.id) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.payload.id)) return prev;
            return [...prev, msg.payload];
          });
        } else if (msg.event === 'stream:frame' && msg.payload.streamId === activeStream.id) {
          setRemoteFrame(msg.payload.frame);
        } else if (msg.event === 'stream:ended' && msg.payload.streamId === activeStream.id) {
          onToast('Live stream has ended');
          onStreamEnded(activeStream.id, msg.payload.vodVideo ?? null);
        }
      } catch {
        // Ignore malformed packets
      }
    };
    wsSocket.addEventListener('message', onMessage);
    return () => wsSocket.removeEventListener('message', onMessage);
  }, [wsSocket, activeStream?.id, onStreamEnded, onToast]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  // Broadcaster source loop: Camera / Screen / Studio Canvas -> WebSocket frames
  useEffect(() => {
    if (!isBroadcaster || !activeStream) return;

    let cancelled = false;
    let frameTimer: number | null = null;
    let animId = 0;

    let mediaSourceKind: 'camera' | 'screen' | 'studio' = 'studio';
    const stopMedia = () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (mediaSourceKind === 'camera') {
        pausePersistentCameraStream();
      } else {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      }
      mediaStreamRef.current = null;
      setIsRecording(false);
    };

    const startBroadcastLoop = async () => {
      stopMedia();
      recordedChunksRef.current = [];
      mediaSourceKind = sourceMode;

      if (sourceMode === 'camera' || sourceMode === 'screen') {
        try {
          const stream =
            sourceMode === 'camera'
              ? await acquireCameraAndMicStream()
              : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          if (cancelled) {
            if (sourceMode === 'camera') pausePersistentCameraStream();
            else stream.getTracks().forEach((t) => t.stop());
            return;
          }
          mediaStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            localVideoRef.current.play().catch(() => {});
          }
          if (typeof MediaRecorder !== 'undefined') {
            try {
              const recorder = new MediaRecorder(stream);
              recorder.ondataavailable = (e) => {
                if (e.data.size > 0) recordedChunksRef.current.push(e.data);
              };
              recorder.start(1000);
              mediaRecorderRef.current = recorder;
              setIsRecording(true);
            } catch {
              // Recording optional
            }
          }
        } catch {
          onToast('Camera or screen permission unavailable — using Studio Broadcast Canvas');
          setSourceMode('studio');
          return;
        }
      }

      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = 640;
      captureCanvas.height = 360;
      const capCtx = captureCanvas.getContext('2d');

      const drawStudio = (now: number) => {
        if (cancelled) return;
        const canvas = studioCanvasRef.current;
        if (sourceMode === 'studio' && canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, '#0f1016');
            grad.addColorStop(1, '#1c1117');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = '#ffffff';
            ctx.font = '700 26px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(activeStream.title, w / 2, h / 2 - 20);

            ctx.fillStyle = '#a3a3a3';
            ctx.font = '500 15px system-ui, sans-serif';
            ctx.fillText(`@${activeStream.channelHandle.replace(/@+/g, '')} · Live on ZetFlix`, w / 2, h / 2 + 12);

            const bars = 28;
            const bw = 8;
            const sx = w / 2 - (bars * 14) / 2;
            ctx.fillStyle = '#ef4444';
            for (let i = 0; i < bars; i++) {
              const bh = (Math.sin(now * 0.008 + i * 0.5) * 0.5 + 0.5) * 34 + 6;
              ctx.fillRect(sx + i * 14, h * 0.72 - bh, bw, bh);
            }
          }
        }
        animId = requestAnimationFrame(drawStudio);
      };

      animId = requestAnimationFrame(drawStudio);

      frameTimer = window.setInterval(() => {
        if (!wsSocket || wsSocket.readyState !== WebSocket.OPEN || !capCtx) return;
        if (sourceMode === 'studio' && studioCanvasRef.current) {
          capCtx.drawImage(studioCanvasRef.current, 0, 0, 640, 360);
        } else if (localVideoRef.current && localVideoRef.current.readyState >= 2) {
          capCtx.drawImage(localVideoRef.current, 0, 0, 640, 360);
        } else {
          return;
        }
        const frame = captureCanvas.toDataURL('image/jpeg', 0.55);
        wsSocket.send(
          JSON.stringify({
            event: 'stream:frame',
            payload: { streamId: activeStream.id, frame },
          })
        );
      }, 280);
    };

    startBroadcastLoop();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      if (frameTimer !== null) clearInterval(frameTimer);
      stopMedia();
    };
  }, [isBroadcaster, activeStream?.id, sourceMode, wsSocket]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!chatInput.trim() || !activeStream || !wsSocket) return;
    if (wsSocket.readyState !== WebSocket.OPEN) {
      onToast('Reconnecting chat...');
      return;
    }
    wsSocket.send(
      JSON.stringify({
        event: 'stream:chat',
        payload: { streamId: activeStream.id, text: chatInput.trim() },
      })
    );
    setChatInput('');
  };

  const handleEndBroadcast = async (publishVod: boolean) => {
    if (!activeStream) return;
    setEnding(true);
    try {
      let recordingUrl: string | undefined;
      if (publishVod && recordedChunksRef.current.length > 0) {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const file = new File([blob], `live_${activeStream.id}.webm`, { type: 'video/webm' });
        const up = await api.uploadFile(file);
        recordingUrl = up.url;
      } else if (publishVod) {
        recordingUrl = 'procedural:cinema';
      }

      const elapsedSec = Math.max(15, Math.floor((Date.now() - startedAtRef.current) / 1000));
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const duration = `${mins}:${secs.toString().padStart(2, '0')}`;

      const res = await api.endStream(activeStream.id, {
        recordingUrl,
        duration,
        publishVod,
      });
      onStreamEnded(activeStream.id, res.vodVideo);
      onToast(publishVod ? 'Stream ended and published as a video!' : 'Live stream ended');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to end stream');
    } finally {
      setEnding(false);
    }
  };

  if (activeStream) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!hideBackButton && (
            <button
              type="button"
              onClick={() => onSelectStream(null)}
              className="hidden md:inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Live Streams</span>
            </button>
          )}

          {isBroadcaster && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('camera')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  sourceMode === 'camera' ? 'bg-white text-black' : 'bg-[#272727] text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('screen')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  sourceMode === 'screen' ? 'bg-white text-black' : 'bg-[#272727] text-white'
                }`}
              >
                <MonitorUp className="w-3.5 h-3.5" />
                <span>Screen</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('studio')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  sourceMode === 'studio' ? 'bg-white text-black' : 'bg-[#272727] text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Studio Canvas</span>
              </button>
              <button
                type="button"
                disabled={ending}
                onClick={() => handleEndBroadcast(true)}
                className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{ending ? 'Ending...' : 'End & Publish Replay'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Stream Stage */}
          <div className="lg:col-span-2 space-y-3">
            <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10">
              {isBroadcaster ? (
                sourceMode === 'studio' ? (
                  <canvas ref={studioCanvasRef} width={960} height={540} className="w-full h-full object-cover" />
                ) : (
                  <video ref={localVideoRef} muted autoPlay playsInline className="w-full h-full object-cover" />
                )
              ) : remoteFrame ? (
                <img src={remoteFrame} alt={activeStream.title} className="w-full h-full object-cover" />
              ) : (
                <MediaImage
                  src={activeStream.thumbnailUrl}
                  alt={activeStream.title}
                  className="w-full h-full object-cover opacity-80"
                />
              )}

              <div className="absolute top-3 left-3 flex items-center gap-2">
                {activeStream.isLive ? (
                  <span className="flex items-center gap-1.5 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>LIVE</span>
                  </span>
                ) : (
                  <span className="bg-neutral-800 text-neutral-300 text-xs font-semibold px-2.5 py-1 rounded">
                    ENDED
                  </span>
                )}
                <span className="flex items-center gap-1.5 bg-black/75 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  <span>{viewerCount} watching</span>
                </span>
                {isBroadcaster && isRecording && (
                  <span className="bg-black/75 text-emerald-400 text-xs font-semibold px-2.5 py-1 rounded">
                    REC
                  </span>
                )}
              </div>
            </div>

            <h1 className="text-xl font-bold text-white">{activeStream.title}</h1>
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenChannel(activeStream.channelId)}
                  className="w-10 h-10 rounded-full overflow-hidden cursor-pointer shrink-0"
                >
                  <MediaImage
                    src={activeStream.channelAvatar}
                    alt={activeStream.channelName}
                    fallbackType="avatar"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenChannel(activeStream.channelId)}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:underline cursor-pointer"
                  >
                    <span>{activeStream.channelName}</span>
                    <VerifiedBadge verified={activeStream.channelVerified} size="sm" />
                  </button>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    {formatSubscribers(activeStream.channelSubscriberCount)} · {activeStream.category}
                  </p>
                </div>
                {currentUser?.id !== activeStream.channelId && (
                  <button
                    type="button"
                    onClick={() => onToggleSubscribe(activeStream.channelId)}
                    className={`ml-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                      activeStream.isSubscribed
                        ? 'bg-[#272727] text-white'
                        : 'bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    {activeStream.isSubscribed ? 'Subscribed' : 'Subscribe'}
                  </button>
                )}
              </div>
            </div>
            {activeStream.description && (
              <p className="text-sm text-neutral-300">{activeStream.description}</p>
            )}
          </div>

          {/* Real-Time Live Chat */}
          <aside className="rounded-xl bg-[#181818] border border-white/10 flex flex-col h-[460px] lg:h-[540px]">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Live Chat</h2>
              <span className="text-xs text-neutral-400 tabular-nums">{viewerCount} active</span>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-8">
                  Welcome to live chat. Say hello to {activeStream.channelName}!
                </p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="flex items-start gap-2.5">
                    <MediaImage
                      src={m.userAvatar}
                      alt={m.userName}
                      fallbackType="avatar"
                      className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 text-xs leading-relaxed">
                      <span className="font-semibold text-neutral-300 mr-1.5 inline-flex items-center gap-1">
                        <span>@{m.userHandle.replace(/@+/g, '')}</span>
                        <VerifiedBadge verified={m.userVerified} size="xs" />
                      </span>
                      <span className="text-white break-words">{m.text}</span>
                    </div>
                  </div>
                ))
              )}
              <div ref={chatBottomRef} />
            </div>
            <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={currentUser ? 'Chat live...' : 'Login to chat...'}
                className="flex-1 bg-[#0f0f0f] border border-white/10 rounded-full px-3.5 py-2 text-xs text-white outline-none focus:border-white/30"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Send chat message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        </div>
      </div>
    );
  }

  const activeStreams = streams.filter((s) => s.isLive);
  const pastStreams = streams.filter((s) => !s.isLive);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-red-500" />
            <span>Live Streams</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Watch live broadcasts or start streaming from your camera, screen, or studio canvas.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewLive}
          className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <Radio className="w-4 h-4" />
          <span>Go Live Now</span>
        </button>
      </div>

      {activeStreams.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-2xl bg-[#181818] border border-white/10">
          <Radio className="w-10 h-10 text-neutral-500 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-white">No channels are live right now</h2>
          <p className="text-xs text-neutral-400 mt-1 mb-4">
            Start a broadcast to stream live video and real-time chat to other users.
          </p>
          <button
            type="button"
            onClick={onStartNewLive}
            className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
          >
            Start Live Broadcast
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeStreams.map((st) => (
            <article
              key={st.id}
              onClick={() => onSelectStream(st)}
              className="cursor-pointer group space-y-2.5"
            >
              <div className="relative aspect-video rounded-xl overflow-hidden bg-[#181818]">
                <MediaImage
                  src={st.thumbnailUrl}
                  alt={st.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <span className="absolute top-2.5 left-2.5 bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded">
                  LIVE
                </span>
                <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[11px] font-semibold px-2 py-0.5 rounded tabular-nums">
                  {st.viewerCount} watching
                </span>
              </div>
              <div className="flex gap-3">
                <MediaImage
                  src={st.channelAvatar}
                  alt={st.channelName}
                  fallbackType="avatar"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white line-clamp-2">{st.title}</h3>
                  <p className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1 flex-wrap">
                    <span>{st.channelName}</span>
                    <VerifiedBadge verified={st.channelVerified} size="xs" />
                    <span>· {st.category} · {formatRelativeTime(st.startedAt)}</span>
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {pastStreams.length > 0 && (
        <section className="pt-4 border-t border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-neutral-300">Recent Live Sessions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pastStreams.map((st) => (
              <div
                key={st.id}
                onClick={() => onSelectStream(st)}
                className="p-3.5 rounded-xl bg-[#181818] border border-white/10 cursor-pointer hover:bg-[#202020]"
              >
                <div className="text-xs text-neutral-400 mb-1">
                  {st.channelName} · Ended {formatRelativeTime(st.endedAt || st.startedAt)}
                </div>
                <div className="text-sm font-semibold text-white line-clamp-1">{st.title}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
