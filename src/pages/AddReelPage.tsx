import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Film,
  Hash,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import {
  Input,
  Select,
  Switch,
  Textarea,
} from '../components/ui/FormControls';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { extractHashtags } from '../services/repositories/firebaseRepository';
import {
  VibeMood,
  VibeVisibility,
} from '../types/vibe';
import { isVideoMediaUrl, probeVideoFile } from '../utils/media';

export function AddReelPage() {
  const { t, format } = useLanguage();
  const { navigate, navigateToPath } = useRouter();
  const { profile, userSettings, createVibe } = useWorkspace();

  const defaultVisibility: VibeVisibility =
    userSettings?.defaultPostVisibility === 'draft'
      ? 'draft'
      : profile?.isPrivate
      ? 'followers'
      : userSettings?.defaultPostVisibility ?? 'space';

  const [description, setDescription] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const mood: VibeMood = profile?.preferredMood ?? 'Chill';
  const [visibility, setVisibility] = useState<VibeVisibility>(defaultVisibility);
  const [allowComments, setAllowComments] = useState(true);

  const [videoFile, setVideoFile] = useState<File | undefined>(undefined);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | undefined>(undefined);
  const [posterFile, setPosterFile] = useState<File | undefined>(undefined);
  const [durationSeconds, setDurationSeconds] = useState<number>(15);
  const [videoMeta, setVideoMeta] = useState<{
    width?: number;
    height?: number;
    sizeMb: string;
  } | null>(null);
  const [landscapeNotice, setLandscapeNotice] = useState(false);

  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBanned = profile?.safetyStatus === 'banned';
  const isRestricted = profile?.safetyStatus === 'restricted';
  const isPublishBlocked = isBanned || (isRestricted && visibility !== 'draft');

  useEffect(() => {
    setVisibility(
      userSettings?.defaultPostVisibility === 'draft'
        ? 'draft'
        : profile?.isPrivate
        ? 'followers'
        : userSettings?.defaultPostVisibility ?? 'space'
    );
  }, [profile?.isPrivate, userSettings?.defaultPostVisibility]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  const parsedHashtags = useMemo(
    () => extractHashtags(description, hashtagsInput),
    [description, hashtagsInput]
  );

  const handleVideoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLandscapeNotice(false);

    if (!isVideoMediaUrl(file.name, file.type)) {
      setError(t.addReel.validationVideoFormat);
      e.target.value = '';
      return;
    }

    if (file.size > 150 * 1024 * 1024) {
      setError(t.clips.fileTooLargeError);
      e.target.value = '';
      return;
    }

    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    const probe = await probeVideoFile(file);

    if (probe.rawDurationSeconds && probe.rawDurationSeconds > 300) {
      URL.revokeObjectURL(objectUrl);
      setError(
        format(t.clips.videoTooLongError, { seconds: probe.rawDurationSeconds })
      );
      e.target.value = '';
      return;
    }

    if (probe.width && probe.height && probe.width > probe.height) {
      setLandscapeNotice(true);
    }

    setDurationSeconds(probe.durationSeconds ?? 15);
    setPosterFile(probe.posterFile ?? undefined);
    setVideoMeta({
      width: probe.width ?? undefined,
      height: probe.height ?? undefined,
      sizeMb: (file.size / (1024 * 1024)).toFixed(1),
    });
    setVideoFile(file);
    setVideoPreviewUrl(objectUrl);
  };

  const handleClearVideo = () => {
    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoFile(undefined);
    setVideoPreviewUrl(undefined);
    setPosterFile(undefined);
    setVideoMeta(null);
    setLandscapeNotice(false);
    setDurationSeconds(15);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishBlocked || submitting) return;

    if (!videoFile) {
      setError(t.addReel.validationVideoRequired);
      return;
    }
    if (description.trim().length < 3) {
      setError(t.create.validationContent);
      return;
    }

    setSubmitting(true);
    setError(null);
    setUploadPercent(0);

    try {
      const created = await createVibe({
        format: 'clip',
        title: '',
        content: description.trim(),
        mood,
        visibility,
        backdropVariant: 'violet-blue',
        hashtags: parsedHashtags,
        allowComments,
        mediaPreviewUrl: videoPreviewUrl,
        mediaFile: videoFile,
        posterFile,
        durationSeconds,
        onUploadProgress: (pct) => setUploadPercent(pct),
      });

      setUploadPercent(100);
      handleClearVideo();
      setDescription('');
      setHashtagsInput('');
      navigateToPath(`/clips?id=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.composer.saveError);
      setUploadPercent(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div
        role="tablist"
        aria-label={t.create.formatAria}
        className="md:hidden grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected="false"
          onClick={() => navigate('create')}
          className="min-h-[40px] px-2 rounded-xl text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] truncate cursor-pointer"
        >
          {t.nav.routes.create.label}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="true"
          onClick={() => navigate('addReel')}
          className="min-h-[40px] px-2 rounded-xl text-xs font-semibold bg-[var(--vs-surface)] text-[var(--vs-ink)] shadow-sm truncate cursor-pointer"
        >
          {t.nav.routes.addReel.label}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
          onClick={() => navigateToPath('/clips/studio')}
          className="min-h-[40px] px-2 rounded-xl text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] truncate cursor-pointer"
        >
          Studio
        </button>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--vs-ink)] tracking-tight">
            {t.addReel.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--vs-ink-muted)] mt-0.5">
            {t.addReel.pageSubtitle}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          onClick={() => navigateToPath('/clips/studio')}
          disabled={submitting}
          className="shrink-0"
        >
          <span className="hidden sm:inline">{t.addReel.openStudioBtn}</span>
          <span className="sm:hidden">Studio</span>
        </Button>
      </div>

      {(isBanned || isRestricted) && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {isBanned
              ? t.safety.composerBannedBanner
              : t.safety.composerRestrictedBanner}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Left: 9:16 Video Picker & Live Preview */}
        <div className="md:col-span-5 space-y-3">
          <Card padding="sm" className="overflow-hidden">
            {videoPreviewUrl ? (
              <div className="space-y-3">
                <div className="relative aspect-[9/16] w-full max-h-[460px] mx-auto rounded-2xl overflow-hidden bg-[#060913] border border-[var(--vs-border)]">
                  <video
                    src={videoPreviewUrl}
                    controls
                    playsInline
                    loop
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={handleClearVideo}
                    disabled={submitting}
                    aria-label={t.addReel.removeVideoBtn}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white inline-flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {videoMeta && (
                  <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[var(--vs-ink-muted)] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 truncate text-[var(--vs-ink-secondary)] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      <span className="truncate">{videoFile?.name}</span>
                    </span>
                    <span className="shrink-0">
                      {durationSeconds}s · {videoMeta.sizeMb} MB
                    </span>
                  </div>
                )}

                {landscapeNotice && (
                  <p className="text-[11px] text-[var(--vs-accent-ink)] px-1">
                    {t.clips.horizontalCropHint}
                  </p>
                )}

                <label className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] text-xs font-medium text-[var(--vs-ink)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                  <Video className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  <span>{t.addReel.changeVideoBtn}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={(e) => void handleVideoPick(e)}
                    disabled={submitting}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-3 aspect-[9/16] max-h-[430px] w-full rounded-2xl border-2 border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] hover:border-[var(--vs-accent)] transition-colors cursor-pointer p-6 text-center">
                <span className="w-14 h-14 rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent)] flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </span>
                <div className="space-y-1 max-w-[220px]">
                  <p className="text-sm font-semibold text-[var(--vs-ink)]">
                    {t.addReel.pickVideoTitle}
                  </p>
                  <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
                    {t.addReel.pickVideoHint}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--vs-accent)] text-[var(--vs-accent-fg)] text-xs font-semibold shadow-sm">
                  <Film className="w-3.5 h-3.5" />
                  {t.addReel.pickVideoCta}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  onChange={(e) => void handleVideoPick(e)}
                  disabled={submitting}
                  className="sr-only"
                />
              </label>
            )}
          </Card>
        </div>

        {/* Right: Description, Hashtags, Options & Upload Progress */}
        <div className="md:col-span-7 space-y-4">
          <Card padding="lg" className="space-y-4">
            <Textarea
              id="add-reel-description"
              label={t.addReel.descriptionLabel}
              placeholder={t.addReel.descriptionPlaceholder}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={3000}
              rows={4}
              disabled={submitting}
              hint={`${description.length}/3000`}
            />

            <div className="space-y-2">
              <Input
                id="add-reel-hashtags"
                label={t.addReel.hashtagsLabel}
                placeholder={t.addReel.hashtagsPlaceholder}
                value={hashtagsInput}
                onChange={(e) => setHashtagsInput(e.target.value)}
                disabled={submitting}
                hint={t.addReel.hashtagsHint}
              />

              {parsedHashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {parsedHashtags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] text-xs font-semibold"
                    >
                      <Hash className="w-3 h-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1">
              <Select
                id="add-reel-visibility"
                label={t.create.visibilityLabel}
                value={visibility}
                disabled={submitting}
                onChange={(e) => setVisibility(e.target.value as VibeVisibility)}
                options={[
                  ...(profile?.isPrivate
                    ? []
                    : [{ value: 'space', label: t.clips.visibilityNotePublic }]),
                  { value: 'followers', label: t.clips.visibilityNoteFollowers },
                  { value: 'draft', label: t.clips.visibilityNoteDraft },
                ]}
              />
            </div>

            <div className="pt-1">
              <Switch
                id="add-reel-comments"
                checked={allowComments}
                onChange={setAllowComments}
                label={t.addReel.allowCommentsLabel}
              />
            </div>

            {/* Live Firebase Storage Upload Progress */}
            {submitting && uploadPercent !== null && (
              <div
                role="status"
                aria-live="polite"
                className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--vs-ink)]">
                  <span>{t.addReel.uploadingProgressLabel}</span>
                  <span className="font-mono-tabular text-[var(--vs-accent-ink)]">
                    {uploadPercent}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[var(--vs-border)] overflow-hidden">
                  <div
                    style={{ width: `${Math.max(4, uploadPercent)}%` }}
                    className="h-full rounded-full bg-[var(--vs-accent)] transition-all duration-200"
                  />
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {error}
              </p>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={submitting}
                disabled={isPublishBlocked || !videoFile}
                leftIcon={<Send className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                {submitting && uploadPercent !== null
                  ? format(t.clips.uploadingStatus, { percent: uploadPercent })
                  : t.addReel.publishBtn}
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
