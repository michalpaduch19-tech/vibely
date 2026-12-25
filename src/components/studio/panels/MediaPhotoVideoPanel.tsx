import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  CloudUpload,
  Copy,
  Crop,
  Film,
  ImagePlus,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { storage } from '../../../services/firebase/client';
import { uploadStudioSegmentMedia } from '../../../services/firebase/storageService';
import { StudioCameraRecorderModal } from '../StudioCameraRecorderModal';
import {
  StudioAspectRatio,
  StudioPhotoAnimation,
  StudioTransitionType,
} from '../../../types/vibe';
import { probeVideoFile } from '../../../utils/media';
import { StudioDraftSegment, TimelineSlot } from '../../../utils/studio';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/FormControls';

interface MediaPhotoVideoPanelProps {
  mode: 'media' | 'photoVideo';
  projectClipId: string;
  aspectRatio: StudioAspectRatio;
  onChangeAspectRatio: (ratio: StudioAspectRatio) => void;
  segments: StudioDraftSegment[];
  slots: TimelineSlot[];
  currentTime: number;
  selectedSegmentId: string | null;
  onSelectSegment: (id: string) => void;
  onAddSegments: (newSegments: StudioDraftSegment[]) => void;
  onUpdateSegment: (id: string, patch: Partial<StudioDraftSegment>) => void;
  onMoveSegment: (id: string, direction: -1 | 1) => void;
  onDuplicateSegment: (id: string) => void;
  onSplitSegmentAtPlayhead: (id: string) => void;
  onRemoveSegment: (id: string) => void;
}

const ASPECT_RATIOS: StudioAspectRatio[] = ['9:16', '4:5', '1:1', '16:9'];

export function MediaPhotoVideoPanel({
  mode,
  projectClipId,
  aspectRatio,
  onChangeAspectRatio,
  segments,
  slots,
  currentTime,
  selectedSegmentId,
  onSelectSegment,
  onAddSegments,
  onUpdateSegment,
  onMoveSegment,
  onDuplicateSegment,
  onSplitSegmentAtPlayhead,
  onRemoveSegment,
}: MediaPhotoVideoPanelProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const { firebaseUser } = useWorkspace();
  const [uploadingSegId, setUploadingSegId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [recorderOpen, setRecorderOpen] = useState(false);

  const selectedSegment =
    segments.find((s) => s.id === selectedSegmentId) ??
    (mode === 'photoVideo'
      ? segments.find((s) => s.kind === 'image') ?? segments[0] ?? null
      : segments[0] ?? null);

  const handleFilesSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'video'
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    setUploadError(null);

    const added: StudioDraftSegment[] = [];
    for (const file of files) {
      const id = `seg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const objectUrl = URL.createObjectURL(file);
      let durationSeconds = kind === 'image' ? 3 : 8;
      if (kind === 'video') {
        const probe = await probeVideoFile(file).catch(() => ({
          durationSeconds: null,
          posterFile: null,
          posterDataUrl: null,
        }));
        if (probe.durationSeconds) {
          durationSeconds = probe.durationSeconds;
        }
      }
      added.push({
        id,
        kind,
        url: objectUrl,
        localFile: file,
        durationSeconds,
        trimStart: kind === 'video' ? 0 : undefined,
        trimEnd: kind === 'video' ? durationSeconds : undefined,
        cropZoom: 1,
        cropX: 50,
        cropY: 50,
        transition: 'fade',
        transitionDuration: 0.35,
        animation: kind === 'image' ? 'ken-burns-in' : 'none',
        volume: 1,
        label: file.name.slice(0, 48),
      });
    }
    onAddSegments(added);
  };

  const handleUploadSegmentNow = async (seg: StudioDraftSegment) => {
    if (!seg.localFile || !firebaseUser?.uid) return;
    setUploadingSegId(seg.id);
    setUploadError(null);
    try {
      const uploaded = await uploadStudioSegmentMedia({
        userId: firebaseUser.uid,
        clipId: projectClipId,
        segmentId: seg.id,
        file: seg.localFile,
      });
      onUpdateSegment(seg.id, {
        url: uploaded.downloadUrl,
        storagePath: uploaded.storagePath,
        localFile: undefined,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : t.errors.storageNotConfigured);
    } finally {
      setUploadingSegId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
          {mode === 'media' ? t.studio.mediaTitle : t.studio.photoVideoTitle}
        </h3>
        <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
          {mode === 'media' ? t.studio.mediaDesc : t.studio.photoVideoDesc}
        </p>
      </div>

      {/* Add Photos / Add Video + Aspect Ratio */}
      {mode === 'media' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRecorderOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6D4AFF] to-[#0D9488] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-95 transition-opacity shadow-sm"
            >
              <Camera className="w-4 h-4" />
              <span>{isPl ? 'Nagraj kamerą' : 'Record camera'}</span>
            </button>

            <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--vs-accent)] text-[var(--vs-accent-fg)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-92 transition-opacity">
              <ImagePlus className="w-4 h-4" />
              <span>{t.studio.addPhotosBtn}</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                onChange={(e) => void handleFilesSelected(e, 'image')}
                className="sr-only"
              />
            </label>

            <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] text-xs font-semibold text-[var(--vs-ink)] inline-flex items-center gap-2 cursor-pointer transition-colors">
              <Video className="w-4 h-4 text-[#B8A9FF]" />
              <span>{t.studio.addVideoBtn}</span>
              <input
                type="file"
                multiple
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleFilesSelected(e, 'video')}
                className="sr-only"
              />
            </label>
          </div>

          <p className="text-[11px] text-[var(--vs-ink-muted)] leading-relaxed">
            {t.studio.mixMediaHint}
          </p>

          {!storage && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-[var(--vs-ink-secondary)]">
              {t.studio.sparkVideoNote}
            </div>
          )}

          {/* Aspect Ratio Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--vs-ink)]">
              {t.studio.aspectRatioLabel}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onChangeAspectRatio(ratio)}
                  className={`min-h-[36px] rounded-xl text-xs font-mono-tabular font-semibold border transition-colors cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-[var(--vs-accent)] text-white border-transparent'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300"
        >
          {uploadError}
        </div>
      )}

      {/* Segments List */}
      {segments.length === 0 ? (
        <div className="p-4 rounded-2xl border border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] text-center space-y-1">
          <p className="text-xs font-semibold text-[var(--vs-ink)]">
            {t.studio.segmentsEmptyTitle}
          </p>
          <p className="text-[11px] text-[var(--vs-ink-muted)]">
            {t.studio.segmentsEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
          {segments.map((seg, idx) => {
            const isSelected = selectedSegment?.id === seg.id;
            const isPendingLocal = Boolean(seg.localFile || seg.url.startsWith('blob:'));
            return (
              <div
                key={seg.id}
                onClick={() => onSelectSegment(seg.id)}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)]/50'
                    : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] hover:bg-[var(--vs-surface-hover)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#080C17] border border-white/10 shrink-0 flex items-center justify-center">
                    {seg.kind === 'image' ? (
                      <img src={seg.url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Film className="w-4 h-4 text-[#B8A9FF]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                      #{idx + 1} ·{' '}
                      {seg.kind === 'video'
                        ? t.studio.segmentVideoLabel
                        : t.studio.segmentPhotoLabel}{' '}
                      ({seg.durationSeconds}s)
                    </p>
                    <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                      {seg.label || seg.id}{' '}
                      <span
                        className={
                          isPendingLocal
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        · {isPendingLocal ? t.studio.segmentPendingUpload : t.studio.segmentUploadedBadge}
                      </span>
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPendingLocal && seg.localFile && (
                    <Button
                      size="sm"
                      variant="ghost"
                      isLoading={uploadingSegId === seg.id}
                      onClick={() => void handleUploadSegmentNow(seg)}
                      title={t.studio.uploadPendingNowBtn}
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={segments.length >= 24}
                    aria-label={t.studio.duplicateSegmentAria}
                    title={t.studio.duplicateSegmentAria}
                    onClick={() => onDuplicateSegment(seg.id)}
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface)] disabled:opacity-35 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={t.studio.moveUpAria}
                    onClick={() => onMoveSegment(seg.id, -1)}
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface)] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === segments.length - 1}
                    aria-label={t.studio.moveDownAria}
                    onClick={() => onMoveSegment(seg.id, 1)}
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface)] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.studio.removeSegmentAria}
                    onClick={() => onRemoveSegment(seg.id)}
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Segment Editor */}
      {selectedSegment && mode === 'media' && (
        <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
          {selectedSegment.kind === 'video' && (() => {
            const activeSlot = slots.find((s) => s.segment.id === selectedSegment.id);
            const localTime = activeSlot ? currentTime - activeSlot.startAt : -1;
            const canSplit =
              Boolean(activeSlot) &&
              segments.length < 24 &&
              localTime >= 0.6 &&
              activeSlot!.effectiveDuration - localTime >= 0.6;
            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)]">
                    <Scissors className="w-3.5 h-3.5 text-[#B8A9FF]" />
                    <span>
                      {t.studio.trimStartLabel} / {t.studio.trimEndLabel}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canSplit}
                    leftIcon={<Scissors className="w-3.5 h-3.5" />}
                    onClick={() => onSplitSegmentAtPlayhead(selectedSegment.id)}
                  >
                    {t.studio.splitSegmentBtn}
                  </Button>
                </div>
                {!canSplit && (
                  <p className="text-[10px] text-[var(--vs-ink-muted)]">
                    {t.studio.splitTooShortHint}
                  </p>
                )}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.trimStartLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {(selectedSegment.trimStart ?? 0).toFixed(1)}s
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.5, (selectedSegment.trimEnd ?? selectedSegment.durationSeconds) - 0.5)}
                    step={0.5}
                    value={selectedSegment.trimStart ?? 0}
                    onChange={(e) =>
                      onUpdateSegment(selectedSegment.id, { trimStart: Number(e.target.value) })
                    }
                    className="w-full accent-[#6D4AFF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.trimEndLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {(selectedSegment.trimEnd ?? selectedSegment.durationSeconds).toFixed(1)}s
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={Math.min(
                      selectedSegment.durationSeconds,
                      (selectedSegment.trimStart ?? 0) + 0.5
                    )}
                    max={selectedSegment.durationSeconds}
                    step={0.5}
                    value={selectedSegment.trimEnd ?? selectedSegment.durationSeconds}
                    onChange={(e) =>
                      onUpdateSegment(selectedSegment.id, { trimEnd: Number(e.target.value) })
                    }
                    className="w-full accent-[#6D4AFF]"
                  />
                </label>
              </div>
            </div>
            );
          })()}

          {/* Crop / Framing Controls */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)]">
                <Crop className="w-3.5 h-3.5 text-[#8CC8FF]" />
                <span>{t.studio.cropZoomLabel}</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSegment(selectedSegment.id, {
                    cropZoom: 1,
                    cropX: 50,
                    cropY: 50,
                  })
                }
                className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {t.studio.resetCropBtn}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.cropZoomLabel}:{' '}
                  <strong className="font-mono-tabular">
                    {(selectedSegment.cropZoom ?? 1).toFixed(2)}x
                  </strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.2}
                  step={0.05}
                  value={selectedSegment.cropZoom ?? 1}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, { cropZoom: Number(e.target.value) })
                  }
                  className="w-full accent-[#6D4AFF]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.cropXLabel}:{' '}
                  <strong className="font-mono-tabular">{selectedSegment.cropX ?? 50}%</strong>
                </span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={1}
                  value={selectedSegment.cropX ?? 50}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, { cropX: Number(e.target.value) })
                  }
                  className="w-full accent-[#8CC8FF]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.cropYLabel}:{' '}
                  <strong className="font-mono-tabular">{selectedSegment.cropY ?? 50}%</strong>
                </span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={1}
                  value={selectedSegment.cropY ?? 50}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, { cropY: Number(e.target.value) })
                  }
                  className="w-full accent-[#8CC8FF]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Photo Slideshow, Motion & Transitions Editor */}
      {selectedSegment && mode === 'photoVideo' && (
        <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)]">
            <Sparkles className="w-3.5 h-3.5 text-[#6EE7B7]" />
            <span>
              {selectedSegment.kind === 'image'
                ? t.studio.segmentPhotoLabel
                : t.studio.segmentVideoLabel}{' '}
              · {selectedSegment.label || selectedSegment.id}
            </span>
          </div>

          {selectedSegment.kind === 'image' ? (
            <label className="block space-y-1 text-xs text-[var(--vs-ink-secondary)]">
              <span>
                {t.studio.photoDurationLabel}:{' '}
                <strong className="font-mono-tabular text-[var(--vs-ink)]">
                  {selectedSegment.durationSeconds}s
                </strong>
              </span>
              <input
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={selectedSegment.durationSeconds}
                onChange={(e) =>
                  onUpdateSegment(selectedSegment.id, {
                    durationSeconds: Number(e.target.value),
                  })
                }
                className="w-full accent-[#6D4AFF]"
              />
            </label>
          ) : (
            <p className="text-[11px] text-[var(--vs-ink-muted)]">
              {t.studio.selectPhotoSegmentHint}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="studio-segment-transition"
              label={t.studio.transitionTypeLabel}
              value={selectedSegment.transition ?? 'fade'}
              onChange={(e) =>
                onUpdateSegment(selectedSegment.id, {
                  transition: e.target.value as StudioTransitionType,
                })
              }
              options={[
                { value: 'cut', label: t.studio.transitions.cut },
                { value: 'fade', label: t.studio.transitions.fade },
                { value: 'slide-left', label: t.studio.transitions['slide-left'] },
                { value: 'slide-up', label: t.studio.transitions['slide-up'] },
                { value: 'zoom-fade', label: t.studio.transitions['zoom-fade'] },
              ]}
            />

            {selectedSegment.kind === 'image' && (
              <Select
                id="studio-segment-animation"
                label={t.studio.photoAnimationLabel}
                value={selectedSegment.animation ?? 'ken-burns-in'}
                onChange={(e) =>
                  onUpdateSegment(selectedSegment.id, {
                    animation: e.target.value as StudioPhotoAnimation,
                  })
                }
                options={[
                  { value: 'none', label: t.studio.animations.none },
                  { value: 'ken-burns-in', label: t.studio.animations['ken-burns-in'] },
                  { value: 'ken-burns-out', label: t.studio.animations['ken-burns-out'] },
                  { value: 'pan-left', label: t.studio.animations['pan-left'] },
                  { value: 'pan-right', label: t.studio.animations['pan-right'] },
                ]}
              />
            )}
          </div>

          {(selectedSegment.transition ?? 'fade') !== 'cut' && (
            <label className="block space-y-1 text-xs text-[var(--vs-ink-secondary)]">
              <span>
                {t.studio.transitionDurationLabel}:{' '}
                <strong className="font-mono-tabular text-[var(--vs-ink)]">
                  {(selectedSegment.transitionDuration ?? 0.35).toFixed(2)}s
                </strong>
              </span>
              <input
                type="range"
                min={0.15}
                max={1.2}
                step={0.05}
                value={selectedSegment.transitionDuration ?? 0.35}
                onChange={(e) =>
                  onUpdateSegment(selectedSegment.id, {
                    transitionDuration: Number(e.target.value),
                  })
                }
                className="w-full accent-[#8CC8FF]"
              />
            </label>
          )}
        </div>
      )}

      <StudioCameraRecorderModal
        open={recorderOpen}
        aspectRatio={aspectRatio}
        onClose={() => setRecorderOpen(false)}
        onAddRecordedSegments={(recorded) => {
          onAddSegments(recorded);
        }}
      />
    </div>
  );
}
