import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Edit3,
  Gift,
  History,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import {
  createAdminBadgeApi,
  fetchAdminBadgesOverviewApi,
  fetchBadgesCatalogApi,
  manualGrantBadgeApi,
  resolveSuspiciousFlagApi,
  toggleAdminCollectionApi,
  updateAdminBadgeApi,
} from '../../services/badges/badgesApi';
import {
  BADGE_CATEGORY_META,
  BADGE_RARITY_META,
  type BadgeAdminOverview,
  type BadgeCategory,
  type BadgeCollectionId,
  type BadgeDefinition,
  type BadgeMetricKey,
  type BadgeRarity,
} from '../../types/badges';
import { useToast } from '../../context/ToastContext';
import { BADGE_ICON_OPTIONS, BadgeMedallion } from '../badges/BadgeVisuals';

const METRIC_OPTIONS: Array<{ key: BadgeMetricKey; label: string }> = [
  { key: 'manual_only', label: 'Tylko ręczne przyznanie (admin)' },
  { key: 'messages_sent', label: 'Wysłane wiadomości (bez spamu)' },
  { key: 'posts_created', label: 'Utworzone posty' },
  { key: 'clips_created', label: 'Rolek VibeClips' },
  { key: 'moments_created', label: 'VibeMoments' },
  { key: 'comments_written', label: 'Komentarze pod postami' },
  { key: 'likes_given', label: 'Polubienia innych twórców' },
  { key: 'followers_count', label: 'Obserwujący' },
  { key: 'total_likes_received', label: 'Otrzymane polubienia' },
  { key: 'circles_joined', label: 'Dołączone kręgi VibeCircle' },
  { key: 'circles_founded', label: 'Założone kręgi VibeCircle' },
  { key: 'circle_posts_created', label: 'Posty w VibeCircle' },
  { key: 'circle_messages_sent', label: 'Wiadomości w kanałach' },
  { key: 'circle_events_created', label: 'Wydarzenia w kręgach' },
  { key: 'circle_poll_votes_cast', label: 'Głosy w ankietach' },
  { key: 'circle_tasks_completed', label: 'Ukończone zadania' },
  { key: 'active_days_total', label: 'Aktywne dni (łącznie)' },
  { key: 'account_age_days', label: 'Staż konta (dni)' },
  { key: 'unlocked_badges_count', label: 'Zdobyte odznaki' },
  { key: 'seasonal_winter_actions', label: 'Akcje zimowe' },
  { key: 'seasonal_spring_actions', label: 'Akcje wiosenne' },
  { key: 'seasonal_summer_actions', label: 'Akcje letnie' },
  { key: 'seasonal_autumn_actions', label: 'Akcje jesienne' },
  { key: 'seasonal_creator_event', label: 'Publikacje w 1 miesiącu (event)' },
];

type SubTab = 'catalog' | 'collections' | 'grant' | 'audit' | 'suspicious';

export function AdminBadgesPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<SubTab>('catalog');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<BadgeAdminOverview | null>(null);
  const [catalog, setCatalog] = useState<BadgeDefinition[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<BadgeCategory | 'all'>('all');
  const [busy, setBusy] = useState(false);

  // Create / Edit modal state
  const [editing, setEditing] = useState<BadgeDefinition | 'new' | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCond, setFormCond] = useState('');
  const [formIcon, setFormIcon] = useState('Award');
  const [formCategory, setFormCategory] = useState<BadgeCategory>('special');
  const [formRarity, setFormRarity] = useState<BadgeRarity>('rare');
  const [formCollection, setFormCollection] = useState<BadgeCollectionId>('anniversary_collection');
  const [formMetric, setFormMetric] = useState<BadgeMetricKey>('manual_only');
  const [formTarget, setFormTarget] = useState(1);
  const [formSeasonal, setFormSeasonal] = useState(false);
  const [formSecret, setFormSecret] = useState(false);

  // Manual grant state
  const [grantUid, setGrantUid] = useState('');
  const [grantBadgeId, setGrantBadgeId] = useState('spec_ambassador');
  const [grantReason, setGrantReason] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, cat] = await Promise.all([
        fetchAdminBadgesOverviewApi(),
        fetchBadgesCatalogApi(),
      ]);
      setOverview(ov);
      setCatalog(cat.badges);
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Nie udało się załadować panelu odznak.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openEditor = (badge: BadgeDefinition | 'new') => {
    setEditing(badge);
    if (badge === 'new') {
      setFormName('');
      setFormDesc('');
      setFormCond('');
      setFormIcon('Award');
      setFormCategory('special');
      setFormRarity('rare');
      setFormCollection('anniversary_collection');
      setFormMetric('manual_only');
      setFormTarget(1);
      setFormSeasonal(false);
      setFormSecret(false);
    } else {
      setFormName(badge.name);
      setFormDesc(badge.description);
      setFormCond(badge.conditionLabel);
      setFormIcon(badge.icon);
      setFormCategory(badge.category);
      setFormRarity(badge.rarity);
      setFormCollection(badge.collectionId);
      setFormMetric(badge.metricKey);
      setFormTarget(badge.target);
      setFormSeasonal(Boolean(badge.isSeasonal));
      setFormSecret(Boolean(badge.isSecret));
    }
  };

  const handleSaveBadge = async () => {
    if (!formName.trim()) {
      showToast({ title: 'Podaj nazwę odznaki.', variant: 'warning' });
      return;
    }
    setBusy(true);
    try {
      if (editing === 'new') {
        await createAdminBadgeApi({
          name: formName.trim(),
          description: formDesc.trim(),
          conditionLabel: formCond.trim(),
          icon: formIcon,
          category: formCategory,
          rarity: formRarity,
          collectionId: formCollection,
          metricKey: formMetric,
          target: formTarget,
          isSeasonal: formSeasonal,
          isSecret: formSecret,
          isActive: true,
        });
        showToast({ title: 'Utworzono nową odznakę!', variant: 'success' });
      } else if (editing) {
        await updateAdminBadgeApi(editing.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          conditionLabel: formCond.trim(),
          icon: formIcon,
          category: formCategory,
          rarity: formRarity,
          collectionId: formCollection,
          metricKey: formMetric,
          target: formTarget,
          isSeasonal: formSeasonal,
          isSecret: formSecret,
        });
        showToast({ title: 'Zaktualizowano odznakę!', variant: 'success' });
      }
      setEditing(null);
      await loadAll();
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Błąd zapisu odznaki.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBadgeActive = async (badge: BadgeDefinition) => {
    setBusy(true);
    try {
      await updateAdminBadgeApi(badge.id, { isActive: badge.isActive === false });
      showToast({
        title: badge.isActive === false ? 'Włączono odznakę.' : 'Wyłączono odznakę.',
        variant: 'info',
      });
      await loadAll();
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Nie udało się zmienić statusu.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCollection = async (id: string, currentlyActive: boolean) => {
    setBusy(true);
    try {
      await toggleAdminCollectionApi(id, !currentlyActive);
      showToast({
        title: !currentlyActive ? 'Włączono kolekcję.' : 'Wyłączono kolekcję.',
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Błąd aktualizacji kolekcji.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleManualGrant = async () => {
    if (!grantUid.trim() || grantReason.trim().length < 5) {
      showToast({
        title: 'Podaj UID użytkownika oraz powód (min. 5 znaków).',
        variant: 'warning',
      });
      return;
    }
    setBusy(true);
    try {
      await manualGrantBadgeApi({
        targetUid: grantUid.trim(),
        badgeId: grantBadgeId,
        reason: grantReason.trim(),
      });
      showToast({ title: 'Przyznano odznakę i zapisano w dzienniku audytu!', variant: 'success' });
      setGrantUid('');
      setGrantReason('');
      await loadAll();
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : 'Nie udało się przyznać odznaki.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResolveFlag = async (flagId: string) => {
    setBusy(true);
    try {
      await resolveSuspiciousFlagApi(flagId);
      showToast({ title: 'Oznaczono alert jako sprawdzony.', variant: 'success' });
      await loadAll();
    } catch {
      showToast({ title: 'Nie udało się zamknąć alertu.', variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((b) => {
      if (catFilter !== 'all' && b.category !== catFilter) return false;
      if (q) {
        const hay = `${b.id} ${b.name} ${b.description} ${b.metricKey}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catFilter, catalog, search]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  const openFlags = (overview?.suspiciousFlags || []).filter((f) => !f.resolved).length;

  return (
    <div className="space-y-5">
      {/* Header + Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Award className="w-5 h-5 text-violet-500" />
            Zarządzanie VibeBadges 2.0
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Katalog odznak, kolekcje, sezonowe wydarzenia, ręczne wyróżnienia i monitoring nadużyć.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Odśwież
          </button>
          <button
            type="button"
            onClick={() => openEditor('new')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-500 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Nowa odznaka
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Wszystkie odznaki</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview?.totalCatalogBadges ?? catalog.length}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
            {overview?.activeBadges ?? 0} aktywnych · {overview?.customBadges ?? 0} własnych
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kolekcje</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview?.collections.length ?? 9}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {overview?.seasonalBadges ?? 0} sezonowych
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Przeliczonych profili</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview?.totalUsersEvaluated ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Ocena tylko z realnych zdarzeń</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Alerty manipulacji</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${openFlags > 0 ? 'text-amber-500' : 'text-slate-900 dark:text-white'}`}>
            {openFlags}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Otwartych zgłoszeń</div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'catalog', label: 'Katalog i warunki', icon: Award },
          { id: 'collections', label: 'Kolekcje', icon: Layers },
          { id: 'grant', label: 'Przyznaj ręcznie', icon: Gift },
          { id: 'audit', label: 'Historia audytu', icon: History },
          { id: 'suspicious', label: `Alerty (${openFlags})`, icon: ShieldAlert },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as SubTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* CATALOG */}
      {subTab === 'catalog' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj po nazwie, ID lub metryce..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as BadgeCategory | 'all')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm"
            >
              <option value="all">Wszystkie kategorie</option>
              {Object.entries(BADGE_CATEGORY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Odznaka</th>
                  <th className="px-4 py-3 font-semibold">Kategoria</th>
                  <th className="px-4 py-3 font-semibold">Rzadkość</th>
                  <th className="px-4 py-3 font-semibold">Warunek</th>
                  <th className="px-4 py-3 font-semibold text-right">Zdobyte</th>
                  <th className="px-4 py-3 font-semibold text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCatalog.slice(0, 80).map((b) => {
                  const meta = BADGE_RARITY_META[b.rarity];
                  const earned = overview?.badgeStats[b.id]?.earnedCount ?? 0;
                  return (
                    <tr key={b.id} className={b.isActive === false ? 'opacity-50' : ''}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <BadgeMedallion icon={b.icon} rarity={b.rarity} unlocked tier={b.tier} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[180px]">
                              {b.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">{b.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {BADGE_CATEGORY_META[b.category]?.label}
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold ${meta.textClass}`}>
                        {meta.label}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                        {b.metricKey} ≥ {b.target}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold tabular-nums">
                        {earned}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditor(b)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-violet-500"
                            title="Edytuj"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleBadgeActive(b)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title={b.isActive === false ? 'Włącz' : 'Wyłącz'}
                          >
                            {b.isActive === false ? (
                              <ToggleLeft className="w-5 h-5 text-slate-400" />
                            ) : (
                              <ToggleRight className="w-5 h-5 text-emerald-500" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredCatalog.length > 80 && (
              <div className="px-4 py-2.5 text-xs text-slate-400 border-t border-slate-100 dark:border-slate-800">
                Wyświetlono 80 z {filteredCatalog.length} odznak — użyj wyszukiwarki, aby zawęzić wyniki.
              </div>
            )}
          </div>
        </div>
      )}

      {/* COLLECTIONS */}
      {subTab === 'collections' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {(overview?.collections || []).map((col) => {
            const active = col.isActive !== false;
            return (
              <div
                key={col.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">{col.name}</h4>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleCollection(col.id, active)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                        active
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-300 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {active ? 'Aktywna' : 'Wyłączona'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    {col.description}
                  </p>
                </div>
                <div className="text-[11px] text-slate-400">
                  ID: <span className="font-mono">{col.id}</span>
                  {col.isSeasonal ? ' · Sezonowa' : ' · Główna'}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MANUAL GRANT */}
      {subTab === 'grant' && (
        <div className="max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-5 space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">
              Ręczne przyznanie wyjątkowej odznaki
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Każde przyznanie wymaga uzasadnienia i trafia do trwałego dziennika audytu.
            </p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                UID użytkownika
              </label>
              <input
                type="text"
                value={grantUid}
                onChange={(e) => setGrantUid(e.target.value)}
                placeholder="np. KOahPBhFD6eAYILjVNsnVS4upaa2"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Odznaka
              </label>
              <select
                value={grantBadgeId}
                onChange={(e) => setGrantBadgeId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {catalog.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({BADGE_RARITY_META[b.rarity].label}) — {b.id}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Powód przyznania (wymagane, min. 5 znaków)
              </label>
              <textarea
                rows={3}
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder="Np. Wyjątkowe wsparcie społeczności podczas wydarzenia wiosennego..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleManualGrant()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-60"
            >
              <Gift className="w-4 h-4" />
              Przyznaj odznakę
            </button>
          </div>
        </div>
      )}

      {/* AUDIT */}
      {subTab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] divide-y divide-slate-100 dark:divide-slate-800">
          {(overview?.auditLogs || []).length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Brak wpisów w historii audytu.</div>
          ) : (
            (overview?.auditLogs || []).map((log) => (
              <div key={log.id} className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {log.details || log.action}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {log.actorName || log.actorId}
                    {log.reason ? ` · Powód: ${log.reason}` : ''}
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                  {log.createdAt ? new Date(log.createdAt).toLocaleString('pl-PL') : ''}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SUSPICIOUS FLAGS */}
      {subTab === 'suspicious' && (
        <div className="space-y-3">
          {(overview?.suspiciousFlags || []).length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a2c] p-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Brak wykrytych prób manipulacji postępem odznak.
              </p>
            </div>
          ) : (
            (overview?.suspiciousFlags || []).map((flag) => (
              <div
                key={flag.id}
                className="rounded-2xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {flag.reason}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      UID: <span className="font-mono">{flag.uid}</span> · Metryka: {flag.metricKey} ·{' '}
                      {flag.detectedAt ? new Date(flag.detectedAt).toLocaleString('pl-PL') : ''}
                    </div>
                  </div>
                </div>
                {flag.resolved ? (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    Sprawdzone
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResolveFlag(flag.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-500 shrink-0"
                  >
                    Oznacz jako sprawdzone
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* CREATE/EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121829] p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {editing === 'new' ? 'Nowa odznaka' : `Edytuj: ${editing.name}`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Nazwa</label>
                <input
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Opis</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Opis warunku (dla użytkownika)</label>
                <input
                  value={formCond}
                  onChange={(e) => setFormCond(e.target.value)}
                  placeholder="np. 25 postów w sezonie"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Kategoria</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as BadgeCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {Object.entries(BADGE_CATEGORY_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Rzadkość</label>
                <select
                  value={formRarity}
                  onChange={(e) => setFormRarity(e.target.value as BadgeRarity)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {Object.entries(BADGE_RARITY_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Kolekcja</label>
                <select
                  value={formCollection}
                  onChange={(e) => setFormCollection(e.target.value as BadgeCollectionId)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {(overview?.collections || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Ikona</label>
                <select
                  value={formIcon}
                  onChange={(e) => setFormIcon(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {BADGE_ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Metryka warunku</label>
                <select
                  value={formMetric}
                  onChange={(e) => setFormMetric(e.target.value as BadgeMetricKey)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {METRIC_OPTIONS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cel liczbowy</label>
                <input
                  type="number"
                  min={1}
                  value={formTarget}
                  onChange={(e) => setFormTarget(Math.max(1, Number(e.target.value || 1)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm tabular-nums"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSeasonal}
                  onChange={(e) => setFormSeasonal(e.target.checked)}
                />
                Odznaka sezonowa
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSecret}
                  onChange={(e) => setFormSecret(e.target.checked)}
                />
                Odznaka sekretna
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveBadge()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-60"
              >
                Zapisz
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
