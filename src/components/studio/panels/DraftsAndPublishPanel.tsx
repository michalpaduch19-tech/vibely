import React, { useEffect, useState } from 'react';
import {
  AtSign,
  Check,
  CheckCircle2,
  Copy,
  FolderOpen,
  MapPin,
  Rocket,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  requestStudioAiAssist,
  StudioAiAssistResult,
} from '../../../services/studio/studioAiService';
import {
  ClipDraft,
  StudioMusicAttribution,
  StudioPollConfig,
  VibeMood,
  VibeVisibility,
} from '../../../types/vibe';
import { formatRelativeTime } from '../../../utils/formatters';
import { StudioDraftSegment } from '../../../utils/studio';
import { StudioExportQuality } from '../../../utils/studioPreferences';
import { Button } from '../../ui/Button';
import { EmptyState, Skeleton } from '../../ui/FeedbackStates';
import { Input, Select, Switch, Textarea } from '../../ui/FormControls';

interface DraftsAndPublishPanelProps {
  mode: 'drafts' | 'publish';
  activeDraftId: string | null;
  savingDraft: boolean;
  onSaveDraft: () => Promise<void>;
  onLoadDraft: (draft: ClipDraft) => void;
  onDuplicateDraft?: (draft: ClipDraft) => void;
  onClearedDraftId: (deletedId: string) => void;
  // Publish form fields
  title: string;
  onChangeTitle: (val: string) => void;
  description: string;
  onChangeDescription: (val: string) => void;
  hashtagsInput: string;
  onChangeHashtagsInput: (val: string) => void;
  locationText?: string;
  onChangeLocationText?: (val: string) => void;
  mentionsText?: string;
  onChangeMentionsText?: (val: string) => void;
  exportQuality?: StudioExportQuality;
  onChangeExportQuality?: (q: StudioExportQuality) => void;
  captionsText?: string;
  mood?: VibeMood;
  visibility: VibeVisibility;
  onChangeVisibility: (val: VibeVisibility) => void;
  allowComments: boolean;
  onChangeAllowComments: (val: boolean) => void;
  // Summary & publish execution
  segments: StudioDraftSegment[];
  totalDuration: number;
  posterUrl?: string;
  musicAttribution?: StudioMusicAttribution;
  pollConfig: StudioPollConfig;
  publishing: boolean;
  uploadProgressLabel: string | null;
  publishError: string | null;
  onPublish: () => Promise<void>;
}

export function DraftsAndPublishPanel({
  mode,
  activeDraftId,
  savingDraft,
  onSaveDraft,
  onLoadDraft,
  onDuplicateDraft,
  onClearedDraftId,
  title,
  onChangeTitle,
  description,
  onChangeDescription,
  hashtagsInput,
  onChangeHashtagsInput,
  locationText = '',
  onChangeLocationText,
  mentionsText = '',
  onChangeMentionsText,
  exportQuality = '1080p',
  onChangeExportQuality,
  captionsText,
  mood,
  visibility,
  onChangeVisibility,
  allowComments,
  onChangeAllowComments,
  segments,
  totalDuration,
  posterUrl,
  musicAttribution,
  pollConfig,
  publishing,
  uploadProgressLabel,
  publishError,
  onPublish,
}: DraftsAndPublishPanelProps) {
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { profile, fetchClipDrafts, removeClipDraft } = useWorkspace();

  const [drafts, setDrafts] = useState<ClipDraft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<StudioAiAssistResult | null>(null);
  const [appliedTitle, setAppliedTitle] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'drafts') return;
    let active = true;
    setDraftsLoading(true);
    void fetchClipDrafts()
      .then((list) => {
        if (active) setDrafts(list);
      })
      .finally(() => {
        if (active) setDraftsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, fetchClipDrafts, activeDraftId]);

  const handleDeleteDraft = async (draftId: string) => {
    setDeletingDraftId(draftId);
    try {
      await removeClipDraft(draftId);
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      onClearedDraftId(draftId);
    } finally {
      setDeletingDraftId(null);
    }
  };

  if (mode === 'drafts') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
              {t.studio.draftsTitle}
            </h3>
            <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
              {t.studio.draftsDesc}
            </p>
          </div>
          <Button
            size="sm"
            isLoading={savingDraft}
            leftIcon={<Save className="w-3.5 h-3.5" />}
            onClick={() =>
              void onSaveDraft().then(() => fetchClipDrafts().then(setDrafts))
            }
          >
            {savingDraft ? t.studio.savingDraftBtn : t.studio.saveDraftBtn}
          </Button>
        </div>

        {draftsLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : drafts.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="w-5 h-5" />}
            title={t.studio.draftsTitle}
            description={t.studio.draftsEmpty}
          />
        ) : (
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {drafts.map((draft) => {
              const isCurrent = draft.id === activeDraftId;
              return (
                <div
                  key={draft.id}
                  className={`p-3 rounded-2xl border transition-colors space-y-2 ${
                    isCurrent
                      ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)]/50'
                      : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                        {draft.title || draft.description || t.clips.untitledClip}
                      </p>
                      <p className="text-[11px] text-[var(--vs-ink-muted)] mt-0.5 font-mono-tabular">
                        {format(t.studio.draftSegmentsCount, {
                          count: draft.segments.length,
                        })}{' '}
                        · {draft.aspectRatio} · {formatRelativeTime(draft.updatedAt, language)}
                      </p>
                    </div>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-md bg-[var(--vs-accent)] text-white text-[10px] font-semibold">
                        {t.studio.draftBadge}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onLoadDraft(draft)}
                    >
                      {t.studio.resumeDraftBtn}
                    </Button>
                    {onDuplicateDraft && (
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() => onDuplicateDraft(draft)}
                      >
                        {isPl ? 'Duplikuj' : 'Duplicate'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      isLoading={deletingDraftId === draft.id}
                      leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      onClick={() => void handleDeleteDraft(draft.id)}
                    >
                      {t.studio.deleteDraftBtn}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Publish Tab
  const handleGenerateAiCopy = async () => {
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await requestStudioAiAssist({
        title,
        description,
        captions: captionsText,
        mood,
        musicTitle: musicAttribution?.title,
        language,
      });
      setAiResult(res);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się wygenerować propozycji AI.'
          : 'Failed to generate AI suggestions.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleAppendHashtags = (tags: string[]) => {
    const existing = hashtagsInput
      .split(/[\s,]+/)
      .map((item) => item.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);
    const merged = [...existing];
    for (const raw of tags) {
      const clean = raw.trim().replace(/^#/, '');
      if (clean && !merged.includes(clean.toLowerCase())) {
        merged.push(clean);
      }
    }
    onChangeHashtagsInput(merged.map((tag) => `#${tag}`).join(' '));
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
          {t.studio.publishTitle}
        </h3>
        <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
          {t.studio.publishDesc}
        </p>
      </div>

      {/* Real Gemini AI Suggestions Card */}
      <div className="p-3.5 rounded-2xl border border-[#6D4AFF]/30 bg-gradient-to-br from-[#6D4AFF]/12 via-[#090d1a] to-[#2EE6C5]/8 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <Sparkles className="w-3.5 h-3.5 text-[#B8A9FF]" />
            {isPl ? 'Pomoc AI (tytuł, opis, hashtagi)' : 'AI Copy Assistant'}
          </span>
          <Button
            size="sm"
            variant="secondary"
            isLoading={aiBusy}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={() => void handleGenerateAiCopy()}
          >
            {aiBusy
              ? isPl
                ? 'Tworzenie...'
                : 'Generating...'
              : isPl
              ? 'Zaproponuj z AI'
              : 'Suggest with AI'}
          </Button>
        </div>

        {aiError && (
          <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5" role="alert">
            {aiError}
          </p>
        )}

        {aiResult && (
          <div className="space-y-2.5 pt-1">
            {aiResult.titles.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {isPl ? 'Tytuły' : 'Titles'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.titles.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        onChangeTitle(item);
                        setAppliedTitle(item);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#6D4AFF]/25 border border-white/10 hover:border-[#6D4AFF]/50 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {appliedTitle === item && <Check className="w-3 h-3 text-[#2EE6C5]" />}
                      <span>{item}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {aiResult.descriptions.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {isPl ? 'Opisy' : 'Descriptions'}
                </span>
                <div className="space-y-1">
                  {aiResult.descriptions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => onChangeDescription(item)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[#6D4AFF]/25 border border-white/10 hover:border-[#6D4AFF]/50 text-[11px] text-slate-100 text-left cursor-pointer transition-colors"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {aiResult.hashtags.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Hashtagi
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAppendHashtags(aiResult.hashtags)}
                    className="text-[11px] font-semibold text-[#2EE6C5] hover:underline cursor-pointer"
                  >
                    {isPl ? 'Dodaj wszystkie' : 'Add all'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.hashtags.map((tag) => {
                    const clean = tag.startsWith('#') ? tag : `#${tag}`;
                    return (
                      <button
                        key={clean}
                        type="button"
                        onClick={() => handleAppendHashtags([clean])}
                        className="px-2 py-0.5 rounded-md bg-[#2EE6C5]/10 hover:bg-[#2EE6C5]/25 border border-[#2EE6C5]/30 text-[11px] text-[#6EE7B7] font-mono-tabular cursor-pointer"
                      >
                        {clean}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Input
        id="studio-pub-title"
        label={t.studio.clipTitleLabel}
        placeholder={t.studio.clipTitlePlaceholder}
        value={title}
        onChange={(e) => onChangeTitle(e.target.value)}
        maxLength={160}
      />

      <Textarea
        id="studio-pub-desc"
        label={t.studio.clipDescriptionLabel}
        placeholder={t.studio.clipDescriptionPlaceholder}
        value={description}
        onChange={(e) => onChangeDescription(e.target.value)}
        maxLength={3000}
        rightMeta={`${description.length}/3000`}
        className="min-h-[88px]"
      />

      <Input
        id="studio-pub-hashtags"
        label={t.studio.clipHashtagsLabel}
        placeholder={t.studio.clipHashtagsPlaceholder}
        value={hashtagsInput}
        onChange={(e) => onChangeHashtagsInput(e.target.value)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {onChangeMentionsText && (
          <div className="space-y-1">
            <label
              htmlFor="studio-pub-mentions"
              className="text-xs font-medium text-[var(--vs-ink)] inline-flex items-center gap-1"
            >
              <AtSign className="w-3.5 h-3.5 text-[#B8A9FF]" />
              {isPl ? 'Oznacz użytkowników' : 'Tag people'}
            </label>
            <input
              id="studio-pub-mentions"
              type="text"
              value={mentionsText}
              onChange={(e) => onChangeMentionsText(e.target.value)}
              placeholder="@nick1 @nick2"
              maxLength={160}
              className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
            />
          </div>
        )}
        {onChangeLocationText && (
          <div className="space-y-1">
            <label
              htmlFor="studio-pub-location"
              className="text-xs font-medium text-[var(--vs-ink)] inline-flex items-center gap-1"
            >
              <MapPin className="w-3.5 h-3.5 text-[#2EE6C5]" />
              {isPl ? 'Lokalizacja (opcjonalnie)' : 'Location (optional)'}
            </label>
            <input
              id="studio-pub-location"
              type="text"
              value={locationText}
              onChange={(e) => onChangeLocationText(e.target.value)}
              placeholder={isPl ? 'np. Warszawa, Polska' : 'e.g. Warsaw, Poland'}
              maxLength={100}
              className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
            />
          </div>
        )}
      </div>

      {onChangeExportQuality && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[var(--vs-ink)]">
            {isPl ? 'Jakość eksportu wideo (.webm)' : 'Video export quality (.webm)'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(['720p', '1080p'] as StudioExportQuality[]).map((q) => {
              const active = exportQuality === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeExportQuality(q)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold font-mono-tabular cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#6D4AFF] text-white border-transparent shadow-sm'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {q === '1080p'
                    ? isPl
                      ? '1080p · Wysoka jakość'
                      : '1080p · High quality'
                    : isPl
                    ? '720p · Szybki eksport'
                    : '720p · Fast export'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Select
        id="studio-pub-visibility"
        label={t.studio.clipVisibilityLabel}
        value={visibility}
        onChange={(e) => onChangeVisibility(e.target.value as VibeVisibility)}
        options={[
          ...(profile?.isPrivate
            ? []
            : [{ value: 'space', label: t.create.visibilitySpace }]),
          { value: 'followers', label: t.create.visibilityFollowers },
          { value: 'draft', label: t.create.visibilityDraft },
        ]}
      />

      <Switch
        id="studio-pub-comments"
        checked={allowComments}
        onChange={onChangeAllowComments}
        label={t.studio.allowCommentsLabel}
        description={t.studio.allowCommentsDesc}
      />

      {/* Checklist Summary */}
      <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2 text-xs">
        <p className="font-semibold text-[var(--vs-ink)]">{t.studio.checklistTitle}</p>
        <div className="space-y-1.5 text-[var(--vs-ink-secondary)]">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0" />
            <span>
              {segments.length > 0
                ? format(t.studio.checklistMediaOk, {
                    count: segments.length,
                    duration: totalDuration,
                  })
                : t.studio.checklistMediaMissing}
            </span>
          </p>
          <p className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#8CC8FF] shrink-0" />
            <span>
              {posterUrl ? t.studio.checklistCoverOk : t.studio.checklistCoverAuto}
            </span>
          </p>
          {pollConfig.enabled && (
            <p className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B8A9FF] shrink-0" />
              <span>{t.studio.checklistPollReady}</span>
            </p>
          )}
          {musicAttribution?.title && (
            <p className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B8A9FF] shrink-0" />
              <span>
                {format(t.studio.checklistMusicSet, {
                  title: musicAttribution.title,
                  artist: musicAttribution.artist || 'Creator',
                })}
              </span>
            </p>
          )}
        </div>
      </div>

      {(uploadProgressLabel || publishing) && (
        <div className="p-3 rounded-xl bg-[#6D4AFF]/15 border border-[#6D4AFF]/40 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-white">
            <span>
              {uploadProgressLabel ||
                (isPl ? 'Publikowanie rolki na Vibely...' : 'Publishing reel to Vibely...')}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#2EE6C5] animate-pulse shrink-0" />
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#6D4AFF] to-[#2EE6C5] animate-pulse" />
          </div>
        </div>
      )}

      {publishError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300"
        >
          {publishError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          variant="secondary"
          isLoading={savingDraft}
          leftIcon={<Save className="w-3.5 h-3.5" />}
          onClick={() => void onSaveDraft()}
        >
          {t.studio.saveDraftBtn}
        </Button>
        <Button
          isLoading={publishing}
          leftIcon={<Rocket className="w-4 h-4" />}
          onClick={() => void onPublish()}
        >
          {publishing ? t.studio.publishingBtn : t.studio.publishBtn}
        </Button>
      </div>
    </div>
  );
}
