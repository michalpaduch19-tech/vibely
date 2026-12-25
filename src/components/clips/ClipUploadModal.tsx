import React, { useEffect, useState } from 'react';
import {
  Film,
  ImagePlus,
  Send,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { extractHashtags } from '../../services/repositories/firebaseRepository';
import {
  VibeItem,
  VibeVisibility,
} from '../../types/vibe';
import { isVideoMediaUrl, probeVideoFile } from '../../utils/media';
import { Button } from '../ui/Button';
import {
  Input,
  Select,
  Switch,
  Textarea,
} from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface ClipUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (clip: VibeItem) => void;
}

export function ClipUploadModal({
  isOpen,
  onClose,
  onUploaded,
}: ClipUploadModalProps) {
  const { t, format } = useLanguage();
  const { profile, userSettings, createVibe } = useWorkspace();

  const defaultVisibility: VibeVisibility =
    userSettings?.defaultPostVisibility === 'draft'
      ? 'draft'
      : profile?.isPrivate
      ? 'followers'
      : userSettings?.defaultPostVisibility ?? 'space';

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [captions, setCaptions] = useState('');
  const [visibility, setVisibility] = useState<VibeVisibility>(defaultVisibility);
  const [backdropVariant, setBackdropVariant] =
    useState<VibeItem['backdropVariant']>('violet-blue');
  const [durationSeconds, setDurationSeconds] = useState('15');
  const [allowComments, setAllowComments] = useState(true);

  const [mediaFile, setMediaFile] = useState<File | undefined>(undefined);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | undefined>(undefined);
  const [posterFile, setPosterFile] = useState<File | undefined>(undefined);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | undefined>(undefined);
  const [autoCapturedPoster, setAutoCapturedPoster] = useState(false);

  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [landscapeNotice, setLandscapeNotice] = useState(false);

  const isBanned = profile?.safetyStatus === 'banned';
  const isRestricted = profile?.safetyStatus === 'restricted';
  const isPublishBlocked = isBanned || (isRestricted && visibility !== 'draft');

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setUploadPercent(null);
    setVisibility(
      userSettings?.defaultPostVisibility === 'draft'
        ? 'draft'
        : profile?.isPrivate
        ? 'followers'
        : userSettings?.defaultPostVisibility ?? 'space'
    );
  }, [isOpen, profile?.isPrivate, userSettings?.defaultPostVisibility]);

  useEffect(() => {
    return () => {
      if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(mediaPreviewUrl);
      }
    };
  }, [mediaPreviewUrl]);

  useEffect(() => {
    return () => {
      if (posterPreviewUrl && posterPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLandscapeNotice(false);

    if (file.size > 150 * 1024 * 1024) {
      setError(t.clips.fileTooLargeError);
      e.target.value = '';
      return;
    }

    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }

    const preview = URL.createObjectURL(file);

    if (isVideoMediaUrl(file.name, file.type)) {
      const probe = await probeVideoFile(file);
      if (probe.rawDurationSeconds && probe.rawDurationSeconds > 300) {
        URL.revokeObjectURL(preview);
        setError(
          format(t.clips.videoTooLongError, { seconds: probe.rawDurationSeconds })
        );
        e.target.value = '';
        return;
      }
      if (probe.width && probe.height && probe.width > probe.height) {
        setLandscapeNotice(true);
      }
      if (probe.durationSeconds) {
        setDurationSeconds(String(probe.durationSeconds));
      }
      if (probe.posterFile && probe.posterDataUrl && !posterFile) {
        setPosterFile(probe.posterFile);
        setPosterPreviewUrl(probe.posterDataUrl);
        setAutoCapturedPoster(true);
      }
    }

    setMediaFile(file);
    setMediaPreviewUrl(preview);
  };

  const handlePosterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (posterPreviewUrl && posterPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterFile(file);
    setPosterPreviewUrl(URL.createObjectURL(file));
    setAutoCapturedPoster(false);
  };

  const handleClearMedia = () => {
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFile(undefined);
    setMediaPreviewUrl(undefined);
    setLandscapeNotice(false);
  };

  const handleClearPoster = () => {
    if (posterPreviewUrl && posterPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterFile(undefined);
    setPosterPreviewUrl(undefined);
    setAutoCapturedPoster(false);
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setHashtagsInput('');
    setCaptions('');
    setBackdropVariant('violet-blue');
    setDurationSeconds('15');
    setAllowComments(true);
    handleClearMedia();
    handleClearPoster();
    setUploadPercent(null);
    setError(null);
    setLandscapeNotice(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBanned) return;

    if (content.trim().length < 3) {
      setError(t.create.validationContent);
      return;
    }

    const parsedDuration = Number(durationSeconds);
    if (Number.isNaN(parsedDuration) || parsedDuration < 1 || parsedDuration > 300) {
      setError(t.create.validationDuration);
      return;
    }

    setSubmitting(true);
    setError(null);
    setUploadPercent(mediaFile || posterFile ? 0 : null);

    try {
      const hashtags = extractHashtags(content, hashtagsInput);
      const created = await createVibe({
        format: 'clip',
        title,
        content,
        mood: profile?.preferredMood ?? 'Chill',
        visibility,
        backdropVariant,
        hashtags,
        captions: captions.trim() || undefined,
        allowComments,
        mediaPreviewUrl,
        mediaFile,
        posterFile,
        durationSeconds: parsedDuration,
        onUploadProgress: (pct) => setUploadPercent(pct),
      });
      resetForm();
      onUploaded(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.composer.saveError);
    } finally {
      setSubmitting(false);
      setUploadPercent(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.clips.uploadModalTitle}
      description={t.clips.uploadModalDesc}
      maxWidthClass="md:max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            form="vibeclip-upload-form"
            isLoading={submitting}
            disabled={isPublishBlocked}
            leftIcon={<Send className="w-4 h-4" />}
          >
            {submitting && uploadPercent !== null
              ? format(t.clips.uploadingStatus, { percent: uploadPercent })
              : t.clips.uploadSubmitBtn}
          </Button>
        </>
      }
    >
      <form id="vibeclip-upload-form" onSubmit={handleSubmit} className="space-y-4">
        {(isBanned || isRestricted) && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isBanned
                ? t.safety.composerBannedBanner
                : t.safety.composerRestrictedBanner}
            </span>
          </div>
        )}

        {/* Video File Picker & Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-7 space-y-3">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-[var(--vs-ink)]">
                {t.create.mediaLabelClip}
              </span>
              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-elevated)] transition-colors cursor-pointer text-center min-h-[96px]">
                <Upload className="w-5 h-5 text-[var(--vs-accent-ink)]" />
                <span className="text-xs font-medium text-[var(--vs-ink)] break-all">
                  {mediaFile ? mediaFile.name : t.clips.uploadVideoDropLabel}
                </span>
                <span className="text-[11px] text-[var(--vs-ink-muted)]">
                  {t.clips.uploadVideoHint}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,image/*"
                  onChange={(e) => void handleVideoFileChange(e)}
                  className="sr-only"
                />
              </label>
              {mediaFile && (
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<X className="w-3.5 h-3.5" />}
                  onClick={handleClearMedia}
                >
                  {t.create.removeImage}
                </Button>
              )}
              {landscapeNotice && (
                <p className="text-[11px] text-[var(--vs-accent-ink)]">
                  {t.clips.horizontalCropHint}
                </p>
              )}
            </div>

            {/* Poster Picker */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--vs-ink)]">
                {t.create.posterLabel}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-elevated)] cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-[var(--vs-accent-ink)]" />
                  <span>{t.create.posterChooseBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePosterFileChange}
                    className="sr-only"
                  />
                </label>
                {posterPreviewUrl && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<X className="w-3.5 h-3.5" />}
                    onClick={handleClearPoster}
                  >
                    {t.create.posterRemoveBtn}
                  </Button>
                )}
              </div>
              {autoCapturedPoster && (
                <p className="text-[11px] text-[#0F766E] dark:text-[#6EE7B7]">
                  {t.create.posterAutoCaptured}
                </p>
              )}
            </div>
          </div>

          {/* 9:16 Stage Preview */}
          <div className="sm:col-span-5 flex justify-center">
            <div className="w-36 aspect-[9/16] rounded-2xl overflow-hidden border border-[var(--vs-border-strong)] bg-[#080C17] flex items-center justify-center">
              {mediaPreviewUrl && isVideoMediaUrl(mediaPreviewUrl, mediaFile?.type) ? (
                <video
                  src={mediaPreviewUrl}
                  poster={posterPreviewUrl}
                  muted
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              ) : posterPreviewUrl || mediaPreviewUrl ? (
                <img
                  src={posterPreviewUrl || mediaPreviewUrl}
                  alt={t.clips.uploadPosterPreviewAlt}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-[#8E9EBE] px-3 text-center">
                  <Film className="w-6 h-6 text-[#B8A9FF]/50" />
                  <span className="text-[11px]">{t.clips.stageLabel}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <Input
          id="clip-modal-title"
          label={t.create.titleLabel}
          placeholder={t.create.titlePlaceholderClip}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={160}
        />

        <Textarea
          id="clip-modal-content"
          label={t.create.contentLabelClip}
          placeholder={t.create.contentPlaceholder}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (error) setError(null);
          }}
          rightMeta={`${content.length}/3000`}
          maxLength={3000}
        />

        <Input
          id="clip-modal-hashtags"
          label={t.create.hashtagsLabel}
          placeholder={t.create.hashtagsPlaceholder}
          hint={t.create.hashtagsHint}
          value={hashtagsInput}
          onChange={(e) => setHashtagsInput(e.target.value)}
        />

        <Textarea
          id="clip-modal-captions"
          label={t.create.captionsLabel}
          placeholder={t.create.captionsPlaceholder}
          hint={t.create.captionsHint}
          value={captions}
          onChange={(e) => setCaptions(e.target.value)}
          rightMeta={`${captions.length}/6000`}
          maxLength={6000}
          className="min-h-[88px]"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            id="clip-modal-visibility"
            label={t.create.visibilityLabel}
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as VibeVisibility)}
            options={[
              ...(profile?.isPrivate
                ? []
                : [{ value: 'space', label: t.create.visibilitySpace }]),
              { value: 'followers', label: t.create.visibilityFollowers },
              { value: 'draft', label: t.create.visibilityDraft },
            ]}
          />

          <Input
            id="clip-modal-duration"
            label={t.create.durationLabel}
            type="number"
            min={1}
            max={300}
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(e.target.value)}
          />
        </div>

        <Select
          id="clip-modal-backdrop"
          label={t.create.backdropLabel}
          value={backdropVariant}
          onChange={(e) =>
            setBackdropVariant(e.target.value as VibeItem['backdropVariant'])
          }
          options={[
            { value: 'violet-blue', label: t.create.backdropOptions['violet-blue'] },
            { value: 'mint-navy', label: t.create.backdropOptions['mint-navy'] },
            { value: 'lavender-mist', label: t.create.backdropOptions['lavender-mist'] },
            { value: 'none', label: t.create.backdropOptions.none },
          ]}
        />

        <Switch
          id="clip-modal-allow-comments"
          label={t.create.allowCommentsLabel}
          description={t.create.allowCommentsDesc}
          checked={allowComments}
          onChange={setAllowComments}
        />

        {uploadPercent !== null && (
          <div className="space-y-1.5 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--vs-ink)] font-mono-tabular">
              <span>{format(t.create.uploadProgressLabel, { percent: uploadPercent })}</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--vs-border)] overflow-hidden">
              <div
                className="h-full bg-[var(--vs-accent)] transition-[width] duration-150"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
