import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Film,
  ImagePlus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  MomentCreativeBg,
  MomentDurationPreset,
  MomentMediaKind,
  MomentSticker,
  MomentVisibility,
  UserProfile,
  VibeMood,
} from '../../types/vibe';
import { isImageMediaFile, isVideoMediaUrl } from '../../utils/media';
import { STICKER_CATALOG } from '../../utils/studio';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import {
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from '../ui/FormControls';
import { VibeLoader } from '../ui/FeedbackStates';
import { CameraCapturePanel } from '../media/CameraCapturePanel';
import { Modal } from '../ui/Modal';
import { MomentArtwork } from './MomentArtwork';
import {
  MOMENT_AUDIENCE_OPTIONS,
  MOMENT_BACKDROP_ORDER,
  MOMENT_BACKDROP_THEMES,
  MOMENT_DURATION_OPTIONS,
  MOMENT_TEXT_COLOR_PALETTE,
  captureMomentVideoPoster,
  sanitizeMomentStickers,
} from './momentUtils';

interface MomentComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MomentComposerModal({ isOpen, onClose }: MomentComposerModalProps) {
  const { t, format } = useLanguage();
  const { profile, createMoment, fetchAudienceCandidates } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mediaKind, setMediaKind] = useState<MomentMediaKind>('text');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | undefined>(undefined);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [text, setText] = useState('');
  const [creativeBg, setCreativeBg] = useState<MomentCreativeBg>('midnight-aurora');
  const [textColor, setTextColor] = useState<string>('#F8FAFC');
  const mood: VibeMood = profile?.preferredMood ?? 'Creative';
  const [stickers, setStickers] = useState<MomentSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);

  const [durationPreset, setDurationPreset] = useState<MomentDurationPreset>('24h');
  const [visibility, setVisibility] = useState<MomentVisibility>(
    profile?.isPrivate ? 'followers' : 'space'
  );
  const [alsoPublishAsPost, setAlsoPublishAsPost] = useState(false);

  // Selected audience picker
  const [candidates, setCandidates] = useState<UserProfile[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [audienceSearch, setAudienceSearch] = useState('');
  const [selectedAudienceUids, setSelectedAudienceUids] = useState<string[]>([]);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBannedAccount = profile?.safetyStatus === 'banned';
  const isRestrictedAccount = profile?.safetyStatus === 'restricted';

  // Sync privacy default when modal opens & close camera on close
  useEffect(() => {
    if (!isOpen) {
      setCameraOpen(false);
      return;
    }
    if (profile?.isPrivate && visibility === 'space') {
      setVisibility('followers');
    }
  }, [isOpen, profile?.isPrivate, visibility]);

  // Load candidate creators only when 'selected' audience is active
  useEffect(() => {
    if (!isOpen || visibility !== 'selected' || candidates.length > 0) return;
    let active = true;
    setCandidatesLoading(true);
    void fetchAudienceCandidates()
      .then((list) => {
        if (active) setCandidates(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCandidatesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [candidates.length, fetchAudienceCandidates, isOpen, visibility]);

  // Revoke object URL on replacement / unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetMedia = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setMediaFile(null);
    setPreviewUrl(null);
    setPosterUrl(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleChangeMediaTab = (nextKind: MomentMediaKind) => {
    if (nextKind === mediaKind) return;
    setError(null);
    setCameraOpen(false);
    setMediaKind(nextKind);
    resetMedia();
  };

  const handleBackdropSelect = (nextBg: MomentCreativeBg) => {
    setCreativeBg(nextBg);
    const theme = MOMENT_BACKDROP_THEMES[nextBg];
    setTextColor(theme.defaultTextColor);
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (mediaKind === 'photo') {
      if (!isImageMediaFile(file)) {
        setError(t.moments.photoTypeError);
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        setError(t.moments.photoSizeError);
        return;
      }
      resetMedia();
      setMediaFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      return;
    }

    if (mediaKind === 'video') {
      if (!isVideoMediaUrl(file.name, file.type)) {
        setError(t.moments.videoTypeError);
        return;
      }
      if (file.size > 150 * 1024 * 1024) {
        setError(t.moments.videoSizeError);
        return;
      }
      resetMedia();
      setMediaFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      const frame = await captureMomentVideoPoster(file);
      if (frame) {
        setPosterUrl(frame);
      }
    }
  };

  const handleAddSticker = (item: (typeof STICKER_CATALOG)[number]) => {
    if (stickers.length >= 16) return;
    const offsetIndex = stickers.length;
    const newSticker: MomentSticker = {
      id: `ms_${Date.now().toString(36)}_${offsetIndex}`,
      category: item.category,
      glyph: item.glyph,
      label: item.label,
      mood: item.mood,
      posX: 28 + ((offsetIndex * 14) % 48),
      posY: 22 + ((offsetIndex * 11) % 44),
      scale: 1,
      rotation: 0,
    };
    setStickers((prev) => [...prev, newSticker]);
    setSelectedStickerId(newSticker.id);
  };

  const activeSticker = useMemo(
    () => stickers.find((s) => s.id === selectedStickerId) ?? null,
    [selectedStickerId, stickers]
  );

  const updateSelectedSticker = (patch: Partial<MomentSticker>) => {
    if (!selectedStickerId) return;
    setStickers((prev) =>
      prev.map((s) => (s.id === selectedStickerId ? { ...s, ...patch } : s))
    );
  };

  const removeSticker = (id: string) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
    if (selectedStickerId === id) {
      setSelectedStickerId(null);
    }
  };

  const handleStageClick = (posX: number, posY: number) => {
    if (!selectedStickerId) return;
    updateSelectedSticker({ posX, posY });
  };

  const toggleAudienceUid = (uid: string) => {
    setSelectedAudienceUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const filteredCandidates = useMemo(() => {
    const q = audienceSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q)
    );
  }, [audienceSearch, candidates]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mediaKind === 'text' && text.trim().length === 0) {
      setError(t.moments.textRequiredError);
      return;
    }
    if ((mediaKind === 'photo' || mediaKind === 'video') && !mediaFile) {
      setError(t.moments.mediaRequiredError);
      return;
    }
    if (visibility === 'selected' && selectedAudienceUids.length === 0) {
      setError(t.moments.selectAudienceError);
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(mediaFile ? 4 : null);

    try {
      await createMoment({
        mediaKind,
        mediaFile: mediaFile ?? undefined,
        posterUrlOverride: posterUrl,
        text: text.trim(),
        textColor,
        creativeBg,
        mood,
        stickers: sanitizeMomentStickers(stickers),
        visibility,
        selectedAudienceUids: visibility === 'selected' ? selectedAudienceUids : [],
        durationPreset,
        alsoPublishAsPost,
        onUploadProgress: (pct) => setUploadProgress(pct),
      });

      resetMedia();
      setCameraOpen(false);
      setText('');
      setStickers([]);
      setSelectedStickerId(null);
      setSelectedAudienceUids([]);
      setAlsoPublishAsPost(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.errorStateTitle);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.moments.composerTitle}
      description={t.moments.composerSubtitle}
      maxWidthClass="md:max-w-4xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            form="moment-composer-form"
            isLoading={isSubmitting}
            disabled={isBannedAccount || isRestrictedAccount}
            leftIcon={<Sparkles className="w-4 h-4" />}
          >
            {isSubmitting
              ? uploadProgress !== null
                ? format(t.moments.uploadingLabel, { progress: uploadProgress })
                : t.moments.publishingBtn
              : t.moments.publishBtn}
          </Button>
        </>
      }
    >
      <form
        id="moment-composer-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left Controls */}
        <div className="lg:col-span-7 space-y-5">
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
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Media Format Tabs */}
          <SegmentedControl<MomentMediaKind>
            ariaLabel={t.moments.composerTitle}
            value={mediaKind}
            onChange={handleChangeMediaTab}
            options={[
              {
                value: 'text',
                label: t.moments.mediaTabText,
                icon: <Type className="w-3.5 h-3.5" />,
              },
              {
                value: 'photo',
                label: t.moments.mediaTabPhoto,
                icon: <ImagePlus className="w-3.5 h-3.5" />,
              },
              {
                value: 'video',
                label: t.moments.mediaTabVideo,
                icon: <Film className="w-3.5 h-3.5" />,
              },
            ]}
          />

          {/* File Uploader & Direct Camera for Photo / Video */}
          {(mediaKind === 'photo' || mediaKind === 'video') && (
            <div className="p-4 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept={mediaKind === 'photo' ? 'image/*' : 'video/mp4,video/webm,video/quicktime,video/*'}
                onChange={(e) => void handleFilePicked(e)}
                className="sr-only"
                id="moment-media-upload"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--vs-ink)]">
                  {mediaKind === 'photo'
                    ? t.moments.photoSelectLabel
                    : t.moments.videoSelectLabel}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {mediaKind === 'photo' && (
                    <Button
                      type="button"
                      size="sm"
                      variant={cameraOpen ? 'primary' : 'secondary'}
                      leftIcon={<Camera className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setError(null);
                        setCameraOpen((prev) => !prev);
                      }}
                    >
                      {cameraOpen ? t.moments.cameraCancelBtn : t.moments.takePhotoBtn}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    leftIcon={<Upload className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setCameraOpen(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    {mediaFile
                      ? t.moments.mediaReplaceBtn
                      : mediaKind === 'photo'
                      ? t.studio.addPhotosBtn
                      : t.studio.addVideoBtn}
                  </Button>
                  {mediaFile && (
                    <IconButton
                      label={t.moments.mediaRemoveBtn}
                      size="sm"
                      onClick={resetMedia}
                    >
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </IconButton>
                  )}
                </div>
              </div>

              {cameraOpen && mediaKind === 'photo' && (
                <CameraCapturePanel
                  onCapture={(file) => {
                    setError(null);
                    resetMedia();
                    setMediaFile(file);
                    setPreviewUrl(URL.createObjectURL(file));
                    setCameraOpen(false);
                  }}
                  onCancel={() => setCameraOpen(false)}
                  onPickFromGallery={() => fileInputRef.current?.click()}
                />
              )}

              {mediaFile ? (
                <p className="text-xs text-[var(--vs-accent-ink)] truncate tabular-nums">
                  {mediaFile.name} ({(mediaFile.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              ) : (
                <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
                  {mediaKind === 'video' ? t.studio.sparkVideoNote : t.moments.mediaUploadHint}
                </p>
              )}
            </div>
          )}

          {/* Moment Text */}
          <Textarea
            id="moment-text"
            label={t.moments.textLabel}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rightMeta={`${text.length}/1000`}
            placeholder={t.moments.textPlaceholder}
            className="min-h-[92px]"
          />

          {/* Creative Backdrops & Text Color */}
          <div className="space-y-2.5">
            <span className="block text-sm font-medium text-[var(--vs-ink)]">
              {t.moments.backdropLabel}
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {MOMENT_BACKDROP_ORDER.map((bgId) => {
                const theme = MOMENT_BACKDROP_THEMES[bgId];
                const active = creativeBg === bgId;
                return (
                  <button
                    key={bgId}
                    type="button"
                    onClick={() => handleBackdropSelect(bgId)}
                    title={t.moments.backdropLabels[bgId]}
                    className={`p-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--vs-accent)] ring-2 ring-[var(--vs-accent)]/25 bg-[var(--vs-accent-soft)]'
                        : 'border-[var(--vs-border)] hover:border-[var(--vs-border-strong)] bg-[var(--vs-surface)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      style={{ background: theme.swatchBg }}
                      className="block h-7 w-full rounded-lg border border-black/10 dark:border-white/10"
                    />
                    <span className="mt-1 block text-[10px] font-medium text-[var(--vs-ink-secondary)] truncate">
                      {t.moments.backdropLabels[bgId]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

            {/* Text Color Swatches */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-[var(--vs-ink)]">
                {t.moments.textColorLabel}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {MOMENT_TEXT_COLOR_PALETTE.map((hex) => {
                  const selected = textColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() => setTextColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-lg border transition-transform cursor-pointer flex items-center justify-center ${
                        selected
                          ? 'scale-110 ring-2 ring-[var(--vs-accent)] ring-offset-2 ring-offset-[var(--vs-surface)] border-[var(--vs-ink)]'
                          : 'border-[var(--vs-border-strong)]'
                      }`}
                    >
                      {selected && (
                        <Check
                          className={`w-4 h-4 ${
                            hex.toLowerCase() === '#f8fafc' || hex.toLowerCase() === '#fde68a'
                              ? 'text-[#0B1121]'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

          {/* Stickers Selector + Fine Position Controls */}
          <div className="p-4 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--vs-ink)]">
                {t.moments.stickersLabel}
              </span>
              {stickers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStickers([]);
                    setSelectedStickerId(null);
                  }}
                  className="text-xs font-medium text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
                >
                  {t.moments.stickersClearBtn}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
              {STICKER_CATALOG.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={stickers.length >= 16}
                  onClick={() => handleAddSticker(item)}
                  title={item.label}
                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:border-[var(--vs-border-strong)] text-xs font-medium text-[var(--vs-ink)] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  {item.glyph}
                </button>
              ))}
            </div>

            {stickers.length === 0 ? (
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {t.moments.stickersEmptyHint}
              </p>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-[var(--vs-border)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {stickers.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStickerId(s.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                        selectedStickerId === s.id
                          ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[var(--vs-accent-ink)] font-semibold'
                          : 'bg-[var(--vs-surface)] border-[var(--vs-border)] text-[var(--vs-ink)]'
                      }`}
                    >
                      <span>{s.glyph}</span>
                      <span
                        role="button"
                        aria-label={t.common.delete}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removeSticker(s.id);
                        }}
                        className="text-[var(--vs-ink-muted)] hover:text-rose-500 ml-1"
                      >
                        ×
                      </span>
                    </button>
                  ))}
                </div>

                {activeSticker && (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1 text-[var(--vs-ink-muted)]">
                      <span>{t.moments.stickerPosX}: {activeSticker.posX}%</span>
                      <input
                        type="range"
                        min={8}
                        max={92}
                        value={activeSticker.posX}
                        onChange={(e) =>
                          updateSelectedSticker({ posX: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--vs-accent)]"
                      />
                    </label>
                    <label className="space-y-1 text-[var(--vs-ink-muted)]">
                      <span>{t.moments.stickerPosY}: {activeSticker.posY}%</span>
                      <input
                        type="range"
                        min={8}
                        max={92}
                        value={activeSticker.posY}
                        onChange={(e) =>
                          updateSelectedSticker({ posY: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--vs-accent)]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Visibility Duration & Audience Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              id="moment-duration"
              label={t.moments.durationLabel}
              value={durationPreset}
              onChange={(e) =>
                setDurationPreset(e.target.value as MomentDurationPreset)
              }
              options={MOMENT_DURATION_OPTIONS.map((preset) => ({
                value: preset,
                label: t.moments.durationOptions[preset],
              }))}
            />

            <Select
              id="moment-audience"
              label={t.moments.audienceLabel}
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as MomentVisibility)
              }
              hint={
                profile?.isPrivate
                  ? t.moments.privateAccountPublicBlocked
                  : t.moments.audienceDescriptions[visibility]
              }
              options={MOMENT_AUDIENCE_OPTIONS.filter(
                (v) => !(profile?.isPrivate && v === 'space')
              ).map((v) => ({
                value: v,
                label: t.moments.audienceOptions[v],
              }))}
            />
          </div>

          {/* Selected Audience Circle Picker */}
          {visibility === 'selected' && (
            <div className="p-4 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[var(--vs-ink)]">
                  {t.moments.audiencePickerTitle}
                </span>
                <span className="text-xs font-semibold text-[var(--vs-accent-ink)] tabular-nums">
                  {format(t.moments.audienceSelectedCount, {
                    count: selectedAudienceUids.length,
                  })}
                </span>
              </div>

              <Input
                id="moment-audience-search"
                label=""
                value={audienceSearch}
                onChange={(e) => setAudienceSearch(e.target.value)}
                placeholder={t.moments.audienceSearchPlaceholder}
                leftIcon={<Search className="w-4 h-4" />}
              />

              {candidatesLoading ? (
                <div className="py-4 flex justify-center">
                  <VibeLoader size="sm" label={t.moments.audienceLoading} />
                </div>
              ) : filteredCandidates.length === 0 ? (
                <p className="text-xs text-[var(--vs-ink-muted)] py-2">
                  {t.moments.audienceNoCandidates}
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto divide-y divide-[var(--vs-border)] rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)]">
                  {filteredCandidates.map((person) => {
                    const checked = selectedAudienceUids.includes(person.uid);
                    return (
                      <button
                        key={person.uid}
                        type="button"
                        onClick={() => toggleAudienceUid(person.uid)}
                        className="w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--vs-surface-subtle)] cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            name={person.displayName}
                            src={person.avatarUrl}
                            preset={person.avatarPreset}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                              {person.displayName}
                            </p>
                            <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                              @{person.handle}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[var(--vs-accent)] border-[var(--vs-accent)] text-white'
                              : 'border-[var(--vs-border-strong)] bg-transparent'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Also Publish As Home Post */}
          <div className="p-4 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] space-y-2">
            <Switch
              id="moment-also-post"
              checked={alsoPublishAsPost}
              onChange={setAlsoPublishAsPost}
              label={t.moments.alsoPostLabel}
              description={t.moments.alsoPostDesc}
            />
            {alsoPublishAsPost && mediaKind === 'video' && (
              <p className="text-[11px] text-[var(--vs-ink-muted)]">
                {t.moments.alsoPostVideoPosterHint}
              </p>
            )}
          </div>
        </div>

        {/* Right: Live Capsule Preview */}
        <div className="lg:col-span-5 space-y-2.5 lg:sticky lg:top-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
              {t.moments.previewLabel}
            </span>
            <span className="text-xs text-[var(--vs-ink-secondary)]">
              {t.moments.durationOptions[durationPreset]}
            </span>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[var(--vs-border-strong)] aspect-[4/5] bg-[#070B16]">
            <MomentArtwork
              mediaKind={mediaKind}
              mediaUrl={previewUrl ?? undefined}
              posterUrl={posterUrl}
              creativeBg={creativeBg}
              text={text}
              textColor={textColor}
              stickers={stickers}
              interactiveStickers
              selectedStickerId={selectedStickerId}
              onSelectSticker={setSelectedStickerId}
              onStageClick={selectedStickerId ? handleStageClick : undefined}
              playVideoInline
              className="h-full w-full"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
