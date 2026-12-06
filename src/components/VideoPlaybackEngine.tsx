import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Gauge,
  Maximize,
  Minimize,
  Pause,
  Play,
  Settings,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { UserSettings, VideoQualityOption } from '../types';
import { formatDurationSeconds } from '../lib/format';

export const PLAYBACK_SPEEDS = [0.125, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export const VIDEO_QUALITIES: VideoQualityOption[] = [
  'Auto',
  '144p',
  '240p',
  '360p',
  '480p',
  '720p 60',
  '1080p 60 HD',
  '1080p 60 Prime HD',
];

interface VideoPlaybackEngineProps {
  src: string;
  primeSrc?: string;
  poster?: string;
  title: string;
  description?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  isShort?: boolean;
  durationLabel?: string;
  autoplayEnabled?: boolean;
  subtitlesEnabled?: boolean;
  stableVolume?: boolean;
  volumeBoost?: boolean;
  playbackSpeed?: number;
  quality?: VideoQualityOption;
  hasSubscription?: boolean;
  onUpdateSettings?: (patch: Partial<UserSettings>) => void;
  onRequireSubscription?: () => void;
  onEnded?: () => void;
  onClickStage?: () => void;
  onToast?: (msg: string) => void;
}

export function VideoPlaybackEngine({
  src,
  primeSrc,
  poster,
  title,
  description,
  autoPlay = true,
  muted = false,
  loop = false,
  isShort = false,
  autoplayEnabled = true,
  subtitlesEnabled = false,
  stableVolume = false,
  volumeBoost = false,
  playbackSpeed = 1,
  quality = 'Auto',
  hasSubscription = false,
  onUpdateSettings,
  onRequireSubscription,
  onEnded,
  onClickStage,
  onToast,
}: VideoPlaybackEngineProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Web Audio nodes for Stable Volume + Volume Boost
  const audioCtxRef = useRef<AudioContext | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceConnectedRef = useRef(false);

  const [playing, setPlaying] = useState(autoPlay);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [localMuted, setLocalMuted] = useState(muted);
  const [localLoop, setLocalLoop] = useState(loop);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [localAutoplay, setLocalAutoplay] = useState(autoplayEnabled);
  const [localCC, setLocalCC] = useState(subtitlesEnabled);
  const [localStableVolume, setLocalStableVolume] = useState(stableVolume);
  const [localVolumeBoost, setLocalVolumeBoost] = useState(volumeBoost);
  const [localSpeed, setLocalSpeed] = useState(playbackSpeed);
  const [localQuality, setLocalQuality] = useState<VideoQualityOption>(quality);

  const [sleepOption, setSleepOption] = useState<'off' | 'end' | number>('off');
  const [sleepRemainingSecs, setSleepRemainingSecs] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSubmenu, setSettingsSubmenu] = useState<'root' | 'speed' | 'quality' | 'sleep'>('root');
  const [adActive, setAdActive] = useState(() => !hasSubscription && !isShort);
  const [adCountdown, setAdCountdown] = useState(5);

  useEffect(() => {
    setLocalMuted(muted);
  }, [muted]);

  useEffect(() => {
    setLocalLoop(loop);
  }, [loop]);

  useEffect(() => {
    setLocalAutoplay(autoplayEnabled);
  }, [autoplayEnabled]);

  useEffect(() => {
    setLocalCC(subtitlesEnabled);
  }, [subtitlesEnabled]);

  useEffect(() => {
    setLocalStableVolume(stableVolume);
  }, [stableVolume]);

  useEffect(() => {
    setLocalVolumeBoost(volumeBoost);
  }, [volumeBoost]);

  useEffect(() => {
    setLocalSpeed(playbackSpeed);
  }, [playbackSpeed]);

  useEffect(() => {
    setLocalQuality(quality);
  }, [quality]);

  const effectiveSrc =
    hasSubscription && localQuality === '1080p 60 Prime HD' && primeSrc ? primeSrc : src;

  useEffect(() => {
    setCurrentTime(0);
    setSettingsOpen(false);
    setSettingsSubmenu('root');
    if (!hasSubscription && !isShort) {
      setAdActive(true);
      setAdCountdown(5);
    } else {
      setAdActive(false);
    }
  }, [effectiveSrc, hasSubscription, isShort]);

  // Countdown timer for skippable pre-roll ad (non-subscribers only)
  useEffect(() => {
    if (!adActive) return;
    if (adCountdown <= 0) return;
    const t = window.setTimeout(() => {
      setAdCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [adActive, adCountdown]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (adActive) {
      el.pause();
      setPlaying(false);
      return;
    }
    if (!autoPlay) return;
    el.muted = localMuted;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!el.muted) {
          el.muted = true;
          setLocalMuted(true);
          el.play().catch(() => {});
        }
      });
    }
  }, [effectiveSrc, autoPlay, adActive]);

  // Keep video playbackRate & volume synced
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    try {
      el.playbackRate = localSpeed;
    } catch {
      // Fallback if browser clamps extreme speed
    }
  }, [localSpeed, effectiveSrc]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = localMuted;
    el.volume = volume;
  }, [localMuted, volume, effectiveSrc]);

  // Apply Web Audio Stable Volume (DynamicsCompressor) + Volume Boost (Gain)
  const ensureAudioGraph = () => {
    const el = videoRef.current;
    if (!el || sourceConnectedRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(el);
      const compressor = ctx.createDynamicsCompressor();
      const gain = ctx.createGain();
      source.connect(compressor);
      compressor.connect(gain);
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      compressorRef.current = compressor;
      gainRef.current = gain;
      sourceConnectedRef.current = true;
    } catch {
      // Cross-origin external URLs without CORS headers skip Web Audio safely
    }
  };

  useEffect(() => {
    if ((localStableVolume || localVolumeBoost) && !sourceConnectedRef.current) {
      ensureAudioGraph();
    }
    const ctx = audioCtxRef.current;
    const comp = compressorRef.current;
    const gain = gainRef.current;
    if (!ctx || !comp || !gain) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    comp.threshold.value = localStableVolume ? -28 : 0;
    comp.knee.value = localStableVolume ? 24 : 0;
    comp.ratio.value = localStableVolume ? 10 : 1;
    gain.gain.value = localVolumeBoost ? 1.85 : 1.0;
  }, [localStableVolume, localVolumeBoost, playing]);

  // Listen to fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sleep Timer countdown
  useEffect(() => {
    if (typeof sleepOption !== 'number') {
      setSleepRemainingSecs(null);
      return;
    }
    setSleepRemainingSecs(sleepOption * 60);
    const timer = window.setInterval(() => {
      setSleepRemainingSecs((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(timer);
          videoRef.current?.pause();
          setPlaying(false);
          setSleepOption('off');
          onToast?.('Sleep timer finished — playback paused');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepOption]);

  // Build dynamic timed caption segments for Closed Captions (CC)
  const captionLines = useMemo(() => {
    const raw = [title, description || '']
      .join('. ')
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return raw.length > 0 ? raw : [title];
  }, [title, description]);

  const activeCaption = useMemo(() => {
    if (!localCC || captionLines.length === 0) return '';
    const slotDuration = Math.max(3, (duration || 12) / captionLines.length);
    const idx = Math.min(captionLines.length - 1, Math.floor(currentTime / slotDuration));
    return captionLines[idx];
  }, [localCC, captionLines, currentTime, duration]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
    onClickStage?.();
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const handleToggleAutoplay = () => {
    const next = !localAutoplay;
    setLocalAutoplay(next);
    onUpdateSettings?.({ autoplay: next });
    onToast?.(`Autoplay ${next ? 'On' : 'Off'}`);
  };

  const handleToggleCC = () => {
    const next = !localCC;
    setLocalCC(next);
    onUpdateSettings?.({ subtitlesEnabled: next });
    onToast?.(next ? 'Subtitles / Closed Captions Open' : 'Subtitles / Closed Captions Closed');
  };

  const handleToggleStableVolume = () => {
    const next = !localStableVolume;
    setLocalStableVolume(next);
    onUpdateSettings?.({ stableVolume: next });
    onToast?.(`Stable Volume ${next ? 'On' : 'Off'}`);
  };

  const handleToggleVolumeBoost = () => {
    const next = !localVolumeBoost;
    setLocalVolumeBoost(next);
    onUpdateSettings?.({ volumeBoost: next });
    onToast?.(`Volume Boost ${next ? 'On' : 'Off'}`);
  };

  const handleSelectSpeed = (speed: number) => {
    setLocalSpeed(speed);
    onUpdateSettings?.({ playbackSpeed: speed });
    onToast?.(`Playback speed: ${speed === 1 ? 'Normal (1.0x)' : `${speed}x`}`);
    setSettingsSubmenu('root');
  };

  const handleSelectQuality = (q: VideoQualityOption) => {
    if (q === '1080p 60 Prime HD' && !hasSubscription) {
      onToast?.('1080p 60 Prime HD requires an active subscription');
      setSettingsOpen(false);
      onRequireSubscription?.();
      return;
    }
    setLocalQuality(q);
    onUpdateSettings?.({ defaultQuality: q });
    onToast?.(`Quality set to ${q}`);
    setSettingsSubmenu('root');
  };

  const handleVideoEnded = () => {
    setPlaying(false);
    if (sleepOption === 'end') {
      setSleepOption('off');
      onToast?.('Sleep timer: paused at end of video');
      return;
    }
    onEnded?.();
  };

  // Visual CSS sharpening filter cue when higher quality is selected
  const qualityFilterStyle =
    localQuality === '144p'
      ? { filter: 'blur(1.2px)' }
      : localQuality === '240p'
        ? { filter: 'blur(0.6px)' }
        : localQuality === '1080p 60 Prime HD'
          ? { filter: 'contrast(1.06) saturate(1.08) brightness(1.02)' }
          : undefined;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black select-none group overflow-hidden"
    >
      <video
        ref={videoRef}
        src={effectiveSrc}
        poster={poster}
        autoPlay={autoPlay}
        muted={localMuted}
        loop={localLoop}
        playsInline
        style={qualityFilterStyle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          try {
            e.currentTarget.playbackRate = localSpeed;
          } catch {
            // Ignore
          }
        }}
        onEnded={handleVideoEnded}
        onClick={togglePlay}
        className={`w-full h-full cursor-pointer ${isShort ? 'object-cover' : 'object-contain'}`}
      />

      {/* Pre-Roll Ad Overlay (Shown ONLY when user has NO active subscription) */}
      {adActive && !hasSubscription && !isShort && (
        <div className="absolute inset-0 z-30 bg-gradient-to-br from-[#0e1726] via-[#131318] to-[#1f1014] flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded bg-amber-400 text-black text-[11px] font-extrabold uppercase tracking-wider">
              Sponsored Ad · {adCountdown > 0 ? `Skip in ${adCountdown}s` : 'Ready to skip'}
            </span>
            {onRequireSubscription && (
              <button
                type="button"
                onClick={onRequireSubscription}
                className="px-3.5 py-1.5 rounded-full bg-sky-500 hover:bg-sky-400 text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>Go Ad-Free & Get Blue Tick</span>
              </button>
            )}
          </div>

          <div className="max-w-md mx-auto text-center space-y-2.5 my-auto">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-400 flex items-center justify-center mx-auto">
              <BadgeCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Watch Ad-Free with ZetFlix Membership
            </h3>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Get your verified ZetFlix Blue Tick and zero ads across all videos & home feed for the full duration of your plan.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-neutral-400">
              Video starts right after this ad
            </span>
            <button
              type="button"
              disabled={adCountdown > 0}
              onClick={() => setAdActive(false)}
              className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 disabled:bg-white/20 disabled:text-neutral-300 disabled:cursor-not-allowed text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span>{adCountdown > 0 ? `Wait ${adCountdown}s` : 'Skip Ad'}</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Quality / Sleep / Boost Status Badge */}
      {!isShort && (sleepRemainingSecs !== null || localQuality === '1080p 60 Prime HD') && (
        <div className="absolute top-3 left-3 flex items-center gap-2 z-20 pointer-events-none">
          {localQuality === '1080p 60 Prime HD' && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/95 text-black text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1">
              <Crown className="w-3 h-3" />
              <span>Double HD · 1080p 60 Prime</span>
            </span>
          )}
          {sleepRemainingSecs !== null && (
            <span className="px-2.5 py-1 rounded-full bg-black/75 border border-white/15 text-white text-[10px] font-semibold tabular-nums flex items-center gap-1">
              <Clock className="w-3 h-3 text-sky-400" />
              <span>Sleep in {formatDurationSeconds(sleepRemainingSecs)}</span>
            </span>
          )}
        </div>
      )}

      {/* Closed Captions / Subtitles Overlay */}
      {localCC && activeCaption && (
        <div
          className={`absolute inset-x-4 flex justify-center pointer-events-none z-20 ${
            isShort ? 'bottom-36' : 'bottom-20'
          }`}
        >
          <div className="max-w-[85%] px-3.5 py-1.5 rounded-md bg-black/80 text-white text-xs sm:text-sm font-medium text-center shadow-lg">
            {activeCaption}
          </div>
        </div>
      )}

      {/* Long-Video Custom YouTube-Grade Control Bar */}
      {!isShort && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-3 sm:px-4 pt-10 pb-2.5 flex flex-col gap-2 z-20">
          <input
            type="range"
            min={0}
            max={duration || 10}
            step={0.1}
            value={Math.min(currentTime, duration || 10)}
            onChange={(e) => {
              const t = Number(e.target.value);
              setCurrentTime(t);
              if (videoRef.current) videoRef.current.currentTime = t;
            }}
            aria-label={`Seek ${title}`}
            className="w-full accent-red-600 h-1 cursor-pointer"
          />

          <div className="flex items-center justify-between gap-2 text-xs text-white">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={togglePlay}
                className="p-1.5 rounded-md hover:bg-white/15 transition-colors cursor-pointer"
                aria-label={playing ? 'Pause' : 'Play'}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLocalMuted((m) => !m)}
                  className="p-1.5 rounded-md hover:bg-white/15 transition-colors cursor-pointer"
                  aria-label={localMuted ? 'Unmute' : 'Mute'}
                >
                  {localMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={localMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    setLocalMuted(v === 0);
                  }}
                  aria-label="Volume"
                  className="hidden sm:block w-16 accent-white h-1 cursor-pointer"
                />
              </div>

              <span className="tabular-nums text-[11px] sm:text-xs text-neutral-300 truncate">
                {formatDurationSeconds(currentTime)} / {formatDurationSeconds(duration || 0)}
              </span>
            </div>

            {/* Right Player Controls: Autoplay, CC, Settings, Fullscreen / Exit Fullscreen */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Autoplay On/Off */}
              <button
                type="button"
                onClick={handleToggleAutoplay}
                title={`Autoplay: ${localAutoplay ? 'On' : 'Off'}`}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  localAutoplay
                    ? 'bg-white/20 text-white'
                    : 'bg-white/5 text-neutral-400 hover:bg-white/15'
                }`}
              >
                <span
                  className={`w-6 h-3.5 rounded-full relative transition-colors ${
                    localAutoplay ? 'bg-red-600' : 'bg-neutral-600'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${
                      localAutoplay ? 'left-3' : 'left-0.5'
                    }`}
                  />
                </span>
                <span className="hidden md:inline">Autoplay</span>
              </button>

              {/* Subtitles / Closed Captions Open/Close */}
              <button
                type="button"
                onClick={handleToggleCC}
                title={`Subtitles / CC: ${localCC ? 'Open' : 'Closed'}`}
                className={`p-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
                  localCC
                    ? 'bg-white text-black'
                    : 'hover:bg-white/15 text-white'
                }`}
                aria-label="Subtitles and Closed Captions"
              >
                <Captions className="w-4 h-4" />
              </button>

              {/* Settings Gear */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((o) => !o);
                    setSettingsSubmenu('root');
                  }}
                  title="Player Settings"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    settingsOpen ? 'bg-white/20 text-white' : 'hover:bg-white/15 text-white'
                  }`}
                  aria-label="Player Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 bottom-10 w-64 rounded-xl bg-[#1a1a1a]/95 backdrop-blur-md border border-white/15 shadow-2xl py-1.5 z-40 text-xs">
                    {settingsSubmenu === 'root' && (
                      <>
                        <button
                          type="button"
                          onClick={handleToggleAutoplay}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span>Autoplay</span>
                          <span className={localAutoplay ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                            {localAutoplay ? 'On' : 'Off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleCC}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Captions className="w-3.5 h-3.5 text-neutral-300" />
                            <span>Subtitles / CC</span>
                          </span>
                          <span className={localCC ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                            {localCC ? 'Open' : 'Closed'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleStableVolume}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Sliders className="w-3.5 h-3.5 text-neutral-300" />
                            <span>Stable Volume</span>
                          </span>
                          <span className={localStableVolume ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                            {localStableVolume ? 'On' : 'Off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleVolumeBoost}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Volume2 className="w-3.5 h-3.5 text-neutral-300" />
                            <span>Volume Boost</span>
                          </span>
                          <span className={localVolumeBoost ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                            {localVolumeBoost ? 'On' : 'Off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('sleep')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-neutral-300" />
                            <span>Sleep Timer</span>
                          </span>
                          <span className="flex items-center gap-1 text-neutral-300">
                            <span>
                              {sleepOption === 'off'
                                ? 'Off'
                                : sleepOption === 'end'
                                  ? 'End of video'
                                  : `${sleepOption}m`}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('speed')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Gauge className="w-3.5 h-3.5 text-neutral-300" />
                            <span>Playback Speed</span>
                          </span>
                          <span className="flex items-center gap-1 text-neutral-300 tabular-nums">
                            <span>{localSpeed === 1 ? 'Normal' : `${localSpeed}x`}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('quality')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                        >
                          <span>Quality</span>
                          <span className="flex items-center gap-1 text-neutral-300">
                            <span>{localQuality}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      </>
                    )}

                    {settingsSubmenu === 'speed' && (
                      <div className="max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('root')}
                          className="w-full px-3 py-2 border-b border-white/10 flex items-center gap-2 font-semibold text-white hover:bg-white/5 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Playback Speed</span>
                        </button>
                        {PLAYBACK_SPEEDS.map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => handleSelectSpeed(sp)}
                            className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-white/10 cursor-pointer tabular-nums"
                          >
                            <span>{sp === 1 ? 'Normal (1.0x)' : `${sp}x`}</span>
                            {localSpeed === sp && <Check className="w-3.5 h-3.5 text-red-500" />}
                          </button>
                        ))}
                      </div>
                    )}

                    {settingsSubmenu === 'quality' && (
                      <div className="max-h-64 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('root')}
                          className="w-full px-3 py-2 border-b border-white/10 flex items-center gap-2 font-semibold text-white hover:bg-white/5 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Quality</span>
                        </button>
                        {VIDEO_QUALITIES.map((q) => {
                          const isPrime = q === '1080p 60 Prime HD';
                          const locked = isPrime && !hasSubscription;
                          return (
                            <button
                              key={q}
                              type="button"
                              onClick={() => handleSelectQuality(q)}
                              className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                            >
                              <span className="flex items-center gap-1.5">
                                <span>{q}</span>
                                {isPrime && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                    {locked ? 'Subscription' : 'Prime'}
                                  </span>
                                )}
                              </span>
                              {localQuality === q && <Check className="w-3.5 h-3.5 text-red-500" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {settingsSubmenu === 'sleep' && (
                      <div className="max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => setSettingsSubmenu('root')}
                          className="w-full px-3 py-2 border-b border-white/10 flex items-center gap-2 font-semibold text-white hover:bg-white/5 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Sleep Timer</span>
                        </button>
                        {[
                          { label: 'Off', val: 'off' as const },
                          { label: '10 minutes', val: 10 },
                          { label: '15 minutes', val: 15 },
                          { label: '30 minutes', val: 30 },
                          { label: '45 minutes', val: 45 },
                          { label: '60 minutes', val: 60 },
                          { label: 'End of video', val: 'end' as const },
                        ].map((opt) => (
                          <button
                            key={String(opt.val)}
                            type="button"
                            onClick={() => {
                              setSleepOption(opt.val);
                              setSettingsSubmenu('root');
                              onToast?.(`Sleep timer: ${opt.label}`);
                            }}
                            className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-white/10 cursor-pointer"
                          >
                            <span>{opt.label}</span>
                            {sleepOption === opt.val && <Check className="w-3.5 h-3.5 text-red-500" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Fullscreen / Exit Fullscreen */}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="px-2 py-1.5 rounded-md hover:bg-white/15 transition-colors cursor-pointer flex items-center gap-1"
              >
                {isFullscreen ? (
                  <>
                    <Minimize className="w-4 h-4" />
                    <span className="hidden sm:inline text-[11px] font-medium">Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize className="w-4 h-4" />
                    <span className="hidden sm:inline text-[11px] font-medium">Fullscreen</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
