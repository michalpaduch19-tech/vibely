import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { extractHashtags } from '../../services/repositories/firebaseRepository';
import {
  MomentCreativeBg,
  MomentDurationPreset,
  MomentVisibility,
  UpdateClipInput,
  UpdateMomentInput,
  UpdatePostInput,
  VibeItem,
  VibeMoment,
  VibeMood,
  VibeVisibility,
} from '../../types/vibe';
import {
  MOMENT_AUDIENCE_OPTIONS,
  MOMENT_BACKDROP_ORDER,
  MOMENT_BACKDROP_THEMES,
  MOMENT_DURATION_OPTIONS,
  MOMENT_TEXT_COLOR_PALETTE,
} from '../moments/momentUtils';
import { Button } from '../ui/Button';
import { Input, Select, Switch, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

export type CreatorEditTarget =
  | { kind: 'post'; item: VibeItem }
  | { kind: 'clip'; item: VibeItem }
  | { kind: 'moment'; moment: VibeMoment };

interface CreatorEditModalProps {
  target: CreatorEditTarget | null;
  isPrivateAccount?: boolean;
  onClose: () => void;
  onSavePost: (postId: string, input: UpdatePostInput) => Promise<VibeItem>;
  onSaveClip: (clip: VibeItem, input: UpdateClipInput) => Promise<VibeItem>;
  onSaveMoment: (moment: VibeMoment, input: UpdateMomentInput) => Promise<VibeMoment>;
}

export function CreatorEditModal({
  target,
  isPrivateAccount,
  onClose,
  onSavePost,
  onSaveClip,
  onSaveMoment,
}: CreatorEditModalProps) {
  const { t } = useLanguage();

  const [title, setTitle] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [captions, setCaptions] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [mood, setMood] = useState<VibeMood>('Chill');
  const [postVisibility, setPostVisibility] = useState<VibeVisibility>('space');
  const [backdropVariant, setBackdropVariant] =
    useState<VibeItem['backdropVariant']>('violet-blue');

  // Moment-specific fields
  const [momentVisibility, setMomentVisibility] = useState<MomentVisibility>('space');
  const [momentDuration, setMomentDuration] = useState<MomentDurationPreset>('24h');
  const [momentBg, setMomentBg] = useState<MomentCreativeBg>('midnight-aurora');
  const [momentTextColor, setMomentTextColor] = useState('#F8FAFC');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (!target) return;
    if (target.kind === 'post' || target.kind === 'clip') {
      const it = target.item;
      setTitle(it.title || '');
      setBodyText(it.content || '');
      setHashtagsText(it.hashtags.map((h) => `#${h}`).join(' '));
      setCaptions(it.captions || '');
      setAllowComments(it.allowComments !== false);
      setMood(it.mood);
      setPostVisibility(
        isPrivateAccount && it.visibility === 'space' ? 'followers' : it.visibility
      );
      setBackdropVariant(it.backdropVariant || 'none');
    } else {
      const m = target.moment;
      setBodyText(m.text || '');
      setMood(m.mood);
      setMomentVisibility(
        isPrivateAccount && m.visibility === 'space' ? 'followers' : m.visibility
      );
      setMomentDuration(m.durationPreset);
      setMomentBg(m.creativeBg);
      setMomentTextColor(m.textColor || '#F8FAFC');
    }
  }, [isPrivateAccount, target]);

  if (!target) return null;

  const modalTitle =
    target.kind === 'post'
      ? t.creator.editPostTitle
      : target.kind === 'clip'
      ? t.creator.editClipTitle
      : t.creator.editMomentTitle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedBody = bodyText.trim();
    if (!trimmedBody) {
      setError(t.creator.editValidationRequired);
      return;
    }

    setSaving(true);
    try {
      if (target.kind === 'post') {
        await onSavePost(target.item.id, {
          title: title.trim(),
          content: trimmedBody,
          mood,
          visibility: postVisibility,
          backdropVariant,
          hashtags: extractHashtags(trimmedBody, hashtagsText),
        });
      } else if (target.kind === 'clip') {
        await onSaveClip(target.item, {
          title: title.trim(),
          description: trimmedBody,
          mood,
          visibility: postVisibility,
          backdropVariant,
          hashtags: extractHashtags(trimmedBody, hashtagsText),
          captions: captions.trim(),
          allowComments,
        });
      } else {
        await onSaveMoment(target.moment, {
          text: trimmedBody,
          textColor: momentTextColor,
          creativeBg: momentBg,
          mood,
          visibility: momentVisibility,
          durationPreset: momentDuration,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.workspaceLoadFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={modalTitle}
      maxWidthClass="md:max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {target.kind !== 'moment' && (
          <Input
            id="creator-edit-title"
            label={t.create.titleLabel}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />
        )}

        <Textarea
          id="creator-edit-body"
          label={
            target.kind === 'moment'
              ? t.creator.editMomentTextLabel
              : target.kind === 'clip'
              ? t.creator.editClipDescriptionLabel
              : t.create.contentLabelPost
          }
          value={bodyText}
          onChange={(e) => setBodyText(e.target.value)}
          maxLength={target.kind === 'moment' ? 1000 : 3000}
          rightMeta={`${bodyText.length}/${target.kind === 'moment' ? 1000 : 3000}`}
          error={error ?? undefined}
        />

        {target.kind !== 'moment' && (
          <Input
            id="creator-edit-hashtags"
            label={t.create.hashtagsLabel}
            placeholder={t.create.hashtagsPlaceholder}
            value={hashtagsText}
            onChange={(e) => setHashtagsText(e.target.value)}
            maxLength={140}
          />
        )}

        <div>
          {target.kind === 'moment' ? (
            <Select
              id="creator-edit-moment-vis"
              label={t.creator.editMomentAudienceLabel}
              value={momentVisibility}
              onChange={(e) => setMomentVisibility(e.target.value as MomentVisibility)}
              options={MOMENT_AUDIENCE_OPTIONS.filter((opt) =>
                isPrivateAccount ? opt !== 'space' : true
              ).map((opt) => ({
                value: opt,
                label: t.moments.audienceOptions[opt],
              }))}
            />
          ) : (
            <Select
              id="creator-edit-post-vis"
              label={t.create.visibilityLabel}
              value={postVisibility}
              onChange={(e) => setPostVisibility(e.target.value as VibeVisibility)}
              options={[
                ...(!isPrivateAccount
                  ? [{ value: 'space', label: t.create.visibilitySpace }]
                  : []),
                { value: 'followers', label: t.create.visibilityFollowers },
                { value: 'draft', label: t.create.visibilityDraft },
              ]}
            />
          )}
        </div>

        {target.kind !== 'moment' ? (
          <Select
            id="creator-edit-backdrop"
            label={t.creator.editBackdropLabel}
            value={backdropVariant}
            onChange={(e) =>
              setBackdropVariant(e.target.value as VibeItem['backdropVariant'])
            }
            options={[
              {
                value: 'violet-blue',
                label: t.create.backdropOptions['violet-blue'],
              },
              { value: 'mint-navy', label: t.create.backdropOptions['mint-navy'] },
              {
                value: 'lavender-mist',
                label: t.create.backdropOptions['lavender-mist'],
              },
              { value: 'none', label: t.create.backdropOptions.none },
            ]}
          />
        ) : (
          <div className="space-y-3">
            <Select
              id="creator-edit-moment-duration"
              label={t.creator.editMomentDurationLabel}
              value={momentDuration}
              onChange={(e) => setMomentDuration(e.target.value as MomentDurationPreset)}
              options={MOMENT_DURATION_OPTIONS.map((opt) => ({
                value: opt,
                label: t.moments.durationOptions[opt],
              }))}
            />

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--vs-ink-secondary)]">
                {t.moments.backdropLabel}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {MOMENT_BACKDROP_ORDER.map((bgId) => {
                  const theme = MOMENT_BACKDROP_THEMES[bgId];
                  const selected = momentBg === bgId;
                  return (
                    <button
                      key={bgId}
                      type="button"
                      onClick={() => {
                        setMomentBg(bgId);
                        setMomentTextColor(theme.defaultTextColor);
                      }}
                      title={t.moments.backdropLabels[bgId]}
                      aria-label={t.moments.backdropLabels[bgId]}
                      className={`h-9 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-[var(--vs-accent)] border-[var(--vs-accent)]'
                          : 'border-[var(--vs-border)]'
                      }`}
                      style={{ background: theme.swatchBg }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--vs-ink-secondary)]">
                {t.moments.textColorLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {MOMENT_TEXT_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setMomentTextColor(hex)}
                    aria-label={hex}
                    className={`w-7 h-7 rounded-full border cursor-pointer ${
                      momentTextColor === hex
                        ? 'ring-2 ring-[var(--vs-accent)] border-[var(--vs-accent)] scale-105'
                        : 'border-[var(--vs-border)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {target.kind === 'clip' && (
          <>
            <Textarea
              id="creator-edit-captions"
              label={t.creator.editClipCaptionsLabel}
              value={captions}
              onChange={(e) => setCaptions(e.target.value)}
              maxLength={6000}
            />
            <Switch
              id="creator-edit-allow-comments"
              label={t.creator.editClipAllowCommentsLabel}
              checked={allowComments}
              onChange={setAllowComments}
            />
          </>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--vs-border)]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" isLoading={saving}>
            {t.common.saveChanges}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
