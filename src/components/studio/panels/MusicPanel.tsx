import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeSafeHref } from '../../../utils/safeUrl';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Heart,
  History,
  Loader2,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import {
  buildMusicAttributionFromTrack,
  fetchMusicFeed,
  LicensedMusicTrack,
  searchLicensedMusicCatalog,
} from '../../../services/studio/musicCatalogService';
import { StudioMusicAttribution } from '../../../types/vibe';
import {
  loadFavoriteTracks,
  loadRecentTracks,
  pushRecentTrack,
  StudioStoredTrack,
  toggleFavoriteTrack,
} from '../../../utils/studioPreferences';
import { Button } from '../../ui/Button';
import { Switch } from '../../ui/FormControls';

type MusicCategoryTab =
  | 'popular'
  | 'polish'
  | 'trending'
  | 'latest'
  | 'pop'
  | 'hip-hop'
  | 'dance'
  | 'electronic'
  | 'chill'
  | 'lo-fi'
  | 'cinematic'
  | 'instrumental'
  | 'sfx'
  | 'favorites'
  | 'recent';

const FEED_CATEGORY_TABS: Set<MusicCategoryTab> = new Set([
  'popular',
  'polish',
  'trending',
  'latest',
  'pop',
  'hip-hop',
  'dance',
  'electronic',
  'chill',
  'lo-fi',
  'cinematic',
  'instrumental',
  'sfx',
]);

const WAVEFORM_BARS = [
  24, 52, 74, 38, 86, 94, 56, 42, 78, 90, 64, 32, 60, 96, 72, 46, 84, 62, 38, 76,
  92, 54, 30, 70, 88, 66, 44, 80, 56, 34, 72, 86, 58, 40, 68, 94, 62, 48, 78, 36,
];

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '0:30';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function isLegacySynthTrack(id?: string): boolean {
  return Boolean(id && id.startsWith('vibely-synth-'));
}

interface TrackRowData {
  id: string;
  title: string;
  artist: string;
  license: string;
  artworkUrl?: string;
  spotifyUrl?: string;
  previewUrl?: string;
  durationSeconds?: number;
  previewDurationSeconds?: number;
  source?: LicensedMusicTrack['source'];
  previewAllowed: boolean;
}

interface TrackRowProps {
  track: TrackRowData;
  isPlaying: boolean;
  isSelected: boolean;
  isFavorite: boolean;
  isPl: boolean;
  onTogglePlay: (track: TrackRowData) => void;
  onSelect: (track: TrackRowData) => void;
  onToggleFav: (track: TrackRowData) => void;
}

const TrackRow = memo(function TrackRow({
  track,
  isPlaying,
  isSelected,
  isFavorite,
  isPl,
  onTogglePlay,
  onSelect,
  onToggleFav,
}: TrackRowProps) {
  const canPlay = Boolean(track.previewAllowed && track.previewUrl);

  return (
    <div
      className={`studio-track-item group p-2 rounded-[16px] border flex items-center gap-2.5 transition-colors ${
        isSelected
          ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/65'
          : 'bg-[#14141C] border-[#292936] active:bg-[#1B1B26] hover:border-[#8B5CF6]/40'
      }`}
    >
      <button
        type="button"
        onClick={() => (canPlay ? onTogglePlay(track) : onSelect(track))}
        aria-label={
          canPlay
            ? isPlaying
              ? isPl
                ? 'Wstrzymaj'
                : 'Pause'
              : isPl
              ? 'Odtwórz'
              : 'Play'
            : track.title
        }
        className="relative w-12 h-12 rounded-[12px] overflow-hidden shrink-0 bg-[#1B1B26] border border-[#292936] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
      >
        {track.artworkUrl ? (
          <img
            src={track.artworkUrl}
            alt={track.title}
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover ${isPlaying ? 'brightness-50' : ''}`}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1DB954]/35 to-[#8B5CF6]/35 flex items-center justify-center">
            <Music2 className="w-4 h-4 text-white/85" />
          </div>
        )}

        {canPlay && (
          <span
            className={`absolute inset-0 flex items-center justify-center ${
              isPlaying ? 'bg-black/40' : 'bg-black/25'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 text-[#1DB954] fill-[#1DB954]" />
            ) : (
              <Play className="w-4 h-4 text-white fill-white ml-0.5" />
            )}
          </span>
        )}
      </button>

      <div
        className="min-w-0 flex-1 py-0.5"
        onClick={() => (canPlay ? onTogglePlay(track) : onSelect(track))}
      >
        <p
          className={`text-[13px] font-bold truncate cursor-pointer leading-snug ${
            isPlaying ? 'text-[#20D6C7]' : 'text-white'
          }`}
        >
          {track.title}
        </p>
        <p className="text-[11px] text-[#A1A1AA] truncate leading-snug">
          {track.artist} · {formatDuration(track.previewDurationSeconds ?? track.durationSeconds)}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          {track.source === 'local' ? (
            <span className="text-[10px] font-semibold text-[#20D6C7]">
              {isPl ? 'Plik z urządzenia' : 'Local audio'}
            </span>
          ) : track.source === 'audius' ? (
            <span className="text-[10px] font-semibold text-[#20D6C7]">
              {isPl ? 'Pełny utwór (2–3 min)' : 'Full track (2–3 min)'}
            </span>
          ) : track.source === 'spotify' ? (
            <span className="text-[10px] font-semibold text-[#20D6C7]">
              {isPl ? 'Katalog muzyczny' : 'Music catalog'}
            </span>
          ) : canPlay ? (
            <span className="text-[10px] font-semibold text-[#8B5CF6]">
              {isPl ? 'Gotowe do użycia' : 'Ready to use'}
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-amber-400">
              {isPl ? 'Brak podglądu' : 'No preview'}
            </span>
          )}
          {sanitizeSafeHref(track.spotifyUrl) && (
            <a
              href={sanitizeSafeHref(track.spotifyUrl)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-[#A1A1AA] hover:text-[#1DB954] inline-flex items-center gap-0.5"
            >
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onToggleFav(track)}
          aria-label={isPl ? 'Ulubione' : 'Favorite'}
          className="w-9 h-9 rounded-[12px] inline-flex items-center justify-center active:bg-white/10 hover:bg-white/5 cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFavorite ? 'fill-rose-500 text-rose-500' : 'text-[#A1A1AA]'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSelect(track)}
          className={`min-h-[38px] px-3 rounded-[12px] text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer active:scale-95 ${
            isSelected
              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D]'
              : 'bg-[#1B1B26] border border-[#292936] text-white'
          }`}
        >
          {isSelected ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>{isPl ? 'OK' : 'OK'}</span>
            </>
          ) : (
            <span>{isPl ? 'Użyj' : 'Use'}</span>
          )}
        </button>
      </div>
    </div>
  );
});

interface MusicPanelProps {
  originalAudioVolume: number;
  onChangeOriginalAudioVolume: (val: number) => void;
  musicAttribution?: StudioMusicAttribution;
  onChangeMusicAttribution: (next?: StudioMusicAttribution) => void;
}

export function MusicPanel({
  originalAudioVolume,
  onChangeOriginalAudioVolume,
  musicAttribution,
  onChangeMusicAttribution,
}: MusicPanelProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';

  const [musicTab, setMusicTab] = useState<MusicCategoryTab>('popular');
  const [favoriteTracks, setFavoriteTracks] = useState<StudioStoredTrack[]>(() =>
    loadFavoriteTracks().filter((tr) => !isLegacySynthTrack(tr.id))
  );
  const [recentTracks, setRecentTracks] = useState<StudioStoredTrack[]>(() =>
    loadRecentTracks().filter((tr) => !isLegacySynthTrack(tr.id))
  );
  const [localTracks, setLocalTracks] = useState<LicensedMusicTrack[]>([]);

  const [queryText, setQueryText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [spotifyConfigured, setSpotifyConfigured] = useState(false);
  const [activeProvider, setActiveProvider] = useState('Biblioteka audio');
  const [catalogTracks, setCatalogTracks] = useState<LicensedMusicTrack[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [sourceTrackDuration, setSourceTrackDuration] = useState<number>(150);
  const [extractingVideoAudio, setExtractingVideoAudio] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(30);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const localVideoInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlsRef = useRef<string[]>([]);

  const musicVolume = musicAttribution?.volume ?? 0.65;

  const favoriteIdSet = useMemo(
    () => new Set(favoriteTracks.map((ft) => ft.id)),
    [favoriteTracks]
  );

  // Debounce live search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryText.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [queryText]);

  // Keep preview volume synchronized
  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.volume = Math.min(1, Math.max(0, musicVolume));
    }
  }, [musicVolume]);

  // Clean up audio & blob URLs on unmount
  useEffect(() => {
    const urls = localObjectUrlsRef.current;
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current.src = '';
        previewAudioRef.current = null;
      }
      urls.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const stopPreview = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    setPlayingTrackId(null);
    setPreviewProgress(0);
  }, []);

  const loadCatalog = useCallback(
    async (opts?: { forceRefresh?: boolean }) => {
      if (debouncedQuery) {
        setLoadingList(true);
        setCatalogError(null);
        const res = await searchLicensedMusicCatalog(debouncedQuery, { limit: 24 });
        setCatalogTracks(res.tracks);
        if (res.provider) setActiveProvider(res.provider);
        setSpotifyConfigured(Boolean(res.spotifyConfigured));
        setCatalogError(res.error ?? null);
        setLoadingList(false);
        return;
      }

      if (!FEED_CATEGORY_TABS.has(musicTab)) {
        setLoadingList(false);
        return;
      }

      setLoadingList(true);
      setCatalogError(null);
      const res = await fetchMusicFeed(musicTab, {
        limit: 20,
        forceRefresh: opts?.forceRefresh,
      });
      setCatalogTracks(res.tracks);
      if (res.provider) setActiveProvider(res.provider);
      setSpotifyConfigured(Boolean(res.spotifyConfigured));
      setCatalogError(res.error ?? null);
      setLoadingList(false);
    },
    [debouncedQuery, musicTab]
  );

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const playUrlPreview = useCallback(
    async (id: string, previewUrl: string, startSeconds = 0, maxLen?: number) => {
      if (playingTrackId === id) {
        stopPreview();
        return;
      }
      stopPreview();

      const audio = new Audio(previewUrl);
      audio.volume = Math.min(1, Math.max(0, musicVolume));
      audio.preload = 'auto';
      audio.loop = true;

      audio.onloadedmetadata = () => {
        const realDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 150;
        setPreviewDuration(Math.max(realDur, maxLen ?? 150));
        const safeStart = Math.min(Math.max(0, startSeconds), Math.max(0, realDur - 1));
        if (safeStart > 0.2) {
          try {
            audio.currentTime = safeStart;
          } catch {
            // ignore
          }
        }
      };

      audio.ontimeupdate = () => {
        const cur = audio.currentTime;
        setPreviewProgress(cur);
        if (maxLen && cur >= startSeconds + maxLen) {
          audio.currentTime = Math.max(0, startSeconds);
        }
      };

      audio.onended = () => {
        setPlayingTrackId(null);
        setPreviewProgress(0);
      };

      audio.onerror = () => {
        setPlayingTrackId(null);
        setPreviewProgress(0);
        setCatalogError(
          isPl
            ? 'Nie udało się odtworzyć podglądu tego utworu.'
            : 'Could not play preview for this track.'
        );
      };

      previewAudioRef.current = audio;
      setPlayingTrackId(id);
      setCatalogError(null);

      try {
        await audio.play();
      } catch {
        setPlayingTrackId(null);
      }
    },
    [isPl, musicVolume, playingTrackId, stopPreview]
  );

  const handleTogglePlayTrack = useCallback(
    (track: TrackRowData) => {
      if (!track.previewUrl) return;
      void playUrlPreview(track.id, track.previewUrl, 0);
    },
    [playUrlPreview]
  );

  const handleToggleFav = useCallback((track: TrackRowData) => {
    setFavoriteTracks(
      toggleFavoriteTrack({
        id: track.id,
        title: track.title,
        artist: track.artist,
        license: track.license,
        durationSeconds: track.previewDurationSeconds ?? track.durationSeconds,
        previewUrl: track.previewUrl?.startsWith('https://') ? track.previewUrl : undefined,
        artworkUrl: track.artworkUrl,
        sourceProvider: track.source || 'spotify',
      }).filter((tr) => !isLegacySynthTrack(tr.id))
    );
  }, []);

  const handleSelectTrack = useCallback(
    (track: TrackRowData) => {
      const licensed: LicensedMusicTrack = {
        id: track.id,
        title: track.title,
        artist: track.artist,
        artworkUrl: track.artworkUrl,
        spotifyUrl: track.spotifyUrl,
        license: track.license,
        attributionText: `${track.title} — ${track.artist}`,
        previewUrl: track.previewUrl,
        durationSeconds: track.durationSeconds ?? 150,
        previewDurationSeconds:
          track.previewDurationSeconds ?? Math.max(120, Math.min(180, track.durationSeconds ?? 150)),
        previewAllowed: Boolean(track.previewAllowed && track.previewUrl),
        source: track.source,
      };
      const realDuration = Math.max(
        5,
        Math.min(300, Math.round(licensed.durationSeconds ?? licensed.previewDurationSeconds ?? 150))
      );
      setSourceTrackDuration(realDuration);
      onChangeMusicAttribution(
        buildMusicAttributionFromTrack(licensed, {
          startSeconds: 0,
          volume: musicVolume,
          durationSeconds: realDuration,
          fadeInSeconds: musicAttribution?.fadeInSeconds ?? 0.5,
          fadeOutSeconds: musicAttribution?.fadeOutSeconds ?? 1,
          duckOriginalAudio: musicAttribution?.duckOriginalAudio ?? true,
        })
      );
      setRecentTracks(
        pushRecentTrack({
          id: track.id,
          title: track.title,
          artist: track.artist,
          license: track.license,
          durationSeconds: licensed.previewDurationSeconds ?? licensed.durationSeconds,
          previewUrl: track.previewUrl?.startsWith('https://') ? track.previewUrl : undefined,
          artworkUrl: track.artworkUrl,
          sourceProvider: track.source || 'catalog',
        }).filter((tr) => !isLegacySynthTrack(tr.id))
      );
    },
    [musicAttribution?.duckOriginalAudio, musicAttribution?.fadeInSeconds, musicAttribution?.fadeOutSeconds, musicVolume, onChangeMusicAttribution]
  );

  const encodeAudioBufferToWavBlob = (audioBuffer: AudioBuffer): Blob => {
    const numChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = length * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch += 1) {
      channels.push(audioBuffer.getChannelData(ch));
    }

    let offset = 44;
    for (let i = 0; i < length; i += 1) {
      for (let ch = 0; ch < numChannels; ch += 1) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return new Blob([buffer], { type: 'audio/wav' });
  };

  const handleImportAudioFile = (file: File, labelPrefix?: string) => {
    const objectUrl = URL.createObjectURL(file);
    localObjectUrlsRef.current.push(objectUrl);
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const probe = new Audio(objectUrl);
    const pushLocal = (dur: number) => {
      const clampedDur = Math.max(5, Math.min(300, Math.round(dur)));
      const track: LicensedMusicTrack = {
        id,
        title: cleanName || (isPl ? 'Własny dźwięk' : 'Custom audio'),
        artist:
          labelPrefix || (isPl ? 'Plik z urządzenia' : 'Local file'),
        license: 'Local audio',
        attributionText: cleanName || 'Audio',
        previewUrl: objectUrl,
        durationSeconds: clampedDur,
        previewDurationSeconds: clampedDur,
        previewAllowed: true,
        source: 'local',
      };
      setLocalTracks((prev) => [track, ...prev]);
      handleSelectTrack({ ...track, previewAllowed: true });
    };

    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 60;
      pushLocal(dur);
    };
    probe.onerror = () => pushLocal(60);
  };

  const handleImportLocalAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setExtractError(null);
    files.forEach((file) => handleImportAudioFile(file));
  };

  const handleExtractAudioFromVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setExtractError(null);
    setExtractingVideoAudio(true);
    let audioCtx: AudioContext | null = null;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtxCtor();
      const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      const wavBlob = encodeAudioBufferToWavBlob(decoded);
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'video-audio';
      const wavFile = new File([wavBlob], `${baseName}.wav`, { type: 'audio/wav' });
      handleImportAudioFile(
        wavFile,
        isPl ? 'Dźwięk z filmu' : 'Extracted from video'
      );
    } catch {
      setExtractError(
        isPl
          ? 'Nie udało się wyodrębnić ścieżki audio z tego filmu. Upewnij się, że wideo zawiera dźwięk i jest w formacie MP4/MOV/WebM.'
          : 'Could not extract audio from this video. Make sure it contains an audio track in MP4/MOV/WebM format.'
      );
    } finally {
      if (audioCtx) {
        await audioCtx.close().catch(() => {});
      }
      setExtractingVideoAudio(false);
    }
  };

  const updateAudioOption = (patch: Partial<StudioMusicAttribution>) => {
    if (!musicAttribution) return;
    onChangeMusicAttribution({ ...musicAttribution, ...patch });
  };

  const tabs: Array<{ id: MusicCategoryTab; label: string }> = useMemo(
    () => [
      { id: 'popular', label: isPl ? 'Popularne' : 'Popular' },
      { id: 'polish', label: isPl ? 'Polskie hity' : 'Polish' },
      { id: 'trending', label: 'Trending' },
      { id: 'latest', label: isPl ? 'Nowości' : 'Latest' },
      { id: 'pop', label: 'Pop' },
      { id: 'hip-hop', label: 'Hip-hop' },
      { id: 'dance', label: 'Dance' },
      { id: 'electronic', label: 'Electronic' },
      { id: 'chill', label: 'Chill' },
      { id: 'lo-fi', label: 'Lo-fi' },
      { id: 'cinematic', label: 'Cinematic' },
      { id: 'instrumental', label: 'Instrumental' },
      { id: 'sfx', label: 'SFX' },
      { id: 'favorites', label: `${isPl ? 'Ulubione' : 'Saved'} (${favoriteTracks.length})` },
      { id: 'recent', label: `${isPl ? 'Ostatnie' : 'Recent'} (${recentTracks.length})` },
    ],
    [favoriteTracks.length, isPl, recentTracks.length]
  );

  const selectedMaxDuration = Math.max(
    10,
    Math.min(300, sourceTrackDuration || musicAttribution?.durationSeconds || 150)
  );
  const currentStart = Math.min(
    Math.max(0, selectedMaxDuration - 5),
    Math.max(0, musicAttribution?.startSeconds ?? 0)
  );
  const maxRemainingLen = Math.max(5, selectedMaxDuration - currentStart);
  const currentLen = Math.min(
    maxRemainingLen,
    Math.max(5, musicAttribution?.durationSeconds ?? maxRemainingLen)
  );

  const isSelectedPreviewPlaying = Boolean(
    musicAttribution?.trackId && playingTrackId === musicAttribution.trackId
  );

  return (
    <div className="space-y-3.5">
      {/* Header + Audio Library badge + Local Audio & Video Audio Import */}
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-white">
                {isPl ? 'Muzyka i audio' : 'Music & Audio'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/40">
                {spotifyConfigured
                  ? isPl
                    ? 'Pełny katalog'
                    : 'Full catalog'
                  : isPl
                  ? 'Biblioteka audio'
                  : 'Audio Library'}
              </span>
            </div>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
              {isPl
                ? 'Wybierz utwór z biblioteki, przytnij dowolny fragment, wgraj plik audio lub wyodrębnij dźwięk z filmu z galerii.'
                : 'Pick a track, trim any segment, upload audio, or extract audio directly from a gallery video.'}
            </p>
          </div>
        </div>

        <input
          ref={localFileInputRef}
          type="file"
          accept="audio/*"
          multiple
          onChange={handleImportLocalAudio}
          className="hidden"
        />
        <input
          ref={localVideoInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => void handleExtractAudioFromVideo(e)}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => localFileInputRef.current?.click()}
            className="min-h-[38px] px-3 rounded-[14px] bg-[#1B1B26] border border-[#20D6C7]/45 text-[#20D6C7] active:bg-[#20D6C7]/15 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isPl ? 'Dodaj plik audio' : 'Upload audio'}</span>
          </button>
          <button
            type="button"
            disabled={extractingVideoAudio}
            onClick={() => localVideoInputRef.current?.click()}
            className="min-h-[38px] px-3 rounded-[14px] bg-[#1B1B26] border border-[#8B5CF6]/45 text-[#C4B5FD] active:bg-[#8B5CF6]/15 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {extractingVideoAudio
                ? isPl
                  ? 'Wyodrębnianie...'
                  : 'Extracting...'
                : isPl
                ? 'Audio z filmu'
                : 'From video'}
            </span>
          </button>
        </div>

        {extractError && (
          <p className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {extractError}
          </p>
        )}
      </div>

      {/* Live Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDebouncedQuery(queryText.trim());
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={
              isPl ? 'Szukaj utworu, artysty lub SFX...' : 'Search song, artist, or SFX...'
            }
            className="w-full h-11 pl-9 pr-9 rounded-[14px] bg-[#14141C] border border-[#292936] focus:border-[#1DB954] focus:outline-none text-[13px] text-white placeholder:text-[#71717A]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setDebouncedQuery('');
              }}
              aria-label={isPl ? 'Wyczyść' : 'Clear'}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#A1A1AA] active:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <Button type="submit" size="sm" isLoading={loadingList} className="h-11 rounded-[14px] px-4">
          {isPl ? 'Szukaj' : 'Go'}
        </Button>
      </form>

      {/* Selected Track Waveform Fragment Trimmer */}
      {musicAttribution && !isLegacySynthTrack(musicAttribution.trackId) && (
        <div className="p-3 rounded-[18px] border border-[#20D6C7]/45 bg-[#14141C] space-y-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!musicAttribution.previewUrl}
              onClick={() => {
                if (musicAttribution.previewUrl) {
                  void playUrlPreview(
                    musicAttribution.trackId || 'selected-preview',
                    musicAttribution.previewUrl,
                    currentStart,
                    currentLen
                  );
                }
              }}
              aria-label={isSelectedPreviewPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#1DB954] to-[#20D6C7] text-[#09090D] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            >
              {isSelectedPreviewPlaying ? (
                <Pause className="w-4 h-4 fill-[#09090D]" />
              ) : (
                <Play className="w-4 h-4 fill-[#09090D] ml-0.5" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-white truncate">
                {musicAttribution.title}
              </p>
              <p className="text-[11px] text-[#20D6C7] font-semibold truncate tabular-nums">
                {musicAttribution.artist} · {Math.round(currentStart)}s –{' '}
                {Math.round(Math.min(selectedMaxDuration, currentStart + currentLen))}s
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onChangeMusicAttribution(undefined);
              }}
              aria-label={t.studio.clearMusicBtn}
              className="w-9 h-9 rounded-[12px] text-[#EF4444] active:bg-[#EF4444]/15 inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="relative h-10 rounded-[12px] bg-[#09090D] border border-[#292936] px-2 flex items-center justify-between gap-[2px] overflow-hidden">
            {WAVEFORM_BARS.map((heightPct, idx) => {
              const barSec = (idx / WAVEFORM_BARS.length) * selectedMaxDuration;
              const inWindow = barSec >= currentStart && barSec <= currentStart + currentLen;
              const isPlayed =
                isSelectedPreviewPlaying && previewDuration > 0 && barSec <= previewProgress;
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPct}%` }}
                  className={`flex-1 rounded-full ${
                    isPlayed
                      ? 'bg-[#1DB954]'
                      : inWindow
                      ? 'bg-gradient-to-t from-[#8B5CF6] to-[#20D6C7]'
                      : 'bg-[#292936]'
                  }`}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] text-[#A1A1AA]">
            <label className="space-y-1">
              <span className="flex justify-between">
                <span>{isPl ? 'Początek (przytnij)' : 'Trim start'}</span>
                <strong className="text-white tabular-nums">{Math.round(currentStart)}s</strong>
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, selectedMaxDuration - 5)}
                step={1}
                value={currentStart}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  const maxLenAfter = Math.max(5, selectedMaxDuration - nextStart);
                  updateAudioOption({
                    startSeconds: nextStart,
                    durationSeconds: Math.min(currentLen, maxLenAfter),
                  });
                }}
                className="w-full accent-[#8B5CF6] h-5"
              />
            </label>
            <label className="space-y-1">
              <span className="flex justify-between">
                <span>{isPl ? 'Długość fragmentu' : 'Trim length'}</span>
                <strong className="text-[#20D6C7] tabular-nums">{Math.round(currentLen)}s</strong>
              </span>
              <input
                type="range"
                min={5}
                max={maxRemainingLen}
                step={1}
                value={currentLen}
                onChange={(e) => updateAudioOption({ durationSeconds: Number(e.target.value) })}
                className="w-full accent-[#20D6C7] h-5"
              />
            </label>
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] text-[#A1A1AA]">
            <span className="tabular-nums">
              {isPl
                ? `Pełny utwór: ${Math.round(selectedMaxDuration)}s`
                : `Full track: ${Math.round(selectedMaxDuration)}s`}
            </span>
            <div className="flex items-center gap-1.5">
              {[15, 30, 60].map((presetSec) => (
                <button
                  key={presetSec}
                  type="button"
                  disabled={presetSec > selectedMaxDuration}
                  onClick={() => {
                    const maxLenAfter = Math.max(5, selectedMaxDuration - currentStart);
                    updateAudioOption({ durationSeconds: Math.min(presetSec, maxLenAfter) });
                  }}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer disabled:opacity-35 ${
                    Math.round(currentLen) === Math.min(presetSec, maxRemainingLen)
                      ? 'bg-[#20D6C7]/20 border-[#20D6C7]/60 text-[#20D6C7]'
                      : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {presetSec}s
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Horizontal Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar studio-scroll-x">
        {tabs.map((tab) => {
          const active = !debouncedQuery && musicTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setQueryText('');
                setDebouncedQuery('');
                setMusicTab(tab.id);
              }}
              className={`min-h-[36px] px-3 rounded-[14px] border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 active:scale-95 transition-transform ${
                active
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D] border-transparent'
                  : 'bg-[#14141C] text-[#A1A1AA] border-[#292936]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Track List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#A1A1AA] flex items-center gap-1.5 truncate">
            {debouncedQuery ? (
              <>
                <Search className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
                <span className="truncate">
                  {isPl ? `Wyniki: „${debouncedQuery}”` : `Results: "${debouncedQuery}"`}
                </span>
              </>
            ) : musicTab === 'favorites' ? (
              <>
                <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                {isPl ? 'Ulubione utwory' : 'Favorites'}
              </>
            ) : musicTab === 'recent' ? (
              <>
                <History className="w-3.5 h-3.5 text-[#20D6C7] shrink-0" />
                {isPl ? 'Ostatnio używane' : 'Recently used'}
              </>
            ) : (
              <>
                <Music2 className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
                <span className="truncate">{activeProvider}</span>
              </>
            )}
          </span>

          {!debouncedQuery && FEED_CATEGORY_TABS.has(musicTab) && (
            <button
              type="button"
              onClick={() => void loadCatalog({ forceRefresh: true })}
              disabled={loadingList}
              className="text-[#A1A1AA] active:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              <span>{isPl ? 'Odśwież' : 'Refresh'}</span>
            </button>
          )}
        </div>

        {/* User's uploaded local audio files */}
        {localTracks.length > 0 && !debouncedQuery && musicTab !== 'favorites' && musicTab !== 'recent' && (
          <div className="space-y-1.5">
            {localTracks.map((lt) => (
              <TrackRow
                key={lt.id}
                track={{ ...lt, previewAllowed: true }}
                isPlaying={playingTrackId === lt.id}
                isSelected={musicAttribution?.trackId === lt.id}
                isFavorite={favoriteIdSet.has(lt.id)}
                isPl={isPl}
                onTogglePlay={handleTogglePlayTrack}
                onSelect={handleSelectTrack}
                onToggleFav={handleToggleFav}
              />
            ))}
          </div>
        )}

        {catalogError && (
          <div className="p-2.5 rounded-[14px] bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2 text-xs text-rose-300">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {catalogError}
            </span>
            <button
              type="button"
              onClick={() => void loadCatalog({ forceRefresh: true })}
              className="text-[11px] font-bold underline shrink-0 cursor-pointer"
            >
              {isPl ? 'Ponów' : 'Retry'}
            </button>
          </div>
        )}

        {!debouncedQuery && (musicTab === 'favorites' || musicTab === 'recent') ? (
          (musicTab === 'favorites' ? favoriteTracks : recentTracks).length === 0 ? (
            <div className="p-5 rounded-[18px] bg-[#14141C] border border-[#292936] text-center space-y-1">
              <p className="text-xs font-bold text-white">
                {musicTab === 'favorites'
                  ? isPl
                    ? 'Brak ulubionych utworów'
                    : 'No favorite tracks yet'
                  : isPl
                  ? 'Brak ostatnio używanych utworów'
                  : 'No recent tracks yet'}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {musicTab === 'favorites'
                  ? isPl
                    ? 'Kliknij serduszko przy piosence, aby ją zapisać.'
                    : 'Tap the heart on any song to save it here.'
                  : isPl
                  ? 'Wybrane utwory pojawią się tutaj automatycznie.'
                  : 'Songs you select will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-0.5 studio-scroll-y">
              {(musicTab === 'favorites' ? favoriteTracks : recentTracks).map((tr) => (
                <TrackRow
                  key={tr.id}
                  track={{
                    id: tr.id,
                    title: tr.title,
                    artist: tr.artist,
                    license: tr.license,
                    artworkUrl: tr.artworkUrl,
                    previewUrl: tr.previewUrl,
                    durationSeconds: tr.durationSeconds,
                    source: tr.previewUrl?.startsWith('blob:')
                      ? 'local'
                      : tr.sourceProvider === 'spotify'
                      ? 'spotify'
                      : 'itunes',
                    previewAllowed: Boolean(tr.previewUrl),
                  }}
                  isPlaying={playingTrackId === tr.id}
                  isSelected={musicAttribution?.trackId === tr.id}
                  isFavorite={favoriteIdSet.has(tr.id)}
                  isPl={isPl}
                  onTogglePlay={handleTogglePlayTrack}
                  onSelect={handleSelectTrack}
                  onToggleFav={handleToggleFav}
                />
              ))}
            </div>
          )
        ) : loadingList ? (
          <div className="space-y-1.5 py-1">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-[64px] rounded-[16px] bg-[#14141C] border border-[#292936] flex items-center gap-2.5 px-2"
              >
                <div className="w-12 h-12 rounded-[12px] bg-[#1B1B26] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-2/3 rounded-full bg-[#1B1B26]" />
                  <div className="h-2.5 w-1/2 rounded-full bg-[#1B1B26]" />
                </div>
              </div>
            ))}
            <p className="text-[11px] text-[#A1A1AA] text-center flex items-center justify-center gap-1.5 pt-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1DB954]" />
              {isPl ? 'Ładowanie utworów...' : 'Loading songs...'}
            </p>
          </div>
        ) : catalogTracks.length === 0 ? (
          <div className="p-5 rounded-[18px] bg-[#14141C] border border-[#292936] text-center space-y-1">
            <p className="text-xs font-bold text-white">
              {isPl ? 'Brak wyników' : 'No results'}
            </p>
            <p className="text-[11px] text-[#A1A1AA]">
              {isPl
                ? 'Wpisz inny tytuł, artystę albo dodaj własny plik audio.'
                : 'Try another query or upload your own audio file.'}
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-0.5 studio-scroll-y">
            {catalogTracks.map((tr) => (
              <TrackRow
                key={tr.id}
                track={tr}
                isPlaying={playingTrackId === tr.id}
                isSelected={musicAttribution?.trackId === tr.id}
                isFavorite={favoriteIdSet.has(tr.id)}
                isPl={isPl}
                onTogglePlay={handleTogglePlayTrack}
                onSelect={handleSelectTrack}
                onToggleFav={handleToggleFav}
              />
            ))}
          </div>
        )}
      </div>

      {/* Audio Mix Controls */}
      <div className="p-3.5 rounded-[18px] bg-[#14141C] border border-[#292936] space-y-3">
        <label className="block space-y-1 text-xs text-white">
          <span className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Volume2 className="w-3.5 h-3.5 text-[#20D6C7]" />
              {t.studio.originalAudioLabel}
            </span>
            <strong className="tabular-nums">{Math.round(originalAudioVolume * 100)}%</strong>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={originalAudioVolume}
            onChange={(e) => onChangeOriginalAudioVolume(Number(e.target.value))}
            className="w-full accent-[#8B5CF6] h-5"
          />
        </label>

        <label className="block space-y-1 text-xs text-white">
          <span className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Music2 className="w-3.5 h-3.5 text-[#1DB954]" />
              {t.studio.musicVolumeLabel}
            </span>
            <strong className="tabular-nums">{Math.round(musicVolume * 100)}%</strong>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={!musicAttribution}
            value={musicVolume}
            onChange={(e) => updateAudioOption({ volume: Number(e.target.value) })}
            className="w-full accent-[#1DB954] h-5 disabled:opacity-45"
          />
        </label>

        {musicAttribution && (
          <div className="pt-2 border-t border-[#292936] space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[11px] text-[#A1A1AA]">
                <span className="flex items-center justify-between">
                  <span>{t.studio.fadeInLabel}</span>
                  <strong className="text-white tabular-nums">
                    {(musicAttribution.fadeInSeconds ?? 0.5).toFixed(1)}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={musicAttribution.fadeInSeconds ?? 0.5}
                  onChange={(e) => updateAudioOption({ fadeInSeconds: Number(e.target.value) })}
                  className="w-full accent-[#8B5CF6] h-5"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[#A1A1AA]">
                <span className="flex items-center justify-between">
                  <span>{t.studio.fadeOutLabel}</span>
                  <strong className="text-white tabular-nums">
                    {(musicAttribution.fadeOutSeconds ?? 1).toFixed(1)}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={musicAttribution.fadeOutSeconds ?? 1}
                  onChange={(e) => updateAudioOption({ fadeOutSeconds: Number(e.target.value) })}
                  className="w-full accent-[#20D6C7] h-5"
                />
              </label>
            </div>

            <Switch
              id="music-duck-original"
              checked={Boolean(musicAttribution.duckOriginalAudio)}
              onChange={(checked) => updateAudioOption({ duckOriginalAudio: checked })}
              label={t.studio.duckAudioLabel}
              description={t.studio.duckAudioDesc}
            />
          </div>
        )}
      </div>
    </div>
  );
}
