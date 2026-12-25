import { Calendar, Eye, EyeOff, Heart, Pin, ShieldCheck, X } from 'lucide-react';
import {
  BADGE_CATEGORY_META,
  BADGE_RARITY_META,
  MAX_PINNED_BADGES,
  type BadgeCollectionDefinition,
  type UserBadgeViewItem,
} from '../../types/badges';
import { BadgeMedallion } from './BadgeVisuals';

interface BadgeDetailModalProps {
  item: UserBadgeViewItem | null;
  collection?: BadgeCollectionDefinition;
  isOwner: boolean;
  pinnedCount: number;
  busy?: boolean;
  onClose: () => void;
  onTogglePin: (badgeId: string) => void;
  onToggleFavorite: (badgeId: string) => void;
  onTogglePublic: (badgeId: string) => void;
  onFilterCollection?: (collectionId: string) => void;
}

export function BadgeDetailModal({
  item,
  collection,
  isOwner,
  pinnedCount,
  busy,
  onClose,
  onTogglePin,
  onToggleFavorite,
  onTogglePublic,
  onFilterCollection,
}: BadgeDetailModalProps) {
  if (!item) return null;
  const { definition: def, status, progress, target, percent, unlockedAt, source, grantReason } =
    item;
  const meta = BADGE_RARITY_META[def.rarity];
  const catMeta = BADGE_CATEGORY_META[def.category];
  const unlocked = status === 'unlocked';
  const canPin = item.isPinned || pinnedCount < MAX_PINNED_BADGES;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={def.name}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111728] p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute -top-20 right-0 w-60 h-60 rounded-full blur-3xl opacity-30"
          style={{ background: unlocked ? meta.glowColor : 'rgba(148,163,184,0.2)' }}
        />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Zamknij"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative z-10 flex items-start gap-4">
          <BadgeMedallion
            icon={def.icon}
            rarity={def.rarity}
            unlocked={unlocked}
            tier={def.tier}
            size="lg"
          />
          <div className="min-w-0 flex-1 pr-6">
            <p className={`text-xs font-bold uppercase tracking-wider ${meta.textClass}`}>
              {meta.label} · {catMeta.label}
            </p>
            <h3 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white leading-tight">
              {def.name}
            </h3>
            {collection && (
              <button
                type="button"
                onClick={() => {
                  onFilterCollection?.(collection.id);
                  onClose();
                }}
                className="mt-1 text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
              >
                Kolekcja: {collection.name}
              </button>
            )}
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {def.description}
        </p>

        <div className="mt-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
            <span>{def.conditionLabel}</span>
            <span className="tabular-nums font-semibold">
              {def.isSecret && !unlocked ? '???' : `${progress.toLocaleString('pl-PL')} / ${target.toLocaleString('pl-PL')}`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
              style={{ width: `${unlocked ? 100 : percent}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Status:{' '}
              <strong className={unlocked ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                {unlocked ? 'Zdobyta' : status === 'in_progress' ? 'W trakcie' : 'Zablokowana'}
              </strong>
            </span>
            <span>·</span>
            <span className="tabular-nums">+{meta.points} pkt mistrzostwa</span>
            {def.isSeasonal && (
              <>
                <span>·</span>
                <span>Odznaka sezonowa</span>
              </>
            )}
          </div>
        </div>

        {unlocked && unlockedAt && (
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="w-3.5 h-3.5" />
            Odblokowano: {new Date(unlockedAt).toLocaleDateString('pl-PL', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        )}

        {source === 'manual' && grantReason && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/50 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Wyróżnienie administracji:</strong> {grantReason}
            </span>
          </div>
        )}

        {isOwner && (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {unlocked && (
              <button
                type="button"
                disabled={busy || !canPin}
                onClick={() => onTogglePin(def.id)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 whitespace-nowrap ${
                  item.isPinned
                    ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                {item.isPinned ? 'Odepnij' : `Przypnij`}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggleFavorite(def.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 whitespace-nowrap ${
                item.isFavorite
                  ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
              {item.isFavorite ? 'Ulubiona' : 'Do ulubionych'}
            </button>
            {unlocked && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onTogglePublic(def.id)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 whitespace-nowrap ${
                  !item.isPublic
                    ? 'border-slate-400 bg-slate-200/70 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {item.isPublic ? 'Publiczna' : 'Ukryta'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
