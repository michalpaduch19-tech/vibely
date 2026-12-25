import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ChatThemeId } from '../../types/vibe';
import { getChatThemeMeta } from '../../utils/chatThemes';

interface VoiceMessagePlayerProps {
  src: string;
  durationSec?: number;
  isMine: boolean;
  chatTheme?: ChatThemeId;
}

const SPEED_OPTIONS = [1, 1.5, 2] as const;

const WAVE_BARS = [
  30, 56, 42, 76, 94, 62, 38, 86, 96, 70, 48, 74, 90, 54, 34, 78, 64, 46, 84, 52, 36, 68, 50, 74,
];

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

let activeVoiceAudio: HTMLAudioElement | null = null;

export function VoiceMessagePlayer({
  src,
  durationSec,
  isMine,
  chatTheme = 'default',
}: VoiceMessagePlayerProps) {
  const { language, t } = useLanguage();
  const themeMeta = getChatThemeMeta(chatTheme);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [resolvedDuration, setResolvedDuration] = useState<number>(durationSec ?? 0);
  const [playbackRate, setPlaybackRate] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setResolvedDuration(durationSec ?? 0);
  }, [durationSec, src]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.playbackRate = playbackRate;
    }
  }, [playbackRate, src]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.muted = isMuted;
    }
  }, [isMuted, src]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const handleTimeUpdate = () => {
      setCurrentTime(el.currentTime || 0);
    };
    const handleDurationUpdate = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setResolvedDuration(el.duration);
      }
    };
    const handleEnded = () => {
      if (activeVoiceAudio === el) {
        activeVoiceAudio = null;
      }
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const handlePause = () => {
      if (activeVoiceAudio === el) {
        activeVoiceAudio = null;
      }
      setIsPlaying(false);
    };
    const handlePlay = () => {
      if (activeVoiceAudio && activeVoiceAudio !== el) {
        try {
          activeVoiceAudio.pause();
        } catch {
          // Ignore pause errors on previously active audio
        }
      }
      activeVoiceAudio = el;
      el.playbackRate = playbackRate;
      el.muted = isMuted;
      setIsPlaying(true);
    };

    el.addEventListener('timeupdate', handleTimeUpdate);
    el.addEventListener('loadedmetadata', handleDurationUpdate);
    el.addEventListener('durationchange', handleDurationUpdate);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('pause', handlePause);
    el.addEventListener('play', handlePlay);

    return () => {
      el.removeEventListener('timeupdate', handleTimeUpdate);
      el.removeEventListener('loadedmetadata', handleDurationUpdate);
      el.removeEventListener('durationchange', handleDurationUpdate);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('play', handlePlay);
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore cleanup errors on detached audio
      }
      if (activeVoiceAudio === el) {
        activeVoiceAudio = null;
      }
    };
  }, [isMuted, playbackRate, src]);

  const effectiveDuration = resolvedDuration > 0 ? resolvedDuration : durationSec ?? 1;
  const progressRatio = Math.min(1, Math.max(0, currentTime / effectiveDuration));

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      return;
    }
    if (activeVoiceAudio && activeVoiceAudio !== el) {
      try {
        activeVoiceAudio.pause();
      } catch {
        // Ignore pause error
      }
    }
    activeVoiceAudio = el;
    el.playbackRate = playbackRate;
    el.muted = isMuted;
    try {
      await el.play();
    } catch {
      if (activeVoiceAudio === el) {
        activeVoiceAudio = null;
      }
      setIsPlaying(false);
    }
  };

  const handleSeek = (barIndex: number) => {
    const el = audioRef.current;
    if (!el) return;
    const seekableDuration =
      Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : effectiveDuration;
    if (!Number.isFinite(seekableDuration) || seekableDuration <= 0) return;
    const ratio = (barIndex + 0.5) / WAVE_BARS.length;
    const nextTime = Math.max(0, Math.min(seekableDuration, ratio * seekableDuration));
    try {
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    } catch {
      // Some WebM streams disallow seeking before metadata buffers
    }
  };

  const handleCycleSpeed = () => {
    setPlaybackRate((prev) => {
      const idx = SPEED_OPTIONS.indexOf(prev);
      return SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    });
  };

  const displayTime = useMemo(() => {
    if (isPlaying || currentTime > 0) return formatTimer(currentTime);
    return formatTimer(resolvedDuration || durationSec || 0);
  }, [currentTime, durationSec, isPlaying, resolvedDuration]);

  return (
    <div className="flex items-center gap-2.5 min-w-[235px] max-w-[295px] py-0.5">
      <audio ref={audioRef} src={src} preload="metadata" playsInline className="hidden" />
      <button
        type="button"
        onClick={() => void togglePlay()}
        aria-label={isPlaying ? t.messages.pauseVoiceAria : t.messages.playVoiceAria}
        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer shadow-xs ${
          isMine ? themeMeta.voicePlayMineClass : themeMeta.voicePlayPartnerClass
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current translate-x-[1px]" />
        )}
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center gap-[2px] h-7">
          {WAVE_BARS.map((heightPct, idx) => {
            const barProgress = (idx + 1) / WAVE_BARS.length;
            const active = barProgress <= progressRatio;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSeek(idx)}
                aria-label={`${Math.round(barProgress * 100)}%`}
                className="flex-1 h-full flex items-center justify-center cursor-pointer group"
              >
                <span
                  style={{ height: `${heightPct}%` }}
                  className={`w-full max-w-[3px] rounded-full transition-colors ${
                    active
                      ? isMine
                        ? 'bg-white'
                        : themeMeta.voiceBarPartnerClass
                      : isMine
                      ? 'bg-white/35 group-hover:bg-white/65'
                      : 'bg-white/20 group-hover:bg-white/35'
                  }`}
                />
              </button>
            );
          })}
        </div>
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono-tabular ${
            isMine ? 'text-white/90' : 'text-[var(--vs-ink-secondary)]'
          }`}
        >
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <Mic
              className={`w-3 h-3 shrink-0 ${
                isMine ? 'text-white/95' : themeMeta.voiceIconPartnerClass
              }`}
            />
            <span className="font-semibold">{displayTime}</span>
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label={
                language === 'pl'
                  ? `Prędkość odtwarzania: ${playbackRate}x`
                  : `Playback speed: ${playbackRate}x`
              }
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none transition-colors cursor-pointer ${
                isMine
                  ? 'bg-white/20 hover:bg-white/30 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-[var(--vs-ink)]'
              }`}
            >
              {playbackRate}×
            </button>
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              aria-label={
                isMuted
                  ? language === 'pl'
                    ? 'Włącz dźwięk'
                    : 'Unmute voice note'
                  : language === 'pl'
                  ? 'Wycisz dźwięk'
                  : 'Mute voice note'
              }
              className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                isMine
                  ? 'hover:bg-white/20 text-white/90'
                  : 'hover:bg-white/15 text-[var(--vs-ink-secondary)]'
              }`}
            >
              {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
