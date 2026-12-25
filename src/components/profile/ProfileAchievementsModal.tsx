import React, { useState } from 'react';
import { Award, Check, Lock, Pin, RefreshCw } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import {
  PROFILE_ACHIEVEMENT_CATALOG,
  type ProfileAchievementId,
  type UnlockedAchievement,
} from '../../types/profile2';

interface ProfileAchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOwnProfile: boolean;
  unlocked: UnlockedAchievement[];
  pinnedIds: ProfileAchievementId[];
  onEvaluate: () => Promise<void>;
  onTogglePin?: (id: ProfileAchievementId) => Promise<void>;
}

export function ProfileAchievementsModal({
  isOpen,
  onClose,
  isOwnProfile,
  unlocked,
  pinnedIds,
  onEvaluate,
  onTogglePin,
}: ProfileAchievementsModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const [evaluating, setEvaluating] = useState(false);

  const unlockedMap = new Map(unlocked.map((u) => [u.id, u]));

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      await onEvaluate();
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Osiągnięcia i odznaki' : 'Achievements & Badges'}
      description={
        isPl
          ? 'Odznaki są weryfikowane po stronie serwera na podstawie prawdziwej aktywności w Vibely.'
          : 'Badges are verified server-side from real Vibely activity.'
      }
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs text-[var(--vs-text-muted)]">
            {unlocked.length} / {PROFILE_ACHIEVEMENT_CATALOG.length}{' '}
            {isPl ? 'odblokowanych' : 'unlocked'}
          </span>
          <div className="flex items-center gap-2">
            {isOwnProfile && (
              <Button variant="secondary" size="sm" onClick={handleEvaluate} disabled={evaluating}>
                <RefreshCw className={`w-4 h-4 mr-1.5 ${evaluating ? 'animate-spin' : ''}`} />
                {isPl ? 'Przelicz teraz' : 'Refresh'}
              </Button>
            )}
            <Button size="sm" onClick={onClose}>
              {isPl ? 'Gotowe' : 'Done'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
        {PROFILE_ACHIEVEMENT_CATALOG.map((meta) => {
          const entry = unlockedMap.get(meta.id);
          const isUnlocked = Boolean(entry);
          const isPinned = pinnedIds.includes(meta.id);
          return (
            <div
              key={meta.id}
              className={`rounded-2xl border p-4 transition-colors ${
                isUnlocked
                  ? 'border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)]'
                  : 'border-[var(--vs-border)] bg-[var(--vs-surface)]/50 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isUnlocked ? `${meta.color}22` : 'var(--vs-surface)',
                      color: isUnlocked ? meta.color : 'var(--vs-text-muted)',
                    }}
                  >
                    {isUnlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--vs-text-primary)] truncate">
                      {isPl ? meta.titlePl : meta.titleEn}
                    </p>
                    <p className="text-xs text-[var(--vs-text-muted)]">
                      {isUnlocked
                        ? `${isPl ? 'Poziom' : 'Level'} ${entry?.level}/3 · ${entry?.progress}/${entry?.target}`
                        : isPl
                          ? 'Zablokowana'
                          : 'Locked'}
                    </p>
                  </div>
                </div>
                {isOwnProfile && isUnlocked && onTogglePin && (
                  <button
                    type="button"
                    onClick={() => void onTogglePin(meta.id)}
                    title={isPinned ? (isPl ? 'Odepnij z profilu' : 'Unpin') : (isPl ? 'Przypnij (maks. 3)' : 'Pin (max 3)')}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                      isPinned
                        ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                        : 'border-[var(--vs-border)] text-[var(--vs-text-muted)] hover:text-[var(--vs-text-primary)]'
                    }`}
                  >
                    {isPinned ? <Check className="w-4 h-4" /> : <Pin className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
              <p className="mt-2.5 text-xs text-[var(--vs-text-secondary)] leading-relaxed">
                {isPl ? meta.descPl : meta.descEn}
              </p>
              {isUnlocked && entry?.unlockedAt && (
                <p className="mt-1.5 text-[11px] text-[var(--vs-text-muted)]">
                  {isPl ? 'Zweryfikowano:' : 'Verified:'}{' '}
                  {new Date(entry.unlockedAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US')}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
