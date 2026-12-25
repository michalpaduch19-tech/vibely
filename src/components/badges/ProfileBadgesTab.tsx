import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Heart,
  History,
  Lock,
  Pin,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  evaluateMyBadgesApi,
  fetchUserBadgesApi,
  updateBadgePreferencesApi,
} from '../../services/badges/badgesApi';
import {
  BADGE_CATEGORY_META,
  BADGE_RARITY_META,
  MAX_PINNED_BADGES,
  type BadgeCategory,
  type BadgeCollectionId,
  type BadgeDefinition,
  type BadgeRarity,
  type UserBadgeViewItem,
  type UserVibeBadgesPayload,
} from '../../types/badges';
import { useToast } from '../../context/ToastContext';
import { BadgeDetailModal } from './BadgeDetailModal';
import { BadgeGlyph, BadgeMedallion } from './BadgeVisuals';

interface ProfileBadgesTabProps {
  profileUid: string;
  isOwner: boolean;
  initialCollectionFilter?: BadgeCollectionId | null;
  onBadgesUnlocked?: (badges: BadgeDefinition[], context: {
    pinnedCount: number;
    onPin: (id: string) => void;
    onViewCollection: (colId: string) => void;
    onMute: () => void;
  }) => void;
  onPinnedChange?: (pinnedIds: string[]) => void;
}

type StatusFilter = 'all' | 'unlocked' | 'in_progress' | 'locked' | 'favorites';

const RARITY_ORDER: BadgeRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

const CATEGORY_ORDER: BadgeCategory[] = [
  'activity',
  'creativity',
  'community',
  'explorer',
  'mastery',
  'special',
  'secret',
  'seasonal',
];

export function ProfileBadgesTab({
  profileUid,
  isOwner,
  initialCollectionFilter = null,
  onBadgesUnlocked,
  onPinnedChange,
}: ProfileBadgesTabProps) {
  const { showToast } = useToast();
  const [data, setData] = useState<UserVibeBadgesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [subView, setSubView] = useState<'grid' | 'collections' | 'history'>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<BadgeCategory | 'all'>('all');
  const [rarityFilter, setRarityFilter] = useState<BadgeRarity | 'all'>('all');
  const [collectionFilter, setCollectionFilter] = useState<BadgeCollectionId | 'all'>(
    initialCollectionFilter || 'all',
  );
  const [selectedBadge, setSelectedBadge] = useState<UserBadgeViewItem | null>(null);

  useEffect(() => {
    if (initialCollectionFilter) {
      setCollectionFilter(initialCollectionFilter);
      setSubView('grid');
    }
  }, [initialCollectionFilter]);

  const loadBadges = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchUserBadgesApi(profileUid);
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się pobrać odznak.');
    } finally {
      setLoading(false);
    }
  }, [profileUid]);

  useEffect(() => {
    void loadBadges();
  }, [loadBadges]);

  const handleTogglePin = useCallback(
    async (badgeId: string) => {
      if (!data || !isOwner) return;
      const current = data.pinnedBadgeIds;
      const exists = current.includes(badgeId);
      if (!exists && current.length >= MAX_PINNED_BADGES) {
        showToast({
          title: `Możesz przypiąć maksymalnie ${MAX_PINNED_BADGES} odznak.`,
          variant: 'warning',
        });
        return;
      }
      const nextPinned = exists ? current.filter((id) => id !== badgeId) : [...current, badgeId];
      setSavingPrefs(true);
      try {
        await updateBadgePreferencesApi({ pinnedBadgeIds: nextPinned });
        setData((prev) =>
          prev
            ? {
                ...prev,
                pinnedBadgeIds: nextPinned,
                badges: prev.badges.map((b) => ({
                  ...b,
                  isPinned: nextPinned.includes(b.definition.id),
                })),
              }
            : prev,
        );
        setSelectedBadge((prev) =>
          prev && prev.definition.id === badgeId ? { ...prev, isPinned: !exists } : prev,
        );
        onPinnedChange?.(nextPinned);
        showToast({
          title: exists ? 'Odpięto odznakę z profilu.' : 'Przypięto odznakę do profilu!',
          variant: 'success',
        });
      } catch (err) {
        showToast({
          title: err instanceof Error ? err.message : 'Nie udało się zapisać przypięcia.',
          variant: 'error',
        });
      } finally {
        setSavingPrefs(false);
      }
    },
    [data, isOwner, onPinnedChange, showToast],
  );

  const handleToggleFavorite = useCallback(
    async (badgeId: string) => {
      if (!data || !isOwner) return;
      const current = data.favoriteBadgeIds;
      const exists = current.includes(badgeId);
      const nextFav = exists ? current.filter((id) => id !== badgeId) : [...current, badgeId];
      setSavingPrefs(true);
      try {
        await updateBadgePreferencesApi({ favoriteBadgeIds: nextFav });
        setData((prev) =>
          prev
            ? {
                ...prev,
                favoriteBadgeIds: nextFav,
                badges: prev.badges.map((b) => ({
                  ...b,
                  isFavorite: nextFav.includes(b.definition.id),
                })),
              }
            : prev,
        );
        setSelectedBadge((prev) =>
          prev && prev.definition.id === badgeId ? { ...prev, isFavorite: !exists } : prev,
        );
      } catch (err) {
        showToast({
          title: err instanceof Error ? err.message : 'Nie udało się zaktualizować ulubionych.',
          variant: 'error',
        });
      } finally {
        setSavingPrefs(false);
      }
    },
    [data, isOwner, showToast],
  );

  const handleTogglePublic = useCallback(
    async (badgeId: string) => {
      if (!data || !isOwner) return;
      const current = data.hiddenBadgeIds;
      const isHidden = current.includes(badgeId);
      const nextHidden = isHidden ? current.filter((id) => id !== badgeId) : [...current, badgeId];
      setSavingPrefs(true);
      try {
        await updateBadgePreferencesApi({ hiddenBadgeIds: nextHidden });
        setData((prev) =>
          prev
            ? {
                ...prev,
                hiddenBadgeIds: nextHidden,
                badges: prev.badges.map((b) => ({
                  ...b,
                  isPublic: !nextHidden.includes(b.definition.id),
                })),
              }
            : prev,
        );
        setSelectedBadge((prev) =>
          prev && prev.definition.id === badgeId ? { ...prev, isPublic: isHidden } : prev,
        );
      } catch (err) {
        showToast({
          title: err instanceof Error ? err.message : 'Nie udało się zmienić widoczności.',
          variant: 'error',
        });
      } finally {
        setSavingPrefs(false);
      }
    },
    [data, isOwner, showToast],
  );

  const handleToggleMute = useCallback(async () => {
    if (!data || !isOwner) return;
    const nextMuted = !data.mutedNotifications;
    setSavingPrefs(true);
    try {
      await updateBadgePreferencesApi({ mutedNotifications: nextMuted });
      setData((prev) => (prev ? { ...prev, mutedNotifications: nextMuted } : prev));
      showToast({
        title: nextMuted
          ? 'Wyciszono powiadomienia o nowych odznakach.'
          : 'Włączono powiadomienia o nowych odznakach.',
        variant: 'info',
      });
    } catch {
      showToast({ title: 'Nie udało się zapisać ustawienia.', variant: 'error' });
    } finally {
      setSavingPrefs(false);
    }
  }, [data, isOwner, showToast]);

  const handleEvaluate = useCallback(async () => {
    if (!isOwner || evaluating) return;
    setEvaluating(true);
    try {
      const payload = await evaluateMyBadgesApi();
      setData(payload);
      onPinnedChange?.(payload.pinnedBadgeIds);
      const unlockedNew = payload.newlyUnlocked || [];
      if (unlockedNew.length > 0) {
        if (!payload.mutedNotifications && onBadgesUnlocked) {
          onBadgesUnlocked(unlockedNew, {
            pinnedCount: payload.pinnedBadgeIds.length,
            onPin: (id) => {
              void handleTogglePin(id);
            },
            onViewCollection: (colId) => {
              setCollectionFilter(colId as BadgeCollectionId);
              setSubView('grid');
            },
            onMute: () => {
              void handleToggleMute();
            },
          });
        } else {
          showToast({
            title: `Odblokowano ${unlockedNew.length} nowe odznaki!`,
            variant: 'success',
          });
        }
      } else {
        showToast({
          title: 'Postęp zaktualizowany — brak nowych odznak w tej chwili.',
          variant: 'info',
        });
      }
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Nie udało się sprawdzić postępu odznak.',
        variant: 'error',
      });
    } finally {
      setEvaluating(false);
    }
  }, [evaluating, handleToggleMute, handleTogglePin, isOwner, onBadgesUnlocked, onPinnedChange, showToast]);

  const collectionsMap = useMemo(() => {
    const map = new Map<string, NonNullable<UserVibeBadgesPayload['collections']>[number]['collection']>();
    for (const c of data?.collections || []) {
      map.set(c.collection.id, c.collection);
    }
    return map;
  }, [data]);

  const pinnedItems = useMemo(() => {
    if (!data) return [];
    const byId = new Map(data.badges.map((b) => [b.definition.id, b]));
    return data.pinnedBadgeIds
      .map((id) => byId.get(id))
      .filter((x): x is UserBadgeViewItem => Boolean(x));
  }, [data]);

  const filteredBadges = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.badges
      .filter((item) => {
        if (statusFilter === 'unlocked' && item.status !== 'unlocked') return false;
        if (statusFilter === 'in_progress' && item.status !== 'in_progress') return false;
        if (statusFilter === 'locked' && item.status !== 'locked') return false;
        if (statusFilter === 'favorites' && !item.isFavorite) return false;
        if (categoryFilter !== 'all' && item.definition.category !== categoryFilter) return false;
        if (rarityFilter !== 'all' && item.definition.rarity !== rarityFilter) return false;
        if (collectionFilter !== 'all' && item.definition.collectionId !== collectionFilter) return false;
        if (q) {
          const hay = `${item.definition.name} ${item.definition.description} ${item.definition.conditionLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Unlocked first, then in_progress, then higher rarity
        const rank = (s: UserBadgeViewItem['status']) => (s === 'unlocked' ? 0 : s === 'in_progress' ? 1 : 2);
        const diff = rank(a.status) - rank(b.status);
        if (diff !== 0) return diff;
        if (a.status === 'in_progress' && b.percent !== a.percent) return b.percent - a.percent;
        const rDiff =
          BADGE_RARITY_META[b.definition.rarity].order - BADGE_RARITY_META[a.definition.rarity].order;
        if (rDiff !== 0) return rDiff;
        return a.definition.name.localeCompare(b.definition.name, 'pl');
      });
  }, [categoryFilter, collectionFilter, data, rarityFilter, search, statusFilter]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-3xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 p-8 text-center">
        <Trophy className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <p className="text-sm text-slate-600 dark:text-slate-300">{error || 'Brak danych o odznakach.'}</p>
        <button
          type="button"
          onClick={() => void loadBadges()}
          className="mt-4 px-4 py-2 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-500"
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  const { summary } = data;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#121829]/90 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-violet-500" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                VibeBadges 2.0
              </h3>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {summary.unlockedCount} z {summary.totalCount} odznak · {summary.completionPercent}% ukończenia ·{' '}
              <span className="font-semibold text-violet-600 dark:text-violet-400">
                {summary.masteryScore.toLocaleString('pl-PL')} pkt mistrzostwa
              </span>
            </p>
          </div>

          {isOwner && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleToggleMute()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                title={data.mutedNotifications ? 'Włącz powiadomienia o odznakach' : 'Wycisz powiadomienia'}
              >
                {data.mutedNotifications ? (
                  <>
                    <BellOff className="w-3.5 h-3.5 text-slate-400" />
                    Wyciszone
                  </>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5 text-violet-500" />
                    Powiadomienia
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={evaluating}
                onClick={() => void handleEvaluate()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
                {evaluating ? 'Sprawdzam...' : 'Sprawdź postęp'}
              </button>
            </div>
          )}
        </div>

        {/* Completion Bar */}
        <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 transition-all duration-700"
            style={{ width: `${summary.completionPercent}%` }}
          />
        </div>

        {/* Rarity Breakdown */}
        <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2">
          {RARITY_ORDER.map((r) => {
            const meta = BADGE_RARITY_META[r];
            const stat = summary.byRarity[r];
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setSubView('grid');
                  setRarityFilter((prev) => (prev === r ? 'all' : r));
                }}
                className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  rarityFilter === r
                    ? `${meta.borderClass} ${meta.bgClass}`
                    : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className={`text-[11px] font-semibold ${meta.textClass}`}>{meta.label}</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {stat.unlocked}
                  <span className="text-slate-400 font-normal">/{stat.total}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pinned Showcase (up to 6 badges) */}
      {pinnedItems.length > 0 && (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#121829]/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Pin className="w-4 h-4 text-violet-500" />
              Przypięte na profilu ({pinnedItems.length}/{MAX_PINNED_BADGES})
            </h4>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {pinnedItems.map((item) => (
              <button
                key={item.definition.id}
                type="button"
                onClick={() => setSelectedBadge(item)}
                className="flex flex-col items-center text-center gap-2 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 hover:border-violet-400/60 transition-colors"
              >
                <BadgeMedallion
                  icon={item.definition.icon}
                  rarity={item.definition.rarity}
                  unlocked
                  tier={item.definition.tier}
                  size="md"
                />
                <span className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                  {item.definition.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recently Unlocked Strip */}
      {data.recentlyUnlocked.length > 0 && (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#121829]/90 p-5">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 mb-3">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Ostatnio odblokowane
          </h4>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {data.recentlyUnlocked.map((item) => (
              <button
                key={item.definition.id}
                type="button"
                onClick={() => setSelectedBadge(item)}
                className="shrink-0 flex items-center gap-2.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 hover:border-violet-400/60 transition-colors text-left"
              >
                <BadgeMedallion
                  icon={item.definition.icon}
                  rarity={item.definition.rarity}
                  unlocked
                  tier={item.definition.tier}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">
                    {item.definition.name}
                  </div>
                  <div className={`text-[10px] font-medium ${BADGE_RARITY_META[item.definition.rarity].textClass}`}>
                    {BADGE_RARITY_META[item.definition.rarity].label}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubView('grid')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subView === 'grid'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
              : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Wszystkie odznaki ({data.badges.length})
        </button>
        <button
          type="button"
          onClick={() => setSubView('collections')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            subView === 'collections'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
              : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Kolekcje ({data.collections.length})
        </button>
        {isOwner && (
          <button
            type="button"
            onClick={() => setSubView('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subView === 'history'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            Historia ({data.history.length})
          </button>
        )}
      </div>

      {/* COLLECTIONS VIEW (9 Thematic Collections) */}
      {subView === 'collections' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.collections.map(({ collection, unlockedCount, totalCount, percent, isCompleted }) => (
            <button
              key={collection.id}
              type="button"
              onClick={() => {
                setCollectionFilter(collection.id);
                setSubView('grid');
              }}
              className="group relative rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#121829]/90 p-5 text-left overflow-hidden hover:border-violet-400/70 transition-colors"
            >
              <div
                className="pointer-events-none absolute -top-14 -right-14 w-36 h-36 rounded-full blur-2xl opacity-25 group-hover:opacity-40 transition-opacity"
                style={{
                  background: `linear-gradient(135deg, ${collection.accentFrom}, ${collection.accentTo})`,
                }}
              />
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${collection.accentFrom}, ${collection.accentTo})`,
                    }}
                  >
                    <BadgeGlyph name={collection.icon} className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 100%
                      </span>
                    ) : (
                      `${percent}%`
                    )}
                  </span>
                </div>
                <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  {collection.name}
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[32px]">
                  {collection.description}
                </p>
                <div className="mt-3.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${percent}%`,
                      background: `linear-gradient(90deg, ${collection.accentFrom}, ${collection.accentTo})`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {unlockedCount} / {totalCount} zdobytych
                  </span>
                  {collection.isSeasonal && <span>Sezonowa</span>}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* HISTORY VIEW */}
      {subView === 'history' && isOwner && (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#121829]/90 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {data.history.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Brak zapisanej historii odblokowań. Kliknij „Sprawdź postęp”, aby przeliczyć swoje osiągnięcia.
            </div>
          ) : (
            data.history.map((entry) => {
              const meta = BADGE_RARITY_META[entry.rarity];
              return (
                <div key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {entry.badgeName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className={meta.textClass}>{meta.label}</span> ·{' '}
                      {BADGE_CATEGORY_META[entry.category]?.label || entry.category}
                      {entry.source === 'manual' && entry.reason ? ` · ${entry.reason}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0 text-xs text-slate-400 tabular-nums inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(entry.unlockedAt).toLocaleDateString('pl-PL')}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* GRID VIEW WITH FILTERS */}
      {subView === 'grid' && (
        <div className="space-y-4">
          {/* Search & Controls */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj odznaki po nazwie lub warunku..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-violet-500"
            >
              <option value="all">Status: Wszystkie</option>
              <option value="unlocked">Zdobyte</option>
              {isOwner && <option value="in_progress">W trakcie</option>}
              {isOwner && <option value="locked">Zablokowane</option>}
              {isOwner && <option value="favorites">Ulubione</option>}
            </select>

            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as BadgeRarity | 'all')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-violet-500"
            >
              <option value="all">Rzadkość: Wszystkie</option>
              {RARITY_ORDER.map((r) => (
                <option key={r} value={r}>
                  {BADGE_RARITY_META[r].label}
                </option>
              ))}
            </select>
          </div>

          {/* Active Collection Chip */}
          {collectionFilter !== 'all' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Kolekcja:</span>
              <button
                type="button"
                onClick={() => setCollectionFilter('all')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-semibold hover:bg-violet-500/25"
              >
                {collectionsMap.get(collectionFilter)?.name || collectionFilter}
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'all'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              Wszystkie
            </button>
            {CATEGORY_ORDER.map((cat) => {
              const catMeta = BADGE_CATEGORY_META[cat];
              const stat = summary.byCategory[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    categoryFilter === cat
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {catMeta.shortLabel} ({stat.unlocked}/{stat.total})
                </button>
              );
            })}
          </div>

          {/* Badges Grid */}
          {filteredBadges.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
              <Lock className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Brak odznak pasujących do wybranych filtrów.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredBadges.map((item) => {
                const { definition: def, status, percent, progress, target } = item;
                const unlocked = status === 'unlocked';
                const meta = BADGE_RARITY_META[def.rarity];

                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setSelectedBadge(item)}
                    className={`group relative rounded-2xl border p-4 text-left transition-all ${
                      unlocked
                        ? `bg-white dark:bg-[#141b2d] ${meta.borderClass} hover:shadow-md`
                        : 'bg-slate-50/80 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <BadgeMedallion
                        icon={def.icon}
                        rarity={def.rarity}
                        unlocked={unlocked}
                        tier={def.tier}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${meta.textClass}`}>
                            {meta.label}
                          </span>
                          <div className="flex items-center gap-1 text-slate-400">
                            {item.isPinned && <Pin className="w-3 h-3 text-violet-500" />}
                            {item.isFavorite && <Heart className="w-3 h-3 text-rose-500 fill-current" />}
                          </div>
                        </div>
                        <h5 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                          {def.name}
                        </h5>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 min-h-[32px]">
                          {def.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                        <span className="truncate pr-2">{def.conditionLabel}</span>
                        <span className="shrink-0 font-semibold">
                          {def.isSecret && !unlocked
                            ? '???'
                            : unlocked
                              ? 'Zdobyta'
                              : `${progress.toLocaleString('pl-PL')}/${target.toLocaleString('pl-PL')}`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            unlocked ? meta.barClass : 'bg-slate-400/70 dark:bg-slate-600'
                          }`}
                          style={{ width: `${unlocked ? 100 : percent}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      <BadgeDetailModal
        item={selectedBadge}
        collection={selectedBadge ? collectionsMap.get(selectedBadge.definition.collectionId) : undefined}
        isOwner={isOwner}
        pinnedCount={data.pinnedBadgeIds.length}
        busy={savingPrefs}
        onClose={() => setSelectedBadge(null)}
        onTogglePin={(id) => void handleTogglePin(id)}
        onToggleFavorite={(id) => void handleToggleFavorite(id)}
        onTogglePublic={(id) => void handleTogglePublic(id)}
        onFilterCollection={(colId) => {
          setCollectionFilter(colId as BadgeCollectionId);
          setSubView('grid');
        }}
      />
    </div>
  );
}
