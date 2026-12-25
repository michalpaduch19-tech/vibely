import React from 'react';
import { Clock, RotateCcw, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  ClipBreakReminderInterval,
  ClipFeedOrder,
  DEFAULT_CLIP_PREFERENCES,
} from '../../types/vibe';
import { Button } from '../ui/Button';
import { SegmentedControl, Switch } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface ClipPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BREAK_OPTIONS: ClipBreakReminderInterval[] = [0, 10, 15, 30];

export function ClipPreferencesModal({
  isOpen,
  onClose,
}: ClipPreferencesModalProps) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { clipPreferences, updateClipPreferences } = useWorkspace();

  const handleReset = async () => {
    await updateClipPreferences(DEFAULT_CLIP_PREFERENCES);
    showToast({ variant: 'info', title: t.clips.preferencesSavedToast });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.clips.preferencesModalTitle}
      description={t.clips.preferencesModalDesc}
      maxWidthClass="md:max-w-xl"
      footer={
        <>
          <Button
            variant="ghost"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => void handleReset()}
          >
            {t.clips.preferencesResetBtn}
          </Button>
          <Button onClick={onClose}>{t.common.close}</Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Feed Order */}
        <div className="space-y-2.5">
          <p className="text-sm font-medium text-[var(--vs-ink)]">
            {t.clips.feedOrderLabel}
          </p>
          <SegmentedControl<ClipFeedOrder>
            ariaLabel={t.clips.feedOrderLabel}
            value={clipPreferences.feedOrder}
            onChange={(nextOrder) => {
              void updateClipPreferences({ feedOrder: nextOrder });
            }}
            options={[
              {
                value: 'recommended',
                label: t.clips.feedOrderRecommended,
                icon: <Sparkles className="w-3.5 h-3.5" />,
              },
              {
                value: 'chronological',
                label: t.clips.feedOrderChronological,
                icon: <Clock className="w-3.5 h-3.5" />,
              },
            ]}
          />
          <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
            {clipPreferences.feedOrder === 'chronological'
              ? t.clips.feedOrderChronologicalDesc
              : t.clips.feedOrderRecommendedDesc}
          </p>
        </div>

        {/* Playback & Data Switches */}
        <div className="space-y-4 pt-4 border-t border-[var(--vs-border)]">
          <Switch
            id="clip-pref-autoplay"
            label={t.clips.autoplayLabel}
            description={t.clips.autoplayDesc}
            checked={clipPreferences.autoplay}
            onChange={(next) => {
              void updateClipPreferences({ autoplay: next });
            }}
          />
          <Switch
            id="clip-pref-datasaver"
            label={t.clips.dataSaverLabel}
            description={t.clips.dataSaverDesc}
            checked={clipPreferences.dataSaver}
            onChange={(next) => {
              void updateClipPreferences({ dataSaver: next });
            }}
          />
          <Switch
            id="clip-pref-captions"
            label={t.clips.showCaptionsDefaultLabel}
            description={t.clips.showCaptionsDefaultDesc}
            checked={clipPreferences.showCaptionsByDefault}
            onChange={(next) => {
              void updateClipPreferences({ showCaptionsByDefault: next });
            }}
          />
        </div>

        {/* Break Reminders */}
        <div className="space-y-2.5 pt-4 border-t border-[var(--vs-border)]">
          <div>
            <p className="text-sm font-medium text-[var(--vs-ink)]">
              {t.clips.breakReminderLabel}
            </p>
            <p className="text-xs text-[var(--vs-ink-muted)]">
              {t.clips.breakReminderDesc}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BREAK_OPTIONS.map((interval) => {
              const active = clipPreferences.breakReminderMinutes === interval;
              const label =
                interval === 0
                  ? t.clips.breakReminderOptions.off
                  : interval === 10
                  ? t.clips.breakReminderOptions.m10
                  : interval === 15
                  ? t.clips.breakReminderOptions.m15
                  : t.clips.breakReminderOptions.m30;

              return (
                <button
                  key={interval}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    void updateClipPreferences({ breakReminderMinutes: interval });
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F766E]/15 dark:bg-[#6EE7B7]/15 text-[#0F766E] dark:text-[#6EE7B7] border-[#0F766E]/35 dark:border-[#6EE7B7]/35'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
