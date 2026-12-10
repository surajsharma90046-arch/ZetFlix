import type { AudioTrackItem } from '../types';
import { api } from './api';

export interface AudioCatalogProvider {
  name: string;
  getTrending: (genre?: string) => Promise<AudioTrackItem[]>;
  search: (query: string) => Promise<AudioTrackItem[]>;
}

/**
 * Curated studio & creator custom tracks backed by verified workspace media.
 * Structured in the standard AudioTrackItem schema so external APIs,
 * Cloudinary assets, or Firestore `audio_tracks` collections can plug in directly.
 */
export const CURATED_CUSTOM_TRACKS: AudioTrackItem[] = [
  {
    id: 'custom_phonk_drive',
    title: 'Phonk Bass Drive',
    artist: 'ZetFlix Studio Audio',
    album: 'Creator Originals',
    genre: 'Phonk',
    durationSec: 32,
    previewUrl: '/assets/videos/vid_phonk_mix.mp4',
    source: 'creator',
  },
  {
    id: 'custom_bass_drop',
    title: 'Festival Bass Drop',
    artist: 'ZetFlix Beats',
    album: 'Creator Originals',
    genre: 'Electronic',
    durationSec: 18,
    previewUrl: '/assets/videos/short_bass_drop.mp4',
    source: 'creator',
  },
  {
    id: 'custom_synth_jam',
    title: 'Neon Synth Jam',
    artist: 'Synthwave Lab',
    album: 'Creator Originals',
    genre: 'Synthwave',
    durationSec: 28,
    previewUrl: '/assets/videos/vid_synth_jam.mp4',
    source: 'creator',
  },
  {
    id: 'custom_lofi_focus',
    title: 'Lo-Fi Study Focus',
    artist: 'Chill Craft Audio',
    album: 'Creator Originals',
    genre: 'Lo-Fi',
    durationSec: 24,
    previewUrl: '/assets/videos/vid_study_focus.mp4',
    source: 'creator',
  },
];

export function deduplicateAudioTracks(tracks: AudioTrackItem[]): AudioTrackItem[] {
  const seen = new Set<string>();
  const result: AudioTrackItem[] = [];
  for (const track of tracks) {
    if (!track.id || !track.previewUrl) continue;
    const normKey = `${track.id}::${track.title.trim().toLowerCase()}`;
    if (seen.has(track.id) || seen.has(normKey)) continue;
    seen.add(track.id);
    seen.add(normKey);
    result.push(track);
  }
  return result;
}

export function filterAudioTracks(tracks: AudioTrackItem[], query: string): AudioTrackItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return tracks;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tracks.filter((track) => {
    const haystack = [track.title, track.artist, track.genre || '', track.album || '']
      .join(' ')
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export function createAudioCatalog(provider?: AudioCatalogProvider) {
  const activeProvider: AudioCatalogProvider = provider ?? {
    name: 'zetflix-backend',
    getTrending: async (genre = 'trending') => {
      const res = await api.getTrendingAudio(genre);
      const remote = Array.isArray(res.tracks) ? res.tracks : [];
      if (genre === 'creator') {
        return deduplicateAudioTracks([...CURATED_CUSTOM_TRACKS, ...remote]);
      }
      return deduplicateAudioTracks([...remote, ...CURATED_CUSTOM_TRACKS]);
    },
    search: async (query: string) => {
      const res = await api.searchAudioTracks(query);
      const remote = Array.isArray(res.tracks) ? res.tracks : [];
      const customMatches = filterAudioTracks(CURATED_CUSTOM_TRACKS, query);
      return deduplicateAudioTracks([...remote, ...customMatches]);
    },
  };

  return {
    providerName: activeProvider.name,
    getCustomTracks: () => CURATED_CUSTOM_TRACKS,
    getTrending: activeProvider.getTrending,
    search: activeProvider.search,
  };
}

export const audioCatalog = createAudioCatalog();
