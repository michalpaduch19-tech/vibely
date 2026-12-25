import { useState } from 'react';
import { BellOff, ChevronRight, Pin, Sparkles, X } from 'lucide-react';
import {
  BADGE_CATEGORY_META,
  BADGE_RARITY_META,
  type BadgeDefinition,
} from '../../types/badges';
import { BadgeMedallion } from './BadgeVisuals';

interface BadgeUnlockModalProps {
  badges: BadgeDefinition[];
  onClose: () => void;
  onPinToProfile: (badgeId: string) => void;
  onViewCollection: (collectionId: string) => void;
  onMuteNotifications: () => void;
  pinnedCount: number;
  maxPinned?: number;
}

export function BadgeUnlockModal({
  badges,
  onClose,
  onPinToProfile,
  onViewCollection,
  onMuteNotifications,
  pinnedCount,
  maxPinned = 6,
}: BadgeUnlockModalProps) {
  const [index, setIndex] = useState(0);
  const badge = badges[index];
  if (!badge) return null;

  const meta = BADGE_RARITY_META[badge.rarity];
  const catMeta = BADGE_CATEGORY_META[badge.category];
  const hasMore = index < badges.length - 1;
  const canPin = pinnedCount < maxPinned;

  const handleNextOrClose = () => {
    if (hasMore) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Odblokowano nową odznakę"
    >
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111728] p-6 sm:p-7 shadow-2xl overflow-hidden text-center">
        {/* Ambient radial celebration glow */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-3xl opacity-45"
          style={{ background: meta.glowColor }}
        />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Zamknij"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative z-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300 text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Nowe osiągnięcie odblokowane
            {badges.length > 1 && ` (${index + 1}/${badges.length})`}
          </div>

          <div className="my-2 vibe-badge-pop">
            <BadgeMedallion
              icon={badge.icon}
              rarity={badge.rarity}
              unlocked
              tier={badge.tier}
              size="xl"
            />
          </div>

          <p className={`mt-4 text-xs font-bold uppercase tracking-wider ${meta.textClass}`}>
            {meta.label} · {catMeta.label} · +{meta.points} pkt
          </p>

          <h2 className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {badge.name}
          </h2>

          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm">
            {badge.description}
          </p>

          <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!canPin}
              onClick={() => onPinToProfile(badge.id)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Pin className="w-4 h-4" />
              {canPin ? 'Przypnij do profilu' : `Limit (${maxPinned}/${maxPinned})`}
            </button>
            <button
              type="button"
              onClick={() => {
                onViewCollection(badge.collectionId);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 transition-colors whitespace-nowrap"
            >
              Zobacz kolekcję
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 w-full flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onMuteNotifications();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              <BellOff className="w-3.5 h-3.5" />
              Wycisz powiadomienia
            </button>

            <button
              type="button"
              onClick={handleNextOrClose}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            >
              {hasMore ? `Następna (${badges.length - index - 1}) →` : 'Gotowe'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
