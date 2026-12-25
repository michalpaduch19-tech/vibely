import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Edit3,
  Heart,
  HeartHandshake,
  ImagePlus,
  MessageCircle,
  RotateCcw,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { extractHashtags } from '../services/repositories/firebaseRepository';
import { analyzeContentSafety } from '../services/safety/contentSafety';
import { formatRelativeTime } from '../utils/formatters';
import { isVideoMediaUrl, probeVideoFile } from '../utils/media';
import {
  VibeFormat,
  VibeItem,
  VibeMood,
  VibeVisibility,
} from '../types/vibe';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/FeedbackStates';
import {
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';

type BackdropOption = VibeItem['backdropVariant'];

const BACKDROP_PREVIEW: Record<BackdropOption, string> = {
  none: 'bg-[#EEF2FA] dark:bg-[#151D33]',
  'violet-blue':
    'bg-gradient-to-br from-[#6D4AFF]/30 via-[#8CC8FF]/20 to-[#101627]',
  'mint-navy':
    'bg-gradient-to-br from-[#6EE7B7]/30 via-[#8CC8FF]/15 to-[#0C1224]',
  'lavender-mist':
    'bg-gradient-to-br from-[#B8A9FF]/35 via-[#6D4AFF]/20 to-[#151D33]',
};

export function CreatePage() {
  const { navigate, navigateToPath } = useRouter();
  const { language, t, format: formatStr } = useLanguage();
  const { showToast } = useToast();
  const {
    firebaseUser,
    profile,
    userSettings,
    createVibe,
    updatePost,
    deleteVibe,
    fetchOwnerPostDrafts,
    composerPreset,
    clearComposerPreset,
  } = useWorkspace();

  const resolveDefaultVisibility = (targetFormat: VibeFormat): VibeVisibility => {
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
  const [captions, setCaptions] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [mood, setMood] = useState<VibeMood>('Chill');
  const [visibility, setVisibility] = useState<VibeVisibility>(() =>
    resolveDefaultVisibility('post')
  );
  const [backdropVariant, setBackdropVariant] =
    useState<BackdropOption>('violet-blue');
  const [durationSeconds, setDurationSeconds] = useState('15');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | undefined>(
    undefined
  );
  const [mediaFile, setMediaFile] = useState<File | undefined>(undefined);
  const [removeExistingMedia, setRemoveExistingMedia] = useState(false);
  const [posterFile, setPosterFile] = useState<File | undefined>(undefined);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | undefined>(
    undefined
  );
  const [autoCapturedPoster, setAutoCapturedPoster] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<{ content?: string; duration?: string }>(
    {}
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Post Drafts management state
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<VibeItem[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  const [busyDraftId, setBusyDraftId] = useState<string | null>(null);
  const [deletingDraft, setDeletingDraft] = useState<VibeItem | null>(null);
  const [isDeletingDraft, setIsDeletingDraft] = useState(false);

  const loadDrafts = useCallback(async () => {
    if (!firebaseUser?.uid) {
      setDrafts([]);
      setDraftsLoading(false);
      setDraftsError(null);
      return;
    }
    setDraftsLoading(true);
    setDraftsError(null);
    try {
      const list = await fetchOwnerPostDrafts();
      setDrafts(list);
    } catch (err) {
      setDraftsError(
        err instanceof Error ? err.message : t.errors.workspaceLoadFailed
      );
    } finally {
      setDraftsLoading(false);
    }
  }, [fetchOwnerPostDrafts, firebaseUser?.uid, t.errors.workspaceLoadFailed]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  useEffect(() => {
    if (!composerPreset) return;
    setFormat('post');
    setEditingDraftId(null);
    if (composerPreset.title !== undefined) setTitle(composerPreset.title);
    if (composerPreset.content !== undefined) setContent(composerPreset.content);
    if (composerPreset.mood) setMood(composerPreset.mood);
    if (composerPreset.hashtags) {
      setHashtagsInput(composerPreset.hashtags.map((tag) => `#${tag}`).join(' '));
    }
  }, [composerPreset]);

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

  useEffect(() => {
    return () => {
      if (posterPreviewUrl && posterPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  const processSelectedFile = async (file: File) => {
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setMediaPreviewUrl(objectUrl);
    setMediaFile(file);
    setRemoveExistingMedia(false);

    if (format === 'clip' && isVideoMediaUrl(file.name, file.type)) {
      const probe = await probeVideoFile(file);
      if (probe.durationSeconds) {
        setDurationSeconds(String(probe.durationSeconds));
      }
      if (probe.posterFile && probe.posterDataUrl && !posterFile) {
        setPosterFile(probe.posterFile);
        setPosterPreviewUrl(probe.posterDataUrl);
        setAutoCapturedPoster(true);
      }
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const handleMediaDrop = async (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const handlePosterFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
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
    if (editingDraftId && mediaPreviewUrl && !mediaPreviewUrl.startsWith('blob:')) {
      setRemoveExistingMedia(true);
    }
    setMediaPreviewUrl(undefined);
    setMediaFile(undefined);
  };

  const handleClearPoster = () => {
    if (posterPreviewUrl && posterPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterFile(undefined);
    setPosterPreviewUrl(undefined);
    setAutoCapturedPoster(false);
  };

  const handleReset = () => {
    setEditingDraftId(null);
    setTitle('');
    setContent('');
    setHashtagsInput('');
    setCaptions('');
    setAllowComments(true);
    setMood('Chill');
    setVisibility(resolveDefaultVisibility(format));
    setBackdropVariant('violet-blue');
    setDurationSeconds('15');
    setRemoveExistingMedia(false);
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaPreviewUrl(undefined);
    setMediaFile(undefined);
    handleClearPoster();
    setUploadProgress(null);
    setErrors({});
    clearComposerPreset();
  };

  const handleStartEditDraft = (draft: VibeItem) => {
    setFormat('post');
    setEditingDraftId(draft.id);
    setTitle(draft.title);
    setContent(draft.content);
    setHashtagsInput(draft.hashtags.map((tag) => `#${tag}`).join(' '));
    setMood(draft.mood);
    setVisibility('draft');
    setBackdropVariant(draft.backdropVariant);
    if (mediaPreviewUrl && mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaPreviewUrl(draft.mediaPreviewUrl);
    setMediaFile(undefined);
    setRemoveExistingMedia(false);
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveFormWithVisibility = async (targetVisibility: VibeVisibility) => {
    const nextErrors: { content?: string; duration?: string } = {};

    if (content.trim().length < 3) {
      nextErrors.content = t.create.validationContent;
    }

    const parsedDuration = Number(durationSeconds);
    if (
      format === 'clip' &&
      (Number.isNaN(parsedDuration) || parsedDuration < 1 || parsedDuration > 300)
    ) {
      nextErrors.duration = t.create.validationDuration;
    }

    const hasMedia = Boolean(
      mediaFile || (mediaPreviewUrl && !removeExistingMedia)
    );
    if (targetVisibility !== 'draft' && !hasMedia) {
      nextErrors.content = 'Aby opublikować post lub rolkę, dodaj zdjęcie albo film.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});
    if (format === 'clip' && (mediaFile || posterFile)) {
      setUploadProgress(0);
    }
    try {
      const hashtags = extractHashtags(content, hashtagsInput);

      if (editingDraftId && format === 'post') {
        await updatePost(editingDraftId, {
          title,
          content,
          mood,
          visibility: targetVisibility,
          backdropVariant,
          hashtags,
          mediaFile,
          removeMedia: removeExistingMedia,
        });
        showToast({
          variant: 'success',
          title:
            targetVisibility === 'draft'
              ? t.create.draftUpdatedToast
              : t.create.draftPublishedToast,
        });
        handleReset();
        await loadDrafts();
        if (targetVisibility !== 'draft') {
          navigate('home');
        }
        return;
      }

      await createVibe({
        format,
        title,
        content,
        mood,
        visibility: targetVisibility,
        backdropVariant,
        hashtags,
        captions: format === 'clip' ? captions.trim() || undefined : undefined,
        allowComments: format === 'clip' ? allowComments : undefined,
        mediaPreviewUrl,
        mediaFile,
        posterFile: format === 'clip' ? posterFile : undefined,
        durationSeconds: format === 'clip' ? parsedDuration : undefined,
        onUploadProgress:
          format === 'clip' ? (pct) => setUploadProgress(pct) : undefined,
      });

      handleReset();
      if (format === 'post' && targetVisibility === 'draft') {
        showToast({ variant: 'success', title: t.create.draftSavedToast });
        await loadDrafts();
        return;
      }

      navigate(format === 'clip' ? 'clips' : 'home');
    } catch (err) {
      setErrors({
        content: err instanceof Error ? err.message : t.composer.saveError,
      });
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const publishVisibility: VibeVisibility =
      editingDraftId && visibility === 'draft'
        ? profile?.isPrivate
          ? 'followers'
          : 'space'
        : visibility;
    await saveFormWithVisibility(publishVisibility);
  };

  const handlePublishDraftDirect = async (draft: VibeItem) => {
    if (!draft.mediaPreviewUrl && !draft.videoUrl && !draft.posterUrl) {
      showToast({
        variant: 'warning',
        title: 'Dodaj zdjęcie lub film przed publikacją szkicu.',
      });
      return;
    }
    setBusyDraftId(draft.id);
    try {
      const targetVisibility: VibeVisibility = profile?.isPrivate ? 'followers' : 'space';
      await updatePost(draft.id, {
        title: draft.title,
        content: draft.content,
        mood: draft.mood,
        visibility: targetVisibility,
        backdropVariant: draft.backdropVariant,
        hashtags: draft.hashtags,
      });
      setDrafts((prev) => prev.filter((item) => item.id !== draft.id));
      if (editingDraftId === draft.id) {
        handleReset();
      }
      showToast({ variant: 'success', title: t.create.draftPublishedToast });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.composer.saveError,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deletingDraft) return;
    setIsDeletingDraft(true);
    try {
      await deleteVibe(deletingDraft.id);
      setDrafts((prev) => prev.filter((item) => item.id !== deletingDraft.id));
      if (editingDraftId === deletingDraft.id) {
        handleReset();
      }
      setDeletingDraft(null);
    } finally {
      setIsDeletingDraft(false);
    }
  };

  const previewTags = extractHashtags(content, hashtagsInput);
  const previewVisibilityBadge =
    visibility === 'draft'
      ? t.create.draftBadge
      : visibility === 'followers'
      ? t.create.followersBadge
      : t.create.spaceBadge;

  const safetyCheck = useMemo(
    () => analyzeContentSafety({ title, text: content }),
    [content, title]
  );
  const isBannedAccount = profile?.safetyStatus === 'banned';
  const isRestrictedAccount = profile?.safetyStatus === 'restricted';
  const hasMediaAttachment = Boolean(
    mediaFile || (mediaPreviewUrl && !removeExistingMedia)
  );
  const isPublishBlocked =
    isBannedAccount ||
    (isRestrictedAccount && (visibility !== 'draft' || Boolean(editingDraftId))) ||
    (visibility !== 'draft' && !hasMediaAttachment);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div
        role="tablist"
        aria-label={t.create.formatAria}
        className="md:hidden grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected="true"
          onClick={() => navigate('create')}
          className="min-h-[40px] px-2 rounded-xl text-xs font-semibold bg-[var(--vs-surface)] text-[var(--vs-ink)] shadow-sm truncate cursor-pointer"
        >
          {t.nav.routes.create.label}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
          onClick={() => navigate('addReel')}
          className="min-h-[40px] px-2 rounded-xl text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] truncate cursor-pointer"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.create.studioTitle}
              </h2>
              <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                {t.create.studioSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<BarChart3 className="w-4 h-4" />}
                onClick={() => navigateToPath('/creator')}
              >
                {t.creator.navLabel}
              </Button>
              <SegmentedControl<VibeFormat>
                ariaLabel={t.create.formatAria}
                value={format}
                onChange={(nextFormat) => {
                  if (nextFormat === 'clip') {
                    setEditingDraftId(null);
                  }
                  setFormat(nextFormat);
                }}
                options={[
                  { value: 'post', label: t.create.formatPost },
                  { value: 'clip', label: t.create.formatClip },
                ]}
              />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {editingDraftId && format === 'post' && (
              <div className="p-3.5 rounded-xl bg-[#6D4AFF]/10 dark:bg-[#6D4AFF]/18 border border-[#6D4AFF]/30 flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <Edit3 className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />
                  {t.create.editingDraftBanner}
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-[11px] font-semibold text-[#5B37EB] dark:text-[#B8A9FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.create.cancelEditDraftBtn}
                </button>
              </div>
            )}
          {format === 'clip' && (
            <div className="p-3.5 rounded-2xl bg-[#6D4AFF]/10 dark:bg-[#6D4AFF]/18 border border-[#6D4AFF]/30 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />
                  <span>{t.studio.headerTitle}</span>
                </p>
                <p className="text-[11px] text-[#465473] dark:text-[#9FB0CF]">
                  {t.studio.launchFromCreateDesc}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => navigateToPath('/clips/studio')}
              >
                {t.studio.openStudioBtn}
              </Button>
            </div>
          )}

          {(isBannedAccount || isRestrictedAccount) && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isBannedAccount
                  ? t.safety.composerBannedBanner
                  : t.safety.composerRestrictedBanner}
              </span>
            </div>
          )}

          <Input
            id="create-title"
            label={t.create.titleLabel}
            placeholder={
              format === 'clip'
                ? t.create.titlePlaceholderClip
                : t.create.titlePlaceholderPost
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />

          <Textarea
            id="create-content"
            label={
              format === 'clip' ? t.create.contentLabelClip : t.create.contentLabelPost
            }
            placeholder={t.create.contentPlaceholder}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (errors.content) setErrors((prev) => ({ ...prev, content: undefined }));
            }}
            error={errors.content}
            rightMeta={`${content.length}/3000`}
            maxLength={3000}
          />

          {safetyCheck.crisisDetected ? (
            <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-2.5 text-xs text-[#465473] dark:text-[#C5D1EA]">
              <HeartHandshake className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.composerCrisisTitle}
                </p>
                <p>{t.safety.composerCrisisDesc}</p>
              </div>
            </div>
          ) : safetyCheck.riskLevel !== 'safe' ? (
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-2.5 text-xs text-[#465473] dark:text-[#C5D1EA]">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.composerCautionTitle}
                </p>
                <p>{t.safety.composerCautionDesc}</p>
              </div>
            </div>
          ) : null}

          <Input
            id="create-hashtags"
            label={t.create.hashtagsLabel}
            placeholder={t.create.hashtagsPlaceholder}
            hint={t.create.hashtagsHint}
            value={hashtagsInput}
            onChange={(e) => setHashtagsInput(e.target.value)}
          />

          {format === 'clip' && (
            <Textarea
              id="create-captions"
              label={t.create.captionsLabel}
              placeholder={t.create.captionsPlaceholder}
              hint={t.create.captionsHint}
              value={captions}
              onChange={(e) => setCaptions(e.target.value)}
              rightMeta={`${captions.length}/6000`}
              maxLength={6000}
              className="min-h-[92px]"
            />
          )}

          <Select
            id="create-visibility"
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

          {profile?.isPrivate && (
            <p className="text-[11px] text-[#687696] dark:text-[#8E9EBE]">
              {t.create.privateAccountVisibilityHint}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              id="create-backdrop"
              label={t.create.backdropLabel}
              value={backdropVariant}
              onChange={(e) => setBackdropVariant(e.target.value as BackdropOption)}
              options={[
                { value: 'violet-blue', label: t.create.backdropOptions['violet-blue'] },
                { value: 'mint-navy', label: t.create.backdropOptions['mint-navy'] },
                { value: 'lavender-mist', label: t.create.backdropOptions['lavender-mist'] },
                { value: 'none', label: t.create.backdropOptions.none },
              ]}
            />

            {format === 'clip' && (
              <Input
                id="create-duration"
                label={t.create.durationLabel}
                type="number"
                min={1}
                max={300}
                value={durationSeconds}
                onChange={(e) => {
                  setDurationSeconds(e.target.value);
                  if (errors.duration) {
                    setErrors((prev) => ({ ...prev, duration: undefined }));
                  }
                }}
                error={errors.duration}
              />
            )}
          </div>

          {format === 'clip' && (
            <Switch
              id="create-allow-comments"
              label={t.create.allowCommentsLabel}
              description={t.create.allowCommentsDesc}
              checked={allowComments}
              onChange={setAllowComments}
            />
          )}

          {/* Drag & Drop / Local Media Picker */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-sm font-medium text-[var(--vs-ink)]">
                {format === 'clip' ? t.create.mediaLabelClip : t.create.mediaLabel}
              </span>
              {mediaPreviewUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<X className="w-3.5 h-3.5" />}
                  onClick={handleClearMedia}
                >
                  {t.create.removeImage}
                </Button>
              )}
            </div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => void handleMediaDrop(e)}
              className={`flex flex-col items-center justify-center gap-2 min-h-[104px] px-4 py-5 rounded-2xl border border-dashed text-center transition-colors cursor-pointer ${
                isDraggingFile
                  ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
                  : 'border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-accent)]'
              }`}
            >
              <div className="w-9 h-9 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center justify-center text-[var(--vs-accent-ink)]">
                <ImagePlus className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-[var(--vs-ink)]">
                {mediaFile ? mediaFile.name : t.create.chooseFile}
              </span>
              <input
                type="file"
                accept={
                  format === 'clip'
                    ? 'image/*,video/mp4,video/webm,video/quicktime'
                    : 'image/*'
                }
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>
          </div>

          {/* Poster Picker for VibeClips */}
          {format === 'clip' && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                {t.create.posterLabel}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB] hover:bg-[#E2E9F6] dark:hover:bg-[#1C2744] transition-colors cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#5B37EB] dark:text-[#B8A9FF]" />
                  <span>{posterFile ? posterFile.name : t.create.posterChooseBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePosterFileChange}
                    className="sr-only"
                  />
                </label>
                {posterPreviewUrl && (
                  <Button
                    variant="ghost"
                    size="sm"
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
          )}

          {uploadProgress !== null && (
            <div className="space-y-1.5 p-3 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)]">
              <div className="flex items-center justify-between text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB] font-mono-tabular">
                <span>
                  {formatStr(t.create.uploadProgressLabel, { percent: uploadProgress })}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/40 dark:bg-[#0B101E] overflow-hidden">
                <div
                  className="h-full bg-[#6D4AFF] transition-[width] duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)]">
            <Button
              variant="ghost"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={handleReset}
            >
              {t.create.resetForm}
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {format === 'post' && (
                <Button
                  type="button"
                  variant="secondary"
                  isLoading={isSubmitting}
                  disabled={isBannedAccount}
                  leftIcon={<Bookmark className="w-4 h-4" />}
                  onClick={() => void saveFormWithVisibility('draft')}
                >
                  {t.create.saveDraftBtn}
                </Button>
              )}
              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={isPublishBlocked}
                leftIcon={<Send className="w-4 h-4" />}
              >
                {format === 'clip'
                  ? t.create.submitClip
                  : editingDraftId && visibility === 'draft'
                    ? t.create.publishDraftBtn
                    : t.create.submitPost}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Live Instagram-style Preview Column */}
      <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
        <p className="text-xs font-medium text-[var(--vs-ink-muted)]">
          {t.create.livePreviewLabel}
        </p>
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar
                name={profile?.displayName ?? t.profile.defaultCreatorName}
                src={profile?.avatarUrl}
                preset={profile?.avatarPreset}
                size="sm"
                ring="subtle"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                  {profile?.displayName ?? t.profile.defaultCreatorName}
                </p>
                <p className="text-[11px] text-[var(--vs-ink-muted)] tabular-nums truncate">
                  @{profile?.handle ?? 'creator'} · {previewVisibilityBadge}
                </p>
              </div>
            </div>
            {format === 'clip' && (
              <span className="text-[11px] font-medium text-[var(--vs-accent-ink)] shrink-0 tabular-nums">
                {durationSeconds || '15'}s
              </span>
            )}
          </div>

          {mediaPreviewUrl ? (
            <div className="border-y border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]">
              {isVideoMediaUrl(mediaPreviewUrl, mediaFile?.type) ? (
                <video
                  src={mediaPreviewUrl}
                  poster={posterPreviewUrl}
                  controls
                  playsInline
                  muted
                  className="w-full max-h-72 object-cover bg-[#0A0F1F]"
                />
              ) : (
                <img
                  src={mediaPreviewUrl}
                  alt={t.create.livePreviewAlt}
                  className="w-full max-h-72 object-cover"
                />
              )}
            </div>
          ) : posterPreviewUrl ? (
            <div className="border-y border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]">
              <img
                src={posterPreviewUrl}
                alt={t.create.livePreviewAlt}
                className="w-full max-h-72 object-cover"
              />
            </div>
          ) : (
            backdropVariant !== 'none' && (
              <div
                className={`h-28 border-y border-[var(--vs-border)] flex items-end p-3.5 ${BACKDROP_PREVIEW[backdropVariant]}`}
              >
                <span className="text-[11px] text-white/90 font-medium">
                  {t.create.backdropOptions[backdropVariant]}
                </span>
              </div>
            )
          )}

          <div className="px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between text-[var(--vs-ink-muted)]">
              <div className="flex items-center gap-3.5">
                <Heart className="w-[18px] h-[18px]" />
                <MessageCircle className="w-[18px] h-[18px]" />
                <Share2 className="w-[18px] h-[18px]" />
              </div>
              <Bookmark className="w-[18px] h-[18px]" />
            </div>

            {title.trim() && (
              <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
                {title}
              </h3>
            )}
            <p className="text-sm text-[var(--vs-ink-secondary)] leading-relaxed whitespace-pre-wrap">
              {content.trim() || t.create.livePreviewEmptyContent}
            </p>
            {previewTags.length > 0 && (
              <p className="text-xs text-[var(--vs-accent-ink)] font-medium">
                {previewTags.map((tag) => `#${tag}`).join(' ')}
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>

      {/* Owner Post Drafts Section */}
      {firebaseUser && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)]">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#5B37EB] dark:text-[#B8A9FF]" />
                <span>{t.create.draftsSectionTitle}</span>
                {drafts.length > 0 && (
                  <span className="text-xs font-mono-tabular text-[#687696] dark:text-[#8E9EBE]">
                    ({drafts.length})
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-0.5">
                {t.create.draftsSectionDesc}
              </p>
            </div>
          </div>

          {draftsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] space-y-3"
                >
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-8 w-36" />
                </div>
              ))}
            </div>
          ) : draftsError ? (
            <ErrorState message={draftsError} onRetry={() => void loadDrafts()} />
          ) : drafts.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="w-6 h-6" />}
              title={t.create.draftsEmptyTitle}
              description={t.create.draftsEmptyDesc}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {drafts.map((draft) => {
                const isEditingThis = editingDraftId === draft.id;
                const isBusy = busyDraftId === draft.id;
                return (
                  <div
                    key={draft.id}
                    className={`p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 ${
                      isEditingThis
                        ? 'border-[#6D4AFF] bg-[#6D4AFF]/5 dark:bg-[#6D4AFF]/10'
                        : 'border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] bg-[#F6F8FC] dark:bg-[#0B101E]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                          {draft.title || draft.content.slice(0, 48)}
                        </p>
                        <p className="text-xs text-[#465473] dark:text-[#9FB0CF] line-clamp-2">
                          {draft.content}
                        </p>
                        <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                          {formatRelativeTime(draft.updatedAt || draft.createdAt, language)}
                        </p>
                      </div>
                      {draft.mediaPreviewUrl && (
                        <img
                          src={draft.mediaPreviewUrl}
                          alt={draft.title || t.create.livePreviewAlt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)]"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#DCE3F0]/80 dark:border-[rgba(184,169,255,0.1)]">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                        onClick={() => handleStartEditDraft(draft)}
                      >
                        {t.create.editDraftBtn}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        isLoading={isBusy}
                        disabled={isBannedAccount || isRestrictedAccount}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                        onClick={() => void handlePublishDraftDirect(draft)}
                      >
                        {t.create.publishDraftBtn}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        onClick={() => setDeletingDraft(draft)}
                        className="text-rose-600 dark:text-rose-400"
                      >
                        {t.create.deleteDraftBtn}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Delete Draft Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingDraft)}
        onClose={() => setDeletingDraft(null)}
        title={t.create.deleteDraftConfirmTitle}
        description={t.create.deleteDraftConfirmDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingDraft(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeletingDraft}
              onClick={() => void handleConfirmDeleteDraft()}
            >
              {t.create.deleteDraftBtn}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
          {deletingDraft?.title || deletingDraft?.content.slice(0, 80)}
        </p>
      </Modal>
    </div>
  );
}
