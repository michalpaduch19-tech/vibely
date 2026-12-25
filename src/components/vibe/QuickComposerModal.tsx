import React, { useEffect, useMemo, useState } from 'react';
import {
  AtSign,
  Eye,
  Film,
  HeartHandshake,
  ImagePlus,
  MapPin,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { analyzeContentSafety } from '../../services/safety/contentSafety';
import { isVideoMediaUrl, probeVideoFile } from '../../utils/media';
import {
  VibeFormat,
  VibeMood,
  VibeVisibility,
} from '../../types/vibe';
import { Button } from '../ui/Button';
import { Input, SegmentedControl, Select, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

export function QuickComposerModal() {
  const {
    isComposerModalOpen,
    setComposerModalOpen,
    composerPreset,
    createVibe,
    profile,
    userSettings,
  } = useWorkspace();
  const { navigate } = useRouter();
  const { t } = useLanguage();

  const resolveDefaultVisibility = (): VibeVisibility => {
    const preferred = userSettings?.defaultPostVisibility ?? 'space';
    if (profile?.isPrivate && preferred === 'space') {
      return 'followers';
    }
    return preferred;
  };

  const [format, setFormat] = useState<VibeFormat>('post');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [taggedInput, setTaggedInput] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [mood, setMood] = useState<VibeMood>('Chill');
  const [visibility, setVisibility] = useState<VibeVisibility>(() =>
    resolveDefaultVisibility()
  );
  const [mediaFile, setMediaFile] = useState<File | undefined>(undefined);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | undefined>(undefined);
  const [probedVideoDuration, setProbedVideoDuration] = useState<number | undefined>(undefined);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isPl = t.time.locale.startsWith('pl');

  useEffect(() => {
    if (isComposerModalOpen) {
      setVisibility(resolveDefaultVisibility());
      if (composerPreset) {
        setFormat('post');
        if (composerPreset.title !== undefined) setTitle(composerPreset.title);
        if (composerPreset.content !== undefined) setContent(composerPreset.content);
        if (composerPreset.mood) setMood(composerPreset.mood);
        if (composerPreset.hashtags) {
          setHashtagsInput(composerPreset.hashtags.map((tag) => `#${tag}`).join(' '));
        }
        if (composerPreset.title || (composerPreset.hashtags && composerPreset.hashtags.length > 0)) {
          setShowOptionalDetails(true);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composerPreset, isComposerModalOpen]);

  useEffect(() => {
    if (profile?.isPrivate && visibility === 'space') {
      setVisibility('followers');
    }
  }, [profile?.isPrivate, visibility]);

  useEffect(() => {
    return () => {
      if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(mediaPreviewUrl);
      }
    };
  }, [mediaPreviewUrl]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setMediaFile(file);
    setMediaPreviewUrl(nextUrl);
    if (file.type.startsWith('video/')) {
      void probeVideoFile(file)
        .then((meta) => {
          const secs = Number(meta?.durationSeconds ?? 0);
          if (Number.isFinite(secs) && secs > 0) {
            setProbedVideoDuration(Math.min(300, Math.round(secs)));
          }
        })
        .catch(() => setProbedVideoDuration(undefined));
    } else {
      setProbedVideoDuration(undefined);
    }
  };

  const handleClearMedia = () => {
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFile(undefined);
    setMediaPreviewUrl(undefined);
    setProbedVideoDuration(undefined);
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setHashtagsInput('');
    setLocationInput('');
    setTaggedInput('');
    setPreviewMode(false);
    setMood('Chill');
    setVisibility(resolveDefaultVisibility());
    setFormat('post');
    setShowOptionalDetails(false);
    handleClearMedia();
    setError(null);
  };

  const handleClose = () => {
    setComposerModalOpen(false);
    setError(null);
  };

  const buildFinalContent = () => {
    const parts: string[] = [content.trim()];
    const cleanTagged = taggedInput
      .split(/[\s,;]+/)
      .map((s) => s.replace(/^@+/, '').trim())
      .filter(Boolean)
      .map((s) => `@${s}`);
    if (cleanTagged.length > 0) {
      parts.push(cleanTagged.join(' '));
    }
    if (locationInput.trim()) {
      parts.push(`📍 ${locationInput.trim()}`);
    }
    return parts.filter(Boolean).join('\n');
  };

  const submitWithVisibility = async (targetVisibility: VibeVisibility) => {
    if (content.trim().length < 3) {
      setError(t.composer.validationContent);
      return;
    }
    if (targetVisibility !== 'draft' && !mediaFile && !mediaPreviewUrl) {
      setError(
        isPl
          ? 'Aby opublikować post lub rolkę, dodaj zdjęcie albo film.'
          : 'Add a photo or video before publishing.'
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const parsedTags = hashtagsInput
        .split(/[\s,;]+/)
        .map((tag) => tag.replace(/^#+/, '').trim())
        .filter(Boolean);

      await createVibe({
        format,
        title,
        content: buildFinalContent(),
        mood,
        visibility: targetVisibility,
        hashtags: parsedTags,
        mediaFile,
        mediaPreviewUrl,
        backdropVariant:
          mood === 'Creative' || mood === 'Happy'
            ? 'mint-navy'
            : mood === 'Cozy' || mood === 'Chill'
            ? 'lavender-mist'
            : 'violet-blue',
        durationSeconds:
          probedVideoDuration ?? (format === 'clip' ? 15 : undefined),
      });

      resetForm();
      setComposerModalOpen(false);
      if (targetVisibility === 'draft') {
        navigate('create');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.composer.saveError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitWithVisibility(visibility);
  };

  const safetyCheck = useMemo(
    () => analyzeContentSafety({ title, text: content }),
    [content, title]
  );
  const isBannedAccount = profile?.safetyStatus === 'banned';
  const isRestrictedAccount = profile?.safetyStatus === 'restricted';
  const hasMedia = Boolean(mediaFile || mediaPreviewUrl);
  const isPublishBlocked =
    isBannedAccount ||
    (isRestrictedAccount && visibility !== 'draft') ||
    (visibility !== 'draft' && !hasMedia);

  const compactTitleToggleLabel = useMemo(() => {
    const cleanTitleLabel = t.composer.titleLabel.replace(/\s*\([^)]*\)/g, '').trim();
    return format === 'post' ? `+ ${cleanTitleLabel} · #` : `+ ${cleanTitleLabel}`;
  }, [format, t.composer.titleLabel]);

  return (
    <Modal
      isOpen={isComposerModalOpen}
      onClose={handleClose}
      title={t.composer.title}
      compact
      footer={
        <>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Save className="w-3.5 h-3.5" />}
            disabled={isSubmitting || isBannedAccount || content.trim().length < 3}
            onClick={() => void submitWithVisibility('draft')}
          >
            {isPl ? 'Zapisz szkic' : 'Save draft'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              handleClose();
              navigate('create');
            }}
          >
            {t.composer.openFullStudio}
          </Button>
          <Button
            size="sm"
            type="submit"
            form="vs-quick-composer-form"
            isLoading={isSubmitting}
            disabled={isPublishBlocked}
          >
            {t.composer.submit}
          </Button>
        </>
      }
    >
      <form id="vs-quick-composer-form" onSubmit={handleSubmit} className="space-y-2.5">
        {(isBannedAccount || isRestrictedAccount) && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isBannedAccount
                ? t.safety.composerBannedBanner
                : t.safety.composerRestrictedBanner}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl<VibeFormat>
            ariaLabel={t.composer.formatAria}
            value={format}
            onChange={(nextFormat) => {
              setFormat(nextFormat);
              if (nextFormat === 'clip' && visibility === 'followers' && !profile?.isPrivate) {
                setVisibility('space');
              }
            }}
            options={[
              { value: 'post', label: t.composer.formatPost },
              { value: 'clip', label: t.composer.formatClip },
            ]}
          />

          <div className="min-w-[132px] flex-1 sm:flex-initial">
            <Select
              id="quick-vibe-visibility"
              label=""
              ariaLabel={t.composer.visibilityLabel}
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as VibeVisibility)}
              className="!min-h-[38px] !py-1.5 !text-xs"
              options={
                format === 'post'
                  ? [
                      ...(profile?.isPrivate
                        ? []
                        : [{ value: 'space', label: t.create.visibilitySpace }]),
                      { value: 'followers', label: t.create.visibilityFollowers },
                      { value: 'draft', label: t.create.visibilityDraft },
                    ]
                  : [
                      ...(profile?.isPrivate
                        ? [{ value: 'followers', label: t.create.visibilityFollowers }]
                        : [{ value: 'space', label: t.create.visibilitySpace }]),
                      { value: 'draft', label: t.create.visibilityDraft },
                    ]
              }
            />
          </div>
        </div>

        <Textarea
          id="quick-vibe-content"
          label=""
          aria-label={t.composer.contentLabel}
          placeholder={t.composer.contentPlaceholder}
          rows={3}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (error) setError(null);
          }}
          error={error ?? undefined}
          rightMeta={`${content.length}/3000`}
          maxLength={3000}
          className="!min-h-[76px] max-h-[140px] !py-2 !text-sm"
        />

        {safetyCheck.crisisDetected ? (
          <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-2 text-xs text-[#465473] dark:text-[#C5D1EA]">
            <HeartHandshake className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.safety.composerCrisisTitle}
              </p>
              <p>{t.safety.composerCrisisDesc}</p>
            </div>
          </div>
        ) : safetyCheck.riskLevel !== 'safe' ? (
          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-2 text-xs text-[#465473] dark:text-[#C5D1EA]">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.safety.composerCautionTitle}
              </p>
              <p>{t.safety.composerCautionDesc}</p>
            </div>
          </div>
        ) : null}

        {previewMode && (
          <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border-strong)] space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--vs-accent-ink)]">
              {isPl ? 'Podgląd posta' : 'Post preview'}
            </p>
            {title.trim() && (
              <p className="text-sm font-semibold text-[var(--vs-ink)]">{title.trim()}</p>
            )}
            <p className="text-xs sm:text-sm text-[var(--vs-ink)] whitespace-pre-wrap break-words">
              {buildFinalContent() || (isPl ? 'Wpisz treść posta...' : 'Write your post...')}
            </p>
            {hashtagsInput.trim() && (
              <p className="text-xs text-[var(--vs-accent-ink)]">{hashtagsInput.trim()}</p>
            )}
          </div>
        )}

        {showOptionalDetails && (
          <div className="grid grid-cols-1 gap-2 pt-0.5">
            <Input
              id="quick-vibe-title"
              label=""
              aria-label={t.composer.titleLabel}
              placeholder={t.composer.titlePlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              className="!min-h-[38px] !py-1.5 !text-xs"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  maxLength={80}
                  placeholder={isPl ? 'Dodaj lokalizację' : 'Add location'}
                  aria-label={isPl ? 'Lokalizacja' : 'Location'}
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
                />
              </div>
              <div className="relative">
                <AtSign className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={taggedInput}
                  onChange={(e) => setTaggedInput(e.target.value)}
                  maxLength={120}
                  placeholder={isPl ? 'Oznacz znajomych (@nick)' : 'Tag friends (@handle)'}
                  aria-label={isPl ? 'Oznacz znajomych' : 'Tag friends'}
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
                />
              </div>
            </div>

            {format === 'post' && (
              <Input
                id="quick-vibe-hashtags"
                label=""
                aria-label={t.composer.hashtagsLabel}
                placeholder={t.composer.hashtagsPlaceholder}
                value={hashtagsInput}
                onChange={(e) => setHashtagsInput(e.target.value)}
                className="!min-h-[38px] !py-1.5 !text-xs"
              />
            )}
          </div>
        )}

        {profile?.isPrivate && format === 'post' && (
          <p className="text-[11px] text-[var(--vs-ink-muted)] leading-snug">
            {t.create.privateAccountVisibilityHint}
          </p>
        )}

        {mediaPreviewUrl && (
          <div className="overflow-hidden rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]">
            {isVideoMediaUrl(mediaPreviewUrl, mediaFile?.type) ? (
              <video
                src={mediaPreviewUrl}
                controls
                playsInline
                muted
                className="w-full max-h-52 object-contain bg-[#0A0F1F]"
              />
            ) : (
              <img
                src={mediaPreviewUrl}
                alt={t.vibeCard.mediaAlt}
                className="w-full max-h-44 object-cover"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <label className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs font-medium text-[var(--vs-ink)] hover:border-[var(--vs-border-strong)] transition-colors cursor-pointer max-w-[230px]">
              {mediaFile?.type.startsWith('video/') ? (
                <Film className="w-3.5 h-3.5 text-[#20D6C7] shrink-0" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-[var(--vs-accent-ink)] shrink-0" />
              )}
              <span className="truncate">
                {mediaFile
                  ? mediaFile.name
                  : t.time.locale.startsWith('pl')
                  ? 'Zdjęcie lub film'
                  : 'Photo or video'}
              </span>
              <input
                type="file"
                accept="image/*,video/mp4,video/webm,video/quicktime"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {!mediaPreviewUrl && visibility !== 'draft' && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400">
                {isPl ? 'Wymagane zdjęcie lub film' : 'Photo or video required'}
              </span>
            )}
            {mediaPreviewUrl && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<X className="w-3.5 h-3.5" />}
                onClick={handleClearMedia}
                className="!min-h-[34px] !px-2.5 !text-xs"
              >
                {t.composer.removeImage}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                previewMode
                  ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                  : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isPl ? 'Podgląd' : 'Preview'}</span>
            </button>

            {!showOptionalDetails && (
              <button
                type="button"
                onClick={() => setShowOptionalDetails(true)}
                className="text-xs font-medium text-[var(--vs-accent-ink)] hover:underline px-1.5 py-1 cursor-pointer shrink-0"
              >
                {compactTitleToggleLabel}
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
