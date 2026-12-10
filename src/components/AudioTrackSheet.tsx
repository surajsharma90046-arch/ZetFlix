import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioTrackItem } from '../types';
import {
  CURATED_CUSTOM_TRACKS,
  audioCatalog,
  deduplicateAudioTracks,
  filterAudioTracks,
} from '../lib/audioCatalog';
import { formatDurationSeconds } from '../lib/format';

export interface AudioPreviewPlayerState {
  activeTrack: AudioTrackItem | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  audioError: string;
  togglePlayTrack: (track: AudioTrackItem) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  toggleMute: () => void;
  stopAudio: () => void;
}

export function useAudioPreviewPlayer(): AudioPreviewPlayerState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeTrack, setActiveTrack] = useState<AudioTrackItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState('');

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      setIsBuffering(false);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setAudioError('');
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onError = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      setAudioError('Could not load audio preview. Try another track.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audioRef.current = null;
    };
  }, []);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setAudioError('');
  }, []);

  const togglePlayTrack = useCallback(
    (track: AudioTrackItem) => {
      const audio = audioRef.current;
      if (!audio) return;
      setAudioError('');

      if (activeTrack?.id === track.id) {
        if (audio.paused) {
          setIsBuffering(true);
          audio
            .play()
            .then(() => {
              setIsPlaying(true);
              setIsBuffering(false);
            })
            .catch(() => {
              setIsPlaying(false);
              setIsBuffering(false);
              setAudioError('Playback blocked or unavailable for this track.');
            });
        } else {
          audio.pause();
          setIsPlaying(false);
        }
        return;
      }

      audio.pause();
      audio.src = track.previewUrl;
      audio.muted = muted;
      audio.currentTime = 0;
      setActiveTrack(track);
      setCurrentTime(0);
      setDuration(track.durationSec || 30);
      setIsBuffering(true);

      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setAudioError('Playback failed for this preview URL.');
        });
    },
    [activeTrack?.id, muted]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    if (audio.paused) {
      setIsBuffering(true);
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setAudioError('');
        })
        .catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setAudioError('Playback failed for this track.');
        });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [activeTrack]);

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !activeTrack) return;
      const clamped = Math.max(0, Math.min(seconds, duration || activeTrack.durationSec || 30));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [activeTrack, duration]
  );

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    setMuted((prev) => {
      const next = !prev;
      if (audio) audio.muted = next;
      return next;
    });
  }, []);

  return {
    activeTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    muted,
    audioError,
    togglePlayTrack,
    togglePlayPause,
    seekTo,
    toggleMute,
    stopAudio,
  };
}

function TrackArtwork({ src, title }: { src?: string; title: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-11 h-11 rounded-xl bg-neutral-800 border border-white/10 flex items-center justify-center shrink-0">
        <Music2 className="w-5 h-5 text-neutral-300" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-11 h-11 rounded-xl object-cover bg-neutral-800 border border-white/10 shrink-0"
    />
  );
}

const GENRE_FILTERS = [
  { id: 'trending', label: 'Trending' },
  { id: 'hindi', label: 'Hindi Hits' },
  { id: 'pop', label: 'Pop' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'phonk', label: 'Phonk' },
  { id: 'creator', label: 'Creator Library' },
] as const;

interface AudioTrackSheetProps {
  open: boolean;
  selectedTrack: AudioTrackItem | null;
  player: AudioPreviewPlayerState;
  onSelectTrack: (track: AudioTrackItem | null) => void;
  onClose: () => void;
}

export function AudioTrackSheet({
  open,
  selectedTrack,
  player,
  onSelectTrack,
  onClose,
}: AudioTrackSheetProps) {
  const [genre, setGenre] = useState<string>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchTerm, setActiveSearchTerm] = useState('');
  const [trendingTracks, setTrendingTracks] = useState<AudioTrackItem[]>(CURATED_CUSTOM_TRACKS);
  const [remoteTracks, setRemoteTracks] = useState<AudioTrackItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const fetchSeqRef = useRef(0);

  const loadTrending = useCallback(async (targetGenre: string) => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setFetchError('');
    try {
      const list = await audioCatalog.getTrending(targetGenre);
      if (fetchSeqRef.current !== seq) return;
      setTrendingTracks(list.length > 0 ? list : CURATED_CUSTOM_TRACKS);
    } catch (err) {
      if (fetchSeqRef.current !== seq) return;
      setTrendingTracks(CURATED_CUSTOM_TRACKS);
      setFetchError(err instanceof Error ? err.message : 'Unable to load trending songs.');
    } finally {
      if (fetchSeqRef.current === seq) setLoading(false);
    }
  }, []);

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      setActiveSearchTerm(trimmed);
      if (!trimmed) {
        setRemoteTracks(null);
        setSearchingRemote(false);
        return;
      }
      const seq = ++fetchSeqRef.current;
      setSearchingRemote(true);
      setFetchError('');
      try {
        const list = await audioCatalog.search(trimmed);
        if (fetchSeqRef.current !== seq) return;
        setRemoteTracks(list);
      } catch (err) {
        if (fetchSeqRef.current !== seq) return;
        setFetchError(err instanceof Error ? err.message : 'Unable to search audio tracks.');
      } finally {
        if (fetchSeqRef.current === seq) setSearchingRemote(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!open) return;
    if (!searchQuery.trim()) {
      setRemoteTracks(null);
      void loadTrending(genre);
    }
  }, [open, genre, loadTrending]);

  useEffect(() => {
    if (!open) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setActiveSearchTerm('');
      setRemoteTracks(null);
      setSearchingRemote(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [open, searchQuery, runSearch]);

  if (!open) return null;

  const trimmedQuery = searchQuery.trim();
  const instantLocalMatches = trimmedQuery
    ? filterAudioTracks(deduplicateAudioTracks([...trendingTracks, ...CURATED_CUSTOM_TRACKS]), trimmedQuery)
    : trendingTracks;
  const displayedTracks = trimmedQuery
    ? deduplicateAudioTracks([...instantLocalMatches, ...(remoteTracks ?? [])])
    : trendingTracks;

  const activeTrack = player.activeTrack;
  const effectiveDuration = player.duration || activeTrack?.durationSec || 30;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (player.currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      className="absolute inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[88%] sm:max-h-[82vh] bg-[#141414] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Mobile Handle */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mt-2.5 mb-1 shrink-0" />

        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white truncate">
              {trimmedQuery ? 'Search Audio' : 'Trending & Studio Sounds'}
            </h3>
            <p className="text-xs text-neutral-400 truncate">
              {searchingRemote
                ? `Searching catalog for "${trimmedQuery}"...`
                : 'Preview tracks and attach one to your Short'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-white/10 flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer shrink-0"
            aria-label="Close audio picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(searchQuery);
          }}
          className="px-4 pt-3 pb-2 shrink-0"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, artists, or moods..."
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#212121] border border-white/10 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/35"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveSearchTerm('');
                    void loadTrending(genre);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </div>
        </form>

        {/* Interactive Genre / Category Tabs */}
        <div className="px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {GENRE_FILTERS.map((item) => {
            const active = !activeSearchTerm && genre === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSearchTerm('');
                  setGenre(item.id);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-black font-semibold'
                    : 'bg-[#212121] text-neutral-300 hover:bg-[#2c2c2c] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Original Camera Audio Reset Row */}
        <div className="px-4 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              player.stopAudio();
              onSelectTrack(null);
              onClose();
            }}
            className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              !selectedTrack
                ? 'bg-white/10 border-white/30 text-white'
                : 'bg-[#1b1b1b] border-white/10 text-neutral-300 hover:bg-white/5'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Original camera audio</div>
              <div className="text-[11px] text-neutral-400 truncate">
                Record microphone audio without added music
              </div>
            </div>
            {!selectedTrack && <Check className="w-4 h-4 text-white shrink-0" />}
          </button>
        </div>

        {/* Track List Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-3 space-y-1.5">
          {(loading && displayedTracks.length === 0) ||
          (searchingRemote && trimmedQuery && displayedTracks.length === 0) ? (
            <div className="space-y-2 py-2">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-16 rounded-xl bg-[#1d1d1d] border border-white/5 px-3 flex items-center gap-3 animate-pulse"
                >
                  <div className="w-11 h-11 rounded-xl bg-neutral-800 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 rounded bg-neutral-800" />
                    <div className="h-3 w-1/2 rounded bg-neutral-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : fetchError && displayedTracks.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
              <p className="text-xs text-neutral-300">{fetchError}</p>
              <button
                type="button"
                onClick={() =>
                  trimmedQuery ? void runSearch(trimmedQuery) : void loadTrending(genre)
                }
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : displayedTracks.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3">
              <Music2 className="w-8 h-8 text-neutral-500 mx-auto" />
              <p className="text-xs text-neutral-400">
                No audio tracks matched &ldquo;{activeSearchTerm || trimmedQuery || genre}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSearchTerm('');
                  setRemoteTracks(null);
                  setGenre('trending');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#272727] hover:bg-[#333333] text-white text-xs font-semibold cursor-pointer"
              >
                Show Trending Songs
              </button>
            </div>
          ) : (
            displayedTracks.map((track) => {
              const isSelected = selectedTrack?.id === track.id;
              const isTrackActive = activeTrack?.id === track.id;
              const isTrackPlaying = isTrackActive && player.isPlaying;
              const isTrackBuffering = isTrackActive && player.isBuffering;

              return (
                <div
                  key={track.id}
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-white/12 border-white/30'
                      : isTrackActive
                        ? 'bg-[#202020] border-white/20'
                        : 'bg-[#191919] border-white/8 hover:bg-[#222222]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => player.togglePlayTrack(track)}
                    className="relative shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl overflow-hidden cursor-pointer group"
                    aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                  >
                    <TrackArtwork src={track.artworkUrl} title={track.title} />
                    <span
                      className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                        isTrackActive
                          ? 'bg-black/55 opacity-100'
                          : 'bg-black/50 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {isTrackBuffering ? (
                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                      ) : isTrackPlaying ? (
                        <Pause className="w-4 h-4 text-white fill-white" />
                      ) : (
                        <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => player.togglePlayTrack(track)}
                    className="flex-1 min-w-0 text-left cursor-pointer py-0.5"
                  >
                    <div className="text-xs sm:text-sm font-semibold text-white truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 truncate mt-0.5">
                      <span className="truncate">{track.artist}</span>
                      {track.genre && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{track.genre}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">
                        {formatDurationSeconds(track.durationSec)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectTrack(track);
                      onClose();
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-white text-black'
                        : 'bg-[#2a2a2a] hover:bg-white hover:text-black text-white'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Use'}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Responsive Docked Audio Player Bar */}
        {activeTrack && (
          <div className="border-t border-white/12 bg-[#1a1a1a] px-4 py-3 space-y-2.5 shrink-0">
            {player.audioError && (
              <div className="text-[11px] text-red-300 bg-red-500/15 border border-red-500/30 rounded-lg px-2.5 py-1.5">
                {player.audioError}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <TrackArtwork src={activeTrack.artworkUrl} title={activeTrack.title} />

              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {activeTrack.title}
                </div>
                <div className="text-[11px] text-neutral-400 truncate">
                  {activeTrack.artist}
                </div>
              </div>

              <button
                type="button"
                onClick={player.toggleMute}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-white/10 flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer shrink-0"
                aria-label={player.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {player.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={player.togglePlayPause}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white text-black hover:bg-neutral-200 flex items-center justify-center cursor-pointer shrink-0"
                aria-label={player.isPlaying ? 'Pause audio' : 'Play audio'}
              >
                {player.isBuffering ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : player.isPlaying ? (
                  <Pause className="w-4 h-4 fill-black" />
                ) : (
                  <Play className="w-4 h-4 fill-black ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectTrack(activeTrack);
                  onClose();
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Track
              </button>
            </div>

            {/* Seek / Scrub Bar */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] text-neutral-400 tabular-nums w-9 text-right shrink-0">
                {formatDurationSeconds(player.currentTime)}
              </span>
              <div className="relative flex-1 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, effectiveDuration)}
                  step={0.1}
                  value={Math.min(player.currentTime, effectiveDuration)}
                  onChange={(e) => player.seekTo(Number(e.target.value))}
                  aria-label="Seek audio preview"
                  className="w-full h-1.5 rounded-full accent-white cursor-pointer bg-white/20"
                  style={{
                    background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
                  }}
                />
              </div>
              <span className="text-[11px] text-neutral-400 tabular-nums w-9 shrink-0">
                {formatDurationSeconds(effectiveDuration)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface CompactCameraAudioBarProps {
  selectedTrack: AudioTrackItem;
  player: AudioPreviewPlayerState;
  onOpenSheet: () => void;
  onClearTrack: () => void;
}

export function CompactCameraAudioBar({
  selectedTrack,
  player,
  onOpenSheet,
  onClearTrack,
}: CompactCameraAudioBarProps) {
  const isCurrentActive = player.activeTrack?.id === selectedTrack.id;
  const isPlayingCurrent = isCurrentActive && player.isPlaying;
  const isBufferingCurrent = isCurrentActive && player.isBuffering;
  const duration = (isCurrentActive ? player.duration : 0) || selectedTrack.durationSec || 30;
  const current = isCurrentActive ? player.currentTime : 0;
  const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <div className="absolute top-[68px] left-3 right-16 sm:right-auto sm:max-w-xs z-20 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 px-2.5 py-2 shadow-lg space-y-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => player.togglePlayTrack(selectedTrack)}
          className="w-9 h-9 rounded-lg bg-white text-black flex items-center justify-center shrink-0 cursor-pointer hover:bg-neutral-200"
          aria-label={isPlayingCurrent ? 'Pause selected song' : 'Play selected song'}
        >
          {isBufferingCurrent ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isPlayingCurrent ? (
            <Pause className="w-4 h-4 fill-black" />
          ) : (
            <Play className="w-4 h-4 fill-black ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSheet}
          className="flex-1 min-w-0 text-left cursor-pointer"
        >
          <div className="text-xs font-semibold text-white truncate">{selectedTrack.title}</div>
          <div className="text-[11px] text-neutral-300 flex items-center gap-1.5 truncate">
            <span className="truncate">{selectedTrack.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{formatDurationSeconds(duration)}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={onClearTrack}
          className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-neutral-300 hover:text-white shrink-0 cursor-pointer"
          aria-label="Remove audio track"
          title="Remove audio"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
        <div
          className="h-full bg-white transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
