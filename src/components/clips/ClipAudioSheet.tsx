import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Disc3,
  Film,
  Music2,
  Play,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { VibeItem } from '../../types/vibe';
import { formatDisplayNameOnly } from '../../utils/formatters';
import { isVideoMediaUrl } from '../../utils/media';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface ClipAudioSheetProps {
  isOpen: boolean;
  onClose: () => void;
  clip: VibeItem | null;
  allClips: VibeItem[];
  onSelectClip: (clipId: string) => void;
  onOpenAuthorProfile: (authorId: string) => void;
  onUseSound: (clip: VibeItem) => void;
}

export function ClipAudioSheet({
  isOpen,
  onClose,
  clip,
  allClips,
  onSelectClip,
  onOpenAuthorProfile,
  onUseSound,
}: ClipAudioSheetProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';

  const attribution = clip?.musicAttribution;
  const hasMusicTrack = Boolean(attribution?.title?.trim());

  const soundTitle = useMemo(() => {
    if (!clip) return '';
    if (hasMusicTrack && attribution?.title) return attribution.title;
    const creator = formatDisplayNameOnly(clip.authorName, t.profile.defaultCreatorName);
    return isPl ? `Oryginalny dźwięk · ${creator}` : `Original audio · ${creator}`;
  }, [attribution?.title, clip, hasMusicTrack, isPl, t.profile.defaultCreatorName]);

  const soundArtist = useMemo(() => {
    if (!clip) return '';
    if (hasMusicTrack && attribution?.artist) return attribution.artist;
    return `@${clip.authorHandle}`;
  }, [attribution?.artist, clip, hasMusicTrack]);

  const licenseInfo = useMemo(() => {
    if (!clip) {
      return { canReuse: false, label: '', detail: '', tone: 'neutral' as const };
    }
    if (hasMusicTrack && attribution) {
      const rawLicense = (attribution.license || '').toLowerCase();
      const isRestricted =
        rawLicense.includes('restricted') ||
        rawLicense.includes('no-remix') ||
        rawLicense.includes('private') ||
        rawLicense.includes('copyright');
      if (isRestricted) {
        return {
          canReuse: false,
          label: isPl ? 'Użycie ograniczone' : 'Restricted usage',
          detail: isPl
            ? 'Ten utwór nie jest dostępny do ponownego użycia w Studio.'
            : 'This track is not available for reuse in Studio.',
          tone: 'warn' as const,
        };
      }
      return {
        canReuse: true,
        label: attribution.license || (isPl ? 'Licencja biblioteki Studio' : 'Studio library license'),
        detail:
          attribution.attributionText ||
          (isPl
            ? 'Dostępny do legalnego użycia w nowych rolkach w Studio.'
            : 'Cleared for reuse in new reels inside Studio.'),
        tone: 'ok' as const,
      };
    }

    return {
      canReuse: true,
      label: isPl ? 'Oryginalne audio twórcy' : 'Creator original audio',
      detail: isPl
        ? 'Możesz nagrać własną rolkę i dodać ten dźwięk lub podobny podkład w Studio.'
        : 'Open Studio to build a new reel inspired by this sound.',
      tone: 'neutral' as const,
    };
  }, [attribution, clip, hasMusicTrack, isPl]);

  const matchingClips = useMemo(() => {
    if (!clip) return [];
    const targetTrackId = attribution?.trackId?.trim().toLowerCase();
    const targetTitle = attribution?.title?.trim().toLowerCase();
    const targetArtist = attribution?.artist?.trim().toLowerCase();

    return allClips.filter((item) => {
      if (item.id === clip.id) return true;
      const other = item.musicAttribution;
      if (!hasMusicTrack) {
        return !other?.title && item.authorId === clip.authorId;
      }
      if (!other) return false;
      if (targetTrackId && other.trackId?.trim().toLowerCase() === targetTrackId) {
        return true;
      }
      if (
        targetTitle &&
        other.title?.trim().toLowerCase() === targetTitle &&
        (!targetArtist || other.artist?.trim().toLowerCase() === targetArtist)
      ) {
        return true;
      }
      return false;
    });
  }, [allClips, attribution?.artist, attribution?.title, attribution?.trackId, clip, hasMusicTrack]);

  if (!clip) return null;

  const coverSrc =
    clip.posterUrl || (!isVideoMediaUrl(clip.mediaPreviewUrl) ? clip.mediaPreviewUrl : undefined);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Dźwięk i muzyka' : 'Sound & audio'}
      description={
        isPl
          ? 'Informacje o ścieżce audio, licencji oraz rolkach korzystających z tego dźwięku.'
          : 'Track details, usage status, and reels using this audio.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.close}
          </Button>
          {licenseInfo.canReuse && (
            <Button
              leftIcon={<Sparkles className="w-4 h-4" />}
              onClick={() => {
                onClose();
                onUseSound(clip);
              }}
            >
              {isPl ? 'Użyj tego dźwięku' : 'Use this sound'}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {/* Track Header */}
        <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
          <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#0E1526] border border-[var(--vs-border)] shrink-0 flex items-center justify-center">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={soundTitle}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : clip.authorAvatarUrl ? (
              <img
                src={clip.authorAvatarUrl}
                alt={clip.authorName}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Music2 className="w-7 h-7 text-[var(--vs-accent)]" />
            )}
            <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center">
              <Disc3 className="w-3 h-3" />
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
              {soundTitle}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuthorProfile(clip.authorId);
              }}
              className="inline-flex items-center gap-1 text-xs text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent-ink)] cursor-pointer truncate max-w-full"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{soundArtist}</span>
            </button>
            <p className="text-[11px] text-[var(--vs-ink-muted)] tabular-nums">
              {isPl
                ? `${matchingClips.length} ${matchingClips.length === 1 ? 'rolka' : matchingClips.length < 5 ? 'rolki' : 'rolek'} w tym widoku`
                : `${matchingClips.length} ${matchingClips.length === 1 ? 'reel' : 'reels'} in feed`}
              {attribution?.sourceProvider ? ` · ${attribution.sourceProvider}` : ''}
            </p>
          </div>
        </div>

        {/* License / Usage Status */}
        <div
          className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
            licenseInfo.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : licenseInfo.tone === 'warn'
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
              : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] text-[var(--vs-ink-secondary)]'
          }`}
        >
          {licenseInfo.tone === 'warn' ? (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold text-[var(--vs-ink)]">{licenseInfo.label}</p>
            <p className="text-[var(--vs-ink-secondary)] leading-relaxed">{licenseInfo.detail}</p>
          </div>
        </div>

        {/* Reels Using This Sound */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--vs-ink-secondary)] uppercase tracking-wide">
            {isPl ? 'Rolki z tym dźwiękiem' : 'Reels using this sound'}
          </p>

          {matchingClips.length === 0 ? (
            <div className="py-6 text-center rounded-xl border border-dashed border-[var(--vs-border)] text-xs text-[var(--vs-ink-muted)]">
              <Film className="w-5 h-5 mx-auto mb-1.5 opacity-70" />
              {isPl ? 'Brak innych rolek z tym dźwiękiem.' : 'No other reels using this sound yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 max-h-[240px] overflow-y-auto pr-0.5">
              {matchingClips.map((item) => {
                const thumb =
                  item.posterUrl ||
                  (!isVideoMediaUrl(item.mediaPreviewUrl) ? item.mediaPreviewUrl : undefined);
                const isCurrent = item.id === clip.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectClip(item.id);
                      onClose();
                    }}
                    className={`relative aspect-[9/14] rounded-xl overflow-hidden bg-[#0E1526] border text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                      isCurrent ? 'border-[var(--vs-accent)] ring-1 ring-[var(--vs-accent)]' : 'border-[var(--vs-border)]'
                    }`}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.title || item.authorName}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[var(--vs-surface-subtle)]">
                        <Film className="w-5 h-5 text-[var(--vs-ink-muted)]" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white tabular-nums">
                        <Play className="w-2.5 h-2.5 fill-current" />
                        {new Intl.NumberFormat(t.time.locale).format(item.viewsCount ?? 0)}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-semibold uppercase text-[#B8A9FF]">
                          {isPl ? 'Teraz' : 'Now'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
