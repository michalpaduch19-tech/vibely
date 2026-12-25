import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Compass,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  FileText,
  Film,
  Heart,
  Info,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Lock,
  Music,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { CreatorAccountModal } from '../components/creator/CreatorAccountModal';
import { CreatorCalendarSection } from '../components/creator/CreatorCalendarSection';
import {
  CreatorActivityHeatmap,
  CreatorFormatBreakdown,
  CreatorTimelineChart,
} from '../components/creator/CreatorCharts';
import {
  CreatorEditModal,
  type CreatorEditTarget,
} from '../components/creator/CreatorEditModals';
import { CreatorIdeasSection } from '../components/creator/CreatorIdeasSection';
import { CreatorPublicationModal } from '../components/creator/CreatorPublicationModal';
import { MOMENT_BACKDROP_THEMES } from '../components/moments/momentUtils';
import { Avatar } from '../components/ui/Avatar';
import { Button, IconButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/FeedbackStates';
import { Input, Select, Switch } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type {
  ClipDraft,
  ClipPoll,
  CreatorWorkspaceSnapshot,
  VibeItem,
  VibeMoment,
} from '../types/vibe';
import {
  buildImprovementSuggestions,
  buildTimelineSeries,
  computeAudienceActivityHeatmap,
  computeInterestShifts,
  computePeriodSummary,
  escapeCsvCell,
  formatDurationSeconds,
  loadCreatorAccountSettings,
  loadSavedIdeas,
  loadScheduledPublications,
  resolveDateWindows,
  saveCreatorAccountSettings,
  saveSavedIdeas,
  saveScheduledPublications,
  type CreatorAccountSettings,
  type CreatorPeriodKey,
  type CreatorSectionId,
  type MetricDelta,
  type SavedContentIdea,
  type ScheduledPublication,
  type UnifiedCreatorRow,
} from '../utils/creatorDashboard';
import {
  type CreatorViewsConfig,
  getCreatorViewsConfig,
  saveCreatorViewsConfig,
} from '../utils/creatorViewsConfig';
import { formatRelativeTime } from '../utils/formatters';

type ContentTab = 'all' | 'post' | 'clip' | 'moment' | 'draft' | 'scheduled' | 'archived';
type SortOption = 'newest' | 'views' | 'interactions' | 'reach';
type VisibilityFilter = 'all' | 'space' | 'followers' | 'draft' | 'selected';

type DeleteTarget =
  | { kind: 'post' | 'clip'; item: VibeItem }
  | { kind: 'moment'; moment: VibeMoment }
  | { kind: 'draft'; draft: ClipDraft };

const BACKDROP_SWATCH: Record<VibeItem['backdropVariant'], string> = {
  none: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
  'violet-blue': 'linear-gradient(135deg, #6D4AFF 0%, #8CC8FF 100%)',
  'mint-navy': 'linear-gradient(135deg, #0F766E 0%, #6EE7B7 100%)',
  'lavender-mist': 'linear-gradient(135deg, #B8A9FF 0%, #6D4AFF 100%)',
};

const DAY_NAMES_PL = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
const DAY_NAMES_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function renderDelta(delta: MetricDelta, comparePrevious: boolean, maskNumbers: boolean, isPl: boolean, suffix = '') {
  if (!comparePrevious || delta.previous === null) return null;
  if (maskNumbers) {
    return <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">••</span>;
  }
  const diffVal = delta.diff ?? 0;
  const pct = delta.percentChange;
  const isUp = diffVal > 0;
  const isDown = diffVal < 0;
  const tone = isUp
    ? 'text-[#34D399]'
    : isDown
    ? 'text-rose-400'
    : 'text-[var(--vs-ink-muted)]';

  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-mono-tabular ${tone}`}>
      {isUp && <ArrowUpRight className="w-3 h-3" />}
      {isDown && <ArrowDownRight className="w-3 h-3" />}
      <span>
        {pct !== null
          ? `${pct > 0 ? '+' : ''}${pct}%`
          : `${diffVal > 0 ? '+' : ''}${Math.round(diffVal * 10) / 10}${suffix}`}
      </span>
      <span className="text-[var(--vs-ink-muted)] ml-0.5">
        {isPl ? 'vs poprz.' : 'vs prev'}
      </span>
    </span>
  );
}

export function CreatorHubPage() {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();
  const {
    profile,
    activities,
    premiumSubscription,
    loadCreatorWorkspace,
    updatePost,
    updateClipMetadata,
    updateMoment,
    deleteVibe,
    deleteMoment,
    removeClipDraft,
    exportMyData,
    setComposerModalOpen,
  } = useWorkspace();

  const uid = profile?.uid;

  const [snapshot, setSnapshot] = useState<CreatorWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [section, setSection] = useState<CreatorSectionId>('overview');
  const [period, setPeriod] = useState<CreatorPeriodKey>('30d');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(Date.now() - 29 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [comparePrevious, setComparePrevious] = useState(true);

  const [contentTab, setContentTab] = useState<ContentTab>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [maskNumbers, setMaskNumbers] = useState(false);

  const [accountSettings, setAccountSettings] = useState<CreatorAccountSettings>(() =>
    loadCreatorAccountSettings(uid)
  );
  const [viewsConfig, setViewsConfig] = useState<CreatorViewsConfig>(() =>
    getCreatorViewsConfig(uid)
  );
  const [scheduled, setScheduled] = useState<ScheduledPublication[]>(() =>
    loadScheduledPublications(uid)
  );
  const [savedIdeas, setSavedIdeas] = useState<SavedContentIdea[]>(() =>
    loadSavedIdeas(uid)
  );

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [detailRow, setDetailRow] = useState<UnifiedCreatorRow | null>(null);
  const [editTarget, setEditTarget] = useState<CreatorEditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);

  useEffect(() => {
    setAccountSettings(loadCreatorAccountSettings(uid));
    setViewsConfig(getCreatorViewsConfig(uid));
    setScheduled(loadScheduledPublications(uid));
    setSavedIdeas(loadSavedIdeas(uid));
  }, [uid]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistAccountSettings = (next: CreatorAccountSettings) => {
    setAccountSettings(next);
    saveCreatorAccountSettings(uid, next);
  };

  const updateViewsConfig = (patch: Partial<CreatorViewsConfig>) => {
    const next = saveCreatorViewsConfig({ ...viewsConfig, ...patch }, uid);
    setViewsConfig(next);
    showToast({ variant: 'success', title: t.creator.viewsConfigSavedToast });
  };

  const persistScheduled = (next: ScheduledPublication[]) => {
    setScheduled(next);
    saveScheduledPublications(uid, next);
  };

  const persistIdeas = (next: SavedContentIdea[]) => {
    setSavedIdeas(next);
    saveSavedIdeas(uid, next);
  };

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadCreatorWorkspace();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.workspaceLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [loadCreatorWorkspace, t.errors.workspaceLoadFailed]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const pollByClipId = useMemo(() => {
    const map = new Map<string, ClipPoll>();
    (snapshot?.clipPolls ?? []).forEach((poll) => map.set(poll.clipId, poll));
    return map;
  }, [snapshot?.clipPolls]);

  const allRows = useMemo<UnifiedCreatorRow[]>(() => {
    if (!snapshot) return [];
    const list: UnifiedCreatorRow[] = [];

    snapshot.posts.forEach((post) => {
      list.push({
        id: `post:${post.id}`,
        entityId: post.id,
        rowType: post.visibility === 'draft' ? 'draft' : 'post',
        title: post.title?.trim() || t.creator.noTitleFallback,
        excerpt: post.content,
        mood: post.mood,
        hashtags: post.hashtags ?? [],
        visibility: post.visibility,
        likes: post.likesCount ?? 0,
        comments: post.commentsCount ?? 0,
        shares: post.sharesCount ?? 0,
        saves: post.savesCount ?? 0,
        views: post.viewsCount ?? 0,
        pollVotes: 0,
        hasPoll: false,
        durationSeconds: 0,
        hasCaptions: Boolean(post.captions?.trim()),
        createdAt: post.createdAt,
        updatedAt: post.updatedAt || post.createdAt,
        thumbnailUrl: post.mediaPreviewUrl || post.posterUrl,
        backdropCss: BACKDROP_SWATCH[post.backdropVariant || 'violet-blue'],
        rawPost: post,
      });
    });

    snapshot.clips.forEach((clip) => {
      const poll = pollByClipId.get(clip.id);
      list.push({
        id: `clip:${clip.id}`,
        entityId: clip.id,
        rowType: clip.visibility === 'draft' ? 'draft' : 'clip',
        title: clip.title?.trim() || t.creator.noTitleFallback,
        excerpt: clip.content,
        mood: clip.mood,
        hashtags: clip.hashtags ?? [],
        visibility: clip.visibility,
        likes: clip.likesCount ?? 0,
        comments: clip.commentsCount ?? 0,
        shares: clip.sharesCount ?? 0,
        saves: clip.savesCount ?? 0,
        views: clip.viewsCount ?? 0,
        pollVotes: poll?.totalVotes ?? 0,
        hasPoll: Boolean(poll),
        durationSeconds: clip.durationSeconds ?? 0,
        hasCaptions: Boolean(clip.captions?.trim()),
        createdAt: clip.createdAt,
        updatedAt: clip.updatedAt || clip.createdAt,
        thumbnailUrl: clip.posterUrl || clip.mediaPreviewUrl,
        backdropCss: BACKDROP_SWATCH[clip.backdropVariant || 'violet-blue'],
        rawClip: clip,
      });
    });

    snapshot.moments.forEach((moment) => {
      const theme = MOMENT_BACKDROP_THEMES[moment.creativeBg];
      list.push({
        id: `moment:${moment.id}`,
        entityId: moment.id,
        rowType: 'moment',
        title: moment.text.slice(0, 64) || t.creator.typeLabels.moment,
        excerpt: moment.text,
        mood: moment.mood,
        hashtags: [],
        visibility: moment.visibility,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        views: 0,
        pollVotes: 0,
        hasPoll: false,
        durationSeconds: 0,
        hasCaptions: false,
        createdAt: moment.createdAt,
        updatedAt: moment.updatedAt || moment.createdAt,
        thumbnailUrl:
          moment.posterUrl || (moment.mediaKind === 'photo' ? moment.mediaUrl : undefined),
        backdropCss: theme?.swatchBg ?? BACKDROP_SWATCH['violet-blue'],
        rawMoment: moment,
      });
    });

    snapshot.drafts.forEach((draft) => {
      list.push({
        id: `draft:${draft.id}`,
        entityId: draft.id,
        rowType: 'draft',
        title: draft.title?.trim() || (isPl ? 'Wersja robocza ze Studio' : 'Studio draft'),
        excerpt: draft.description?.trim() || `${draft.segments.length} ${isPl ? 'klipów' : 'segments'}`,
        mood: draft.mood,
        hashtags: draft.hashtags ?? [],
        visibility: 'draft',
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        views: 0,
        pollVotes: 0,
        hasPoll: false,
        durationSeconds: draft.segments.reduce(
          (sum, seg) => sum + (seg.durationSeconds || 0),
          0
        ),
        hasCaptions: Boolean(draft.captions?.trim()),
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt || draft.createdAt,
        thumbnailUrl: draft.posterUrl,
        backdropCss: BACKDROP_SWATCH[draft.backdropVariant || 'violet-blue'],
        rawDraft: draft,
      });
    });

    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [isPl, pollByClipId, snapshot, t.creator.noTitleFallback, t.creator.typeLabels.moment]);

  const dateWindows = useMemo(
    () => resolveDateWindows(period, customStart, customEnd, isPl),
    [customEnd, customStart, isPl, period]
  );

  const summary = useMemo(
    () =>
      computePeriodSummary({
        rows: allRows,
        activities,
        followersTotal: profile?.followersCount ?? 0,
        currentWindow: dateWindows.current,
        previousWindow: comparePrevious ? dateWindows.previous : null,
      }),
    [activities, allRows, comparePrevious, dateWindows, profile?.followersCount]
  );

  const timelinePoints = useMemo(
    () =>
      buildTimelineSeries({
        rows: allRows,
        activities,
        currentWindow: dateWindows.current,
        previousWindow: comparePrevious ? dateWindows.previous : null,
        locale: isPl ? 'pl-PL' : 'en-US',
      }),
    [activities, allRows, comparePrevious, dateWindows, isPl]
  );

  const heatmap = useMemo(
    () => computeAudienceActivityHeatmap(activities, allRows),
    [activities, allRows]
  );

  const interestShifts = useMemo(
    () =>
      computeInterestShifts(
        allRows,
        dateWindows.current,
        comparePrevious ? dateWindows.previous : null
      ),
    [allRows, comparePrevious, dateWindows]
  );

  const improvementSuggestions = useMemo(
    () => buildImprovementSuggestions(allRows, isPl),
    [allRows, isPl]
  );

  const topPerforming = useMemo(() => {
    return [...allRows]
      .filter((r) => r.rowType === 'post' || r.rowType === 'clip')
      .sort((a, b) => {
        const ia = a.likes + a.comments + a.shares + a.saves + a.pollVotes;
        const ib = b.likes + b.comments + b.shares + b.saves + b.pollVotes;
        if (ib !== ia) return ib - ia;
        return b.views - a.views;
      })
      .slice(0, 5);
  }, [allRows]);

  const filteredContentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (contentTab === 'post' && !row.rawPost) return false;
      if (contentTab === 'clip' && !row.rawClip) return false;
      if (contentTab === 'moment' && !row.rawMoment) return false;
      if (contentTab === 'draft' && row.rowType !== 'draft') return false;
      if (contentTab === 'archived' || contentTab === 'scheduled') return false;
      if (visibilityFilter !== 'all' && row.visibility !== visibilityFilter) return false;
      if (q) {
        const hay = `${row.title} ${row.excerpt} ${row.hashtags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'views' || sortBy === 'reach') return b.views - a.views;
      if (sortBy === 'interactions') {
        const ia = a.likes + a.comments + a.shares + a.saves + a.pollVotes;
        const ib = b.likes + b.comments + b.shares + b.saves + b.pollVotes;
        return ib - ia;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [allRows, contentTab, searchQuery, sortBy, visibilityFilter]);

  const fmt = (value: number) =>
    maskNumbers ? '•••' : value.toLocaleString(isPl ? 'pl-PL' : 'en-US');

  const accountTypeLabel =
    accountSettings.accountType === 'personal'
      ? isPl
        ? 'Konto osobiste'
        : 'Personal account'
      : accountSettings.accountType === 'professional'
      ? isPl
        ? 'Konto profesjonalne'
        : 'Professional account'
      : isPl
      ? 'Konto twórcy'
      : 'Creator account';

  const handleSavePost = async (postId: string, input: Parameters<typeof updatePost>[1]) => {
    const updated = await updatePost(postId, input);
    setSnapshot((prev) =>
      prev ? { ...prev, posts: prev.posts.map((p) => (p.id === updated.id ? updated : p)) } : prev
    );
    return updated;
  };

  const handleSaveClip = async (clip: VibeItem, input: Parameters<typeof updateClipMetadata>[1]) => {
    const updated = await updateClipMetadata(clip, input);
    setSnapshot((prev) =>
      prev ? { ...prev, clips: prev.clips.map((c) => (c.id === updated.id ? updated : c)) } : prev
    );
    return updated;
  };

  const handleSaveMoment = async (moment: VibeMoment, input: Parameters<typeof updateMoment>[1]) => {
    const updated = await updateMoment(moment, input);
    setSnapshot((prev) =>
      prev ? { ...prev, moments: prev.moments.map((m) => (m.id === updated.id ? updated : m)) } : prev
    );
    return updated;
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === 'post' || deleteTarget.kind === 'clip') {
        await deleteVibe(deleteTarget.item.id);
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                posts: prev.posts.filter((p) => p.id !== deleteTarget.item.id),
                clips: prev.clips.filter((c) => c.id !== deleteTarget.item.id),
              }
            : prev
        );
      } else if (deleteTarget.kind === 'moment') {
        await deleteMoment(deleteTarget.moment);
        setSnapshot((prev) =>
          prev
            ? { ...prev, moments: prev.moments.filter((m) => m.id !== deleteTarget.moment.id) }
            : prev
        );
      } else if (deleteTarget.kind === 'draft') {
        await removeClipDraft(deleteTarget.draft.id);
        setSnapshot((prev) =>
          prev
            ? { ...prev, drafts: prev.drafts.filter((d) => d.id !== deleteTarget.draft.id) }
            : prev
        );
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditForRow = (row: UnifiedCreatorRow) => {
    if (row.rawPost) setEditTarget({ kind: 'post', item: row.rawPost });
    else if (row.rawClip) setEditTarget({ kind: 'clip', item: row.rawClip });
    else if (row.rawMoment) setEditTarget({ kind: 'moment', moment: row.rawMoment });
    else if (row.rawDraft) navigateToPath(`/clips/studio?draftId=${encodeURIComponent(row.rawDraft.id)}`);
  };

  const handleExportCsv = () => {
    const header = [
      'id',
      'type',
      'title',
      'mood',
      'visibility',
      'views',
      'likes',
      'comments',
      'shares',
      'saves',
      'poll_votes',
      'created_at',
    ];
    const rows = allRows.map((row) => [
      escapeCsvCell(row.id),
      escapeCsvCell(row.rowType),
      escapeCsvCell(row.title),
      escapeCsvCell(row.mood),
      escapeCsvCell(row.visibility),
      escapeCsvCell(row.views),
      escapeCsvCell(row.likes),
      escapeCsvCell(row.comments),
      escapeCsvCell(row.shares),
      escapeCsvCell(row.saves),
      escapeCsvCell(row.pollVotes),
      escapeCsvCell(row.createdAt),
    ]);
    const csvContent = `\uFEFF${[header.join(','), ...rows.map((r) => r.join(','))].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vibely-panel-tworcy-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast({ variant: 'success', title: isPl ? 'Pobrano raport CSV' : 'CSV report downloaded' });
  };

  const handleExportJson = async () => {
    setExportingJson(true);
    try {
      const payload = await exportMyData();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vibely-dane-konta-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast({ variant: 'success', title: isPl ? 'Pobrano eksport JSON' : 'JSON export downloaded' });
    } catch (err) {
      showToast({
        variant: 'error',
        title: isPl ? 'Nie udało się wyeksportować danych' : 'Export failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setExportingJson(false);
    }
  };

  const handlePrintReport = () => {
    setReportsModalOpen(false);
    window.setTimeout(() => window.print(), 180);
  };

  const navItems: Array<{ id: CreatorSectionId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: isPl ? 'Przegląd' : 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'analytics', label: isPl ? 'Analityka' : 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'audience', label: isPl ? 'Odbiorcy' : 'Audience', icon: <Users className="w-4 h-4" /> },
    { id: 'content', label: isPl ? 'Treści' : 'Content', icon: <Layers className="w-4 h-4" /> },
    { id: 'calendar', label: isPl ? 'Kalendarz' : 'Calendar', icon: <Calendar className="w-4 h-4" /> },
    { id: 'ideas', label: isPl ? 'Pomysły' : 'Ideas', icon: <Lightbulb className="w-4 h-4" /> },
    { id: 'growth', label: isPl ? 'Rozwój' : 'Growth', icon: <TrendingUp className="w-4 h-4" /> },
  ];

  const creatorTools = [
    { label: 'Studio', desc: isPl ? 'Montaż rolek i napisy' : 'Edit reels & captions', icon: <Film className="w-4 h-4 text-[#6EE7B7]" />, onClick: () => navigateToPath('/clips/studio') },
    { label: isPl ? 'Nowy post' : 'New post', desc: isPl ? 'Publikuj na Home' : 'Publish to Home', icon: <Plus className="w-4 h-4 text-[#B8A9FF]" />, onClick: () => navigateToPath('/create') },
    { label: isPl ? 'Nowa rolka' : 'New reel', desc: isPl ? 'Dodaj film 9:16' : 'Upload 9:16 video', icon: <Sparkles className="w-4 h-4 text-[#38BDF8]" />, onClick: () => navigateToPath('/add-reel') },
    { label: isPl ? 'Relacje' : 'Stories', desc: isPl ? 'Zarządzaj chwilami' : 'Manage stories', icon: <Compass className="w-4 h-4 text-amber-400" />, onClick: () => navigateToPath('/home') },
    { label: isPl ? 'Muzyka' : 'Music', desc: isPl ? 'Biblioteka audio' : 'Audio library', icon: <Music className="w-4 h-4 text-rose-400" />, onClick: () => navigateToPath('/clips/studio?tool=music') },
    { label: isPl ? 'Wersje robocze' : 'Drafts', desc: `${snapshot?.drafts.length ?? 0} ${isPl ? 'zapisanych' : 'saved'}`, icon: <FileText className="w-4 h-4 text-[var(--vs-ink-secondary)]" />, onClick: () => { setSection('content'); setContentTab('draft'); } },
    { label: isPl ? 'Kalendarz' : 'Calendar', desc: `${scheduled.length} ${isPl ? 'zaplanowanych' : 'planned'}`, icon: <Calendar className="w-4 h-4 text-[#A78BFA]" />, onClick: () => setSection('calendar') },
    { label: isPl ? 'Statystyki' : 'Analytics', desc: isPl ? 'Wykresy i trendy' : 'Charts & trends', icon: <BarChart3 className="w-4 h-4 text-[#38BDF8]" />, onClick: () => setSection('analytics') },
    { label: isPl ? 'Ustawienia' : 'Settings', desc: accountTypeLabel, icon: <Settings className="w-4 h-4 text-[var(--vs-ink-secondary)]" />, onClick: () => setAccountModalOpen(true) },
  ];

  const dayNames = isPl ? DAY_NAMES_PL : DAY_NAMES_EN;

  if (loading && !snapshot) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-44" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <Card key={idx} padding="md" className="space-y-3">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-20" />
            </Card>
          ))}
        </div>
        <Card padding="lg">
          <Skeleton className="h-56 w-full" />
        </Card>
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <ErrorState
        title={isPl ? 'Nie udało się załadować panelu twórcy' : 'Could not load Creator Dashboard'}
        message={error}
        onRetry={() => void refreshWorkspace()}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-200">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {isPl
                ? 'Brak połączenia z internetem. Pokazujemy ostatnio pobrane statystyki.'
                : 'Offline mode. Showing last synced analytics.'}
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void refreshWorkspace()}>
            {isPl ? 'Ponów' : 'Retry'}
          </Button>
        </div>
      )}

      {/* Top Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Avatar
            name={profile?.displayName || 'Creator'}
            src={profile?.avatarUrl}
            preset={profile?.avatarPreset}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--vs-ink)]">
                {isPl ? 'Panel twórcy' : 'Creator Dashboard'}
              </h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
                {accountTypeLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)] truncate">
              {profile?.displayName || (isPl ? 'Twórca' : 'Creator')}{' '}
              {profile?.handle ? `· @${profile.handle}` : ''} · {accountSettings.category}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <IconButton
            label={t.common.refresh}
            variant="secondary"
            onClick={() => void refreshWorkspace()}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </IconButton>

          <IconButton
            label={maskNumbers ? (isPl ? 'Pokaż liczby' : 'Show numbers') : (isPl ? 'Ukryj liczby' : 'Mask numbers')}
            variant="secondary"
            onClick={() => setMaskNumbers((prev) => !prev)}
          >
            {maskNumbers ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </IconButton>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() => setReportsModalOpen(true)}
          >
            {isPl ? 'Raport' : 'Export'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Settings className="w-4 h-4" />}
            onClick={() => setAccountModalOpen(true)}
          >
            {isPl ? 'Ustawienia' : 'Settings'}
          </Button>

          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setComposerModalOpen(true)}
          >
            {isPl ? 'Utwórz' : 'Create'}
          </Button>
        </div>
      </header>

      {/* Date Range & Comparison Controls */}
      <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(
            [
              { id: '7d', label: isPl ? '7 dni' : '7d' },
              { id: '30d', label: isPl ? '30 dni' : '30d' },
              { id: '90d', label: isPl ? '90 dni' : '90d' },
              { id: '365d', label: isPl ? '1 rok' : '1y' },
              { id: 'all', label: isPl ? 'Wszystko' : 'All' },
              { id: 'custom', label: isPl ? 'Własny zakres' : 'Custom' },
            ] as Array<{ id: CreatorPeriodKey; label: string }>
          ).map((item) => {
            const active = period === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriod(item.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                    : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {period === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                aria-label={isPl ? 'Data początkowa' : 'Start date'}
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[34px] rounded-lg border border-[var(--vs-border)] bg-[var(--vs-bg)] px-2.5 text-xs text-[var(--vs-ink)]"
              />
              <span className="text-[var(--vs-ink-muted)]">–</span>
              <input
                type="date"
                aria-label={isPl ? 'Data końcowa' : 'End date'}
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[34px] rounded-lg border border-[var(--vs-border)] bg-[var(--vs-bg)] px-2.5 text-xs text-[var(--vs-ink)]"
              />
            </div>
          )}

          {period !== 'all' && (
            <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-ink-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={comparePrevious}
                onChange={(e) => setComparePrevious(e.target.checked)}
                className="accent-[#6D4AFF] rounded"
              />
              <span>{isPl ? 'Porównuj okresy' : 'Compare previous'}</span>
            </label>
          )}
        </div>
      </div>

      {/* Main Responsive Layout: Mobile Horizontal Tabs + Desktop Side Nav */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Horizontal Tabs (Mobile / Tablet) */}
        <nav
          aria-label={isPl ? 'Sekcje panelu twórcy' : 'Creator sections'}
          className="xl:hidden flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(item.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                    : 'bg-[var(--vs-surface)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Left Sidebar Navigation (Desktop) */}
        <aside className="hidden xl:block xl:col-span-2 sticky top-20 space-y-1">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                    : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Section Content */}
        <div className="xl:col-span-10 space-y-5 min-w-0">
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <>
              {accountSettings.showProfileStats && (
                <section className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Łączna liczba obserwujących' : 'Total followers'}
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[var(--vs-ink)]">
                      {fmt(summary.followersTotal)}
                    </p>
                    <p className="text-[11px] text-[var(--vs-ink-muted)]">
                      {isPl ? 'Aktualny stan profilu' : 'Current profile count'}
                    </p>
                  </Card>

                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Nowi obserwujący' : 'New followers'}
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[var(--vs-ink)]">
                      {fmt(summary.newFollowers.current)}
                    </p>
                    {renderDelta(summary.newFollowers, comparePrevious, maskNumbers, isPl)}
                  </Card>

                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Łączna liczba wyświetleń' : 'Total views'}
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[#38BDF8]">
                      {fmt(summary.viewsTotal.current)}
                    </p>
                    {renderDelta(summary.viewsTotal, comparePrevious, maskNumbers, isPl)}
                  </Card>

                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Zasięg publikacji (unikalny)' : 'Unique reach'}
                    </p>
                    <p className="text-sm font-semibold text-[var(--vs-ink-secondary)] pt-1">
                      {isPl ? 'Brak danych' : 'Not tracked yet'}
                    </p>
                    <p className="text-[11px] text-[var(--vs-ink-muted)] leading-snug">
                      {isPl
                        ? 'Odrębny od wyświetleń; zbieranie unikalnych kont w przygotowaniu.'
                        : 'Distinct from views; unique-user tracking pending.'}
                    </p>
                  </Card>

                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Łączna liczba interakcji' : 'Total interactions'}
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[#34D399]">
                      {fmt(summary.interactions.current)}
                    </p>
                    {renderDelta(summary.interactions, comparePrevious, maskNumbers, isPl)}
                  </Card>

                  <Card padding="md" className="space-y-1.5">
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Zaangażowanie odbiorców' : 'Engagement rate'}
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[var(--vs-accent-ink)]">
                      {summary.viewsTotal.current > 0
                        ? maskNumbers
                          ? '••%'
                          : `${summary.engagementRate.current}%`
                        : '—'}
                    </p>
                    {summary.viewsTotal.current > 0
                      ? renderDelta(summary.engagementRate, comparePrevious, maskNumbers, isPl, '%')
                      : (
                        <p className="text-[11px] text-[var(--vs-ink-muted)]">
                          {isPl ? 'Wymaga ≥ 1 wyświetlenia' : 'Needs ≥ 1 view'}
                        </p>
                      )}
                  </Card>
                </section>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8">
                  <CreatorTimelineChart
                    points={timelinePoints}
                    comparePrevious={comparePrevious && period !== 'all'}
                    maskNumbers={maskNumbers}
                    showViewsSeries={viewsConfig.showViewsOnChart}
                  />
                </div>
                <div className="lg:col-span-4">
                  <CreatorFormatBreakdown
                    posts={summary.postsCount}
                    clips={summary.clipsCount}
                    moments={summary.momentsCount}
                    drafts={summary.draftsCount}
                    pollCount={summary.pollCount}
                    pollVotes={summary.pollVotes}
                    maskNumbers={maskNumbers}
                  />
                </div>
              </div>

              {accountSettings.showCreatorTools && (
                <Card padding="lg" className="space-y-4">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Narzędzia twórcy' : 'Creator tools'}
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5">
                    {creatorTools.map((tool) => (
                      <button
                        key={tool.label}
                        type="button"
                        onClick={tool.onClick}
                        className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 hover:border-[var(--vs-border-strong)] p-3 text-left flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center justify-center shrink-0">
                          {tool.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                            {tool.label}
                          </p>
                          <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                            {tool.desc}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </Card>
              )}

              {topPerforming.length > 0 && (
                <Card padding="lg" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                      {isPl ? 'Najlepiej działające publikacje' : 'Top performing content'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('content')}
                      className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                    >
                      {isPl ? 'Zobacz wszystkie' : 'View all'}
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--vs-border)]">
                    {topPerforming.slice(0, 3).map((row) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setDetailRow(row)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--vs-surface-subtle)]/40 rounded-xl px-2 -mx-2 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-11 h-11 rounded-xl overflow-hidden border border-[var(--vs-border)] shrink-0 flex items-center justify-center"
                            style={row.thumbnailUrl ? undefined : { background: row.backdropCss }}
                          >
                            {row.thumbnailUrl ? (
                              <img src={row.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] font-bold uppercase text-white/90">
                                {row.rowType.slice(0, 2)}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                              {row.title}
                            </p>
                            <p className="text-xs text-[var(--vs-ink-muted)] font-mono-tabular">
                              {fmt(row.views)} {isPl ? 'wyśw.' : 'views'} · {fmt(row.likes)} ♥ · {fmt(row.comments)} 💬
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[var(--vs-ink-muted)] shrink-0" />
                      </button>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}

          {/* 2. ANALYTICS */}
          {section === 'analytics' && (
            <div className="space-y-5">
              <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-4 py-3 text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                <Info className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0 mt-0.5" />
                <span>
                  {isPl
                    ? 'Wyświetlenia oznaczają łączną liczbę otwarć i odtworzeń materiałów. Zasięg unikalny, wizyty profilu, utraceni obserwujący oraz czas oglądania per-klatka wymagają dodatkowej telemetrii po stronie serwera — pokazujemy wyłącznie rzeczywiste dane z bazy.'
                    : 'Views represent total opens and plays. Unique reach, profile visits, unfollows, and frame-level watch time require additional server-side telemetry — only verified real metrics are shown here.'}
                </span>
              </div>

              <CreatorTimelineChart
                points={timelinePoints}
                comparePrevious={comparePrevious && period !== 'all'}
                maskNumbers={maskNumbers}
                showViewsSeries={viewsConfig.showViewsOnChart}
                title={isPl ? 'Porównanie wyników w okresie' : 'Period performance comparison'}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Profile Analytics */}
                <Card padding="lg" className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Analityka profilu' : 'Profile analytics'}
                  </h2>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Obserwujący razem' : 'Total followers'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.followersTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Nowi obserwujący' : 'New followers'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.newFollowers.current)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Utraceni obserwujący' : 'Lost followers'}</span>
                      <span className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Brak danych' : 'Not tracked'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Wyświetlenia / wizyty profilu' : 'Profile visits'}</span>
                      <span className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Brak danych' : 'Not tracked'}</span>
                    </div>
                  </div>
                </Card>

                {/* Publications Analytics */}
                <Card padding="lg" className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Analityka publikacji' : 'Publication analytics'}
                  </h2>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Wyświetlenia postów' : 'Post views'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.postViews)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Polubienia' : 'Likes'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.likes.current)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Komentarze' : 'Comments'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.comments.current)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Udostępnienia' : 'Shares'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.shares.current)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Zapisy' : 'Saves'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.saves.current)}</span>
                    </div>
                  </div>
                </Card>

                {/* Reels Analytics */}
                <Card padding="lg" className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Analityka rolek' : 'Reels analytics'}
                  </h2>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Odtworzenia rolek' : 'Reel plays'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.clipViews)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Interakcje z rolkami' : 'Reel interactions'}</span>
                      <span className="font-mono-tabular font-semibold">{fmt(summary.clipInteractions)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Łączna długość rolek' : 'Total reel duration'}</span>
                      <span className="font-mono-tabular font-semibold">{formatDurationSeconds(summary.clipTotalDurationSec)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Rolki z napisami' : 'Reels with captions'}</span>
                      <span className="font-mono-tabular font-semibold">
                        {summary.clipWithCaptionsCount}/{summary.clipsCount}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--vs-ink-secondary)]">{isPl ? 'Czas oglądania / ukończenia' : 'Watch time / completion'}</span>
                      <span className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Brak danych' : 'Not tracked'}</span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* 3. AUDIENCE */}
          {section === 'audience' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Card padding="md" className="space-y-1">
                  <p className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Łączna liczba odbiorców' : 'Total followers'}</p>
                  <p className="font-display text-2xl font-bold font-mono-tabular text-[var(--vs-ink)]">
                    {fmt(summary.followersTotal)}
                  </p>
                </Card>
                <Card padding="md" className="space-y-1">
                  <p className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Nowi odbiorcy (okres)' : 'New followers (period)'}</p>
                  <p className="font-display text-2xl font-bold font-mono-tabular text-[#6EE7B7]">
                    {fmt(summary.newFollowers.current)}
                  </p>
                </Card>
                <Card padding="md" className="space-y-1">
                  <p className="text-xs text-[var(--vs-ink-muted)]">{isPl ? 'Powracający odbiorcy' : 'Returning viewers'}</p>
                  <p className="text-sm font-semibold text-[var(--vs-ink-secondary)] pt-1">
                    {isPl ? 'Brak danych' : 'Not tracked yet'}
                  </p>
                </Card>
              </div>

              <CreatorActivityHeatmap heatmap={heatmap} maskNumbers={maskNumbers} />

              {/* Best Posting Times — ONLY shown when sufficient real data exists */}
              <Card padding="lg" className="space-y-3">
                <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                  {isPl ? 'Rekomendowane okna publikacji' : 'Recommended posting windows'}
                </h2>
                {!heatmap.hasSufficientData ? (
                  <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
                    {isPl
                      ? 'Zbyt mało historycznych danych o aktywności odbiorców, aby uczciwie wskazać najlepsze godziny publikacji. Gdy zbierzesz więcej interakcji, pojawią się tutaj.'
                      : 'There is not enough historical audience activity yet to suggest posting windows. Check back after gathering more real interactions.'}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {heatmap.bestSlots.map((slot, idx) => (
                        <div
                          key={`${slot.dayIndex}-${slot.blockStartHour}`}
                          className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3 space-y-1"
                        >
                          <p className="text-[11px] font-semibold text-[var(--vs-accent-ink)]">
                            #{idx + 1} · {dayNames[slot.dayIndex]}
                          </p>
                          <p className="font-mono-tabular text-base font-bold text-[var(--vs-ink)]">
                            {String(slot.blockStartHour).padStart(2, '0')}:00–
                            {String(slot.blockStartHour + 4).padStart(2, '0')}:00
                          </p>
                          <p className="text-[11px] text-[var(--vs-ink-muted)]">
                            {maskNumbers ? '••%' : `${slot.sharePct}%`} {isPl ? 'historycznych zdarzeń' : 'of past events'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-[var(--vs-ink-muted)]">
                      {isPl
                        ? 'Wskazówki bazują na przeszłej aktywności i nie gwarantują większego zasięgu.'
                        : 'These windows reflect past activity and do not guarantee higher reach.'}
                    </p>
                  </>
                )}
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card padding="lg" className="space-y-3">
                  <h3 className="font-display text-sm font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Najpopularniejsze tematy (hashtagi)' : 'Trending topics (hashtags)'}
                  </h3>
                  {interestShifts.hashtags.length === 0 ? (
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl ? 'Dodaj hashtagi do publikacji, aby śledzić zmiany zainteresowań.' : 'Add hashtags to your posts to track interest shifts.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {interestShifts.hashtags.map((tag) => (
                        <div key={tag.label} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--vs-ink)]">#{tag.label}</span>
                          <span className="font-mono-tabular text-[var(--vs-ink-secondary)]">
                            {fmt(tag.count)}
                            {comparePrevious && tag.diff !== 0 && !maskNumbers && (
                              <span className={tag.diff > 0 ? 'text-[#34D399] ml-1.5' : 'text-rose-400 ml-1.5'}>
                                ({tag.diff > 0 ? `+${tag.diff}` : tag.diff})
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card padding="lg" className="space-y-3">
                  <h3 className="font-display text-sm font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Prywatność i demografia' : 'Privacy & demographics'}
                  </h3>
                  <div className="flex items-start gap-2.5 text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5" />
                    <span>
                      {isPl
                        ? 'Panel nigdy nie ujawnia danych osobowych pojedynczych widzów. Statystyki demograficzne (wiek, płeć, miasta) nie są obecnie zbierane przez aplikację, aby chronić prywatność użytkowników.'
                        : 'This dashboard never reveals individual viewer personal data. Demographic breakdowns (age, gender, city) are not collected by the app to preserve user privacy.'}
                    </span>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* 4. CONTENT MANAGEMENT */}
          {section === 'content' && (
            <Card padding="lg" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--vs-border)]">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Treści' : 'Content'}
                  </h2>
                  <p className="text-xs text-[var(--vs-ink-muted)]">
                    {isPl
                      ? 'Kliknij dowolną publikację, aby zobaczyć jej szczegółowe statystyki.'
                      : 'Click any publication to open its detailed analytics.'}
                  </p>
                </div>
                <Button
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setComposerModalOpen(true)}
                >
                  {isPl ? 'Nowa publikacja' : 'New post'}
                </Button>
              </div>

              {/* Content sub-tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {(
                  [
                    { id: 'all', label: isPl ? 'Wszystkie' : 'All' },
                    { id: 'post', label: isPl ? 'Posty' : 'Posts' },
                    { id: 'clip', label: isPl ? 'Rolki' : 'Reels' },
                    { id: 'moment', label: isPl ? 'Relacje' : 'Stories' },
                    { id: 'draft', label: isPl ? 'Wersje robocze' : 'Drafts' },
                    { id: 'scheduled', label: `${isPl ? 'Zaplanowane' : 'Scheduled'} (${scheduled.length})` },
                    { id: 'archived', label: isPl ? 'Zarchiwizowane' : 'Archived' },
                  ] as Array<{ id: ContentTab; label: string }>
                ).map((item) => {
                  const active = contentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setContentTab(item.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                          : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {contentTab === 'scheduled' ? (
                scheduled.length === 0 ? (
                  <EmptyState
                    icon={<Calendar className="w-6 h-6" />}
                    title={isPl ? 'Brak zaplanowanych publikacji' : 'No scheduled posts'}
                    description={isPl ? 'Dodaj termin publikacji w zakładce Kalendarz.' : 'Add a schedule entry in the Calendar tab.'}
                    actionLabel={isPl ? 'Otwórz kalendarz' : 'Open calendar'}
                    onAction={() => setSection('calendar')}
                  />
                ) : (
                  <div className="divide-y divide-[var(--vs-border)]">
                    {scheduled.map((item) => (
                      <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">{item.title}</p>
                          <p className="text-xs text-[var(--vs-ink-muted)] font-mono-tabular">
                            {new Date(item.scheduledForIso).toLocaleString(isPl ? 'pl-PL' : 'en-US')} · {item.contentType.toUpperCase()}
                          </p>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => setSection('calendar')}>
                          {isPl ? 'Zarządzaj' : 'Manage'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )
              ) : contentTab === 'archived' ? (
                <EmptyState
                  icon={<Lock className="w-6 h-6" />}
                  title={isPl ? 'Brak osobnego archiwum' : 'No separate archive yet'}
                  description={
                    isPl
                      ? 'Aby ukryć publikację bez jej usuwania, zmień jej widoczność na „Wersja robocza”.'
                      : 'To hide a post without deleting it, switch its visibility to Draft.'
                  }
                  actionLabel={isPl ? 'Zobacz wersje robocze' : 'View drafts'}
                  onAction={() => setContentTab('draft')}
                />
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-6">
                      <Input
                        id="creator-search-v2"
                        label=""
                        aria-label={t.creator.searchPlaceholder}
                        placeholder={isPl ? 'Szukaj po tytule, opisie lub hashtagu...' : 'Search title, description, or hashtag...'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        leftIcon={<Search className="w-4 h-4" />}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <Select
                        id="creator-vis-v2"
                        label={isPl ? 'Widoczność' : 'Visibility'}
                        value={visibilityFilter}
                        onChange={(e) => setVisibilityFilter(e.target.value as VisibilityFilter)}
                        options={[
                          { value: 'all', label: isPl ? 'Wszystkie' : 'All' },
                          { value: 'space', label: t.creator.visibilityLabels.space },
                          { value: 'followers', label: t.creator.visibilityLabels.followers },
                          { value: 'selected', label: t.creator.visibilityLabels.selected },
                          { value: 'draft', label: t.creator.visibilityLabels.draft },
                        ]}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <Select
                        id="creator-sort-v2"
                        label={isPl ? 'Sortowanie' : 'Sort by'}
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        options={[
                          { value: 'newest', label: isPl ? 'Najnowsze' : 'Newest' },
                          { value: 'views', label: isPl ? 'Najpopularniejsze (wyśw.)' : 'Most viewed' },
                          { value: 'reach', label: isPl ? 'Największy zasięg' : 'Highest reach (views)' },
                          { value: 'interactions', label: isPl ? 'Najwięcej interakcji' : 'Most interactions' },
                        ]}
                      />
                    </div>
                  </div>

                  {allRows.length === 0 ? (
                    <EmptyState
                      icon={<FileText className="w-6 h-6" />}
                      title={isPl ? 'Nowe konto bez publikacji' : 'No publications yet'}
                      description={isPl ? 'Opublikuj swój pierwszy post lub rolkę, aby rozpocząć zbieranie statystyk.' : 'Publish your first post or reel to start tracking real stats.'}
                      actionLabel={isPl ? 'Utwórz pierwszą treść' : 'Create first post'}
                      onAction={() => setComposerModalOpen(true)}
                    />
                  ) : filteredContentRows.length === 0 ? (
                    <EmptyState
                      icon={<Search className="w-6 h-6" />}
                      title={isPl ? 'Brak wyników dla tych filtrów' : 'No matches found'}
                      description={isPl ? 'Zmień wyszukiwanie lub wyczyść aktywne filtry.' : 'Adjust your search or clear active filters.'}
                      actionLabel={isPl ? 'Wyczyść filtry' : 'Reset filters'}
                      onAction={() => {
                        setContentTab('all');
                        setVisibilityFilter('all');
                        setSearchQuery('');
                      }}
                    />
                  ) : (
                    <div className="divide-y divide-[var(--vs-border)]">
                      {filteredContentRows.map((row) => {
                        const interactions = row.likes + row.comments + row.shares + row.saves + row.pollVotes;
                        return (
                          <div
                            key={row.id}
                            className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => (row.rawDraft ? openEditForRow(row) : setDetailRow(row))}
                              className="flex items-start gap-3 min-w-0 flex-1 text-left hover:opacity-90 cursor-pointer"
                            >
                              <div
                                className="w-12 h-12 rounded-xl overflow-hidden border border-[var(--vs-border)] shrink-0 flex items-center justify-center"
                                style={row.thumbnailUrl ? undefined : { background: row.backdropCss }}
                              >
                                {row.thumbnailUrl ? (
                                  <img src={row.thumbnailUrl} alt={row.title} loading="lazy" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-[11px] font-bold uppercase text-white/90">
                                    {row.rowType.slice(0, 2)}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                                  {row.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--vs-ink-muted)]">
                                  <span className="font-medium text-[var(--vs-accent-ink)]">
                                    {t.creator.typeLabels[row.rowType]}
                                  </span>
                                  <span>·</span>
                                  <span>{formatRelativeTime(row.createdAt, language)}</span>
                                  {(row.rawPost || row.rawClip) && (
                                    <>
                                      <span>·</span>
                                      <span className="font-mono-tabular">
                                        {fmt(row.views)} {isPl ? 'wyśw.' : 'views'} · {fmt(interactions)} {isPl ? 'interakcji' : 'int.'}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              {!row.rawDraft && (
                                <Button size="sm" variant="ghost" onClick={() => setDetailRow(row)}>
                                  {isPl ? 'Statystyki' : 'Stats'}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                                onClick={() => openEditForRow(row)}
                              >
                                {row.rawDraft ? 'Studio' : isPl ? 'Edytuj' : 'Edit'}
                              </Button>
                              <IconButton
                                label={isPl ? 'Usuń' : 'Delete'}
                                variant="ghost"
                                className="text-rose-500 hover:bg-rose-500/10"
                                onClick={() => {
                                  if (row.rawPost) setDeleteTarget({ kind: 'post', item: row.rawPost });
                                  else if (row.rawClip) setDeleteTarget({ kind: 'clip', item: row.rawClip });
                                  else if (row.rawMoment) setDeleteTarget({ kind: 'moment', moment: row.rawMoment });
                                  else if (row.rawDraft) setDeleteTarget({ kind: 'draft', draft: row.rawDraft });
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </IconButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </Card>
          )}

          {/* 5. CALENDAR */}
          {section === 'calendar' && (
            <CreatorCalendarSection
              rows={allRows}
              drafts={snapshot?.drafts ?? []}
              scheduled={scheduled}
              onSaveScheduled={persistScheduled}
            />
          )}

          {/* 6. IDEAS */}
          {section === 'ideas' && (
            <CreatorIdeasSection
              rows={allRows}
              profile={profile}
              savedIdeas={savedIdeas}
              onSaveIdeas={persistIdeas}
            />
          )}

          {/* 7. GROWTH & MONETIZATION */}
          {section === 'growth' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7">
                  <CreatorTimelineChart
                    points={timelinePoints}
                    comparePrevious={comparePrevious && period !== 'all'}
                    maskNumbers={maskNumbers}
                    defaultMetric="newFollowers"
                    title={isPl ? 'Zmiany liczby obserwujących' : 'Follower growth trend'}
                    subtitle={
                      isPl
                        ? 'Oparte na rzeczywistych zdarzeniach obserwowania w wybranym okresie.'
                        : 'Based on real follow events within the selected range.'
                    }
                  />
                </div>
                <div className="lg:col-span-5">
                  <Card padding="lg" className="space-y-3 h-full">
                    <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                      {isPl ? 'Sugestie poprawy jakości' : 'Quality suggestions'}
                    </h2>
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {isPl
                        ? 'Konkretne wskazówki oparte na metadanych Twoich publikacji — bez obietnic gwarantowanego zasięgu.'
                        : 'Actionable metadata checks from your real content — no guaranteed-reach promises.'}
                    </p>
                    <div className="space-y-2.5 pt-1">
                      {improvementSuggestions.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 p-3 space-y-1"
                        >
                          <p className="text-sm font-semibold text-[var(--vs-ink)]">{s.title}</p>
                          <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">{s.detail}</p>
                          {s.actionPath && (
                            <button
                              type="button"
                              onClick={() => navigateToPath(s.actionPath!)}
                              className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer pt-0.5"
                            >
                              {isPl ? 'Przejdź do narzędzia →' : 'Open tool →'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>

              {/* Monetization — Honest status without fake earnings */}
              <Card padding="lg" className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5 text-[var(--vs-accent-ink)]" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                        {isPl ? 'Monetyzacja i współprace' : 'Monetization & partnerships'}
                      </h2>
                      <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed mt-0.5">
                        {isPl
                          ? 'System wypłat dla twórców, kampanii sponsorowanych i subskrypcji autorskich nie jest jeszcze uruchomiony. Nie wyświetlamy fikcyjnych zarobków.'
                          : 'Creator payouts, sponsored campaigns, and fan subscriptions are not live yet. No simulated earnings are displayed.'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigateToPath('/premium')}
                    className="shrink-0"
                  >
                    {premiumSubscription?.status === 'active'
                      ? isPl
                        ? 'Plan Premium aktywny'
                        : 'Premium active'
                      : isPl
                      ? 'Sprawdź Premium'
                      : 'View Premium'}
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Single Publication Analytics Modal */}
      <CreatorPublicationModal
        row={detailRow}
        maskNumbers={maskNumbers}
        onClose={() => setDetailRow(null)}
        onEdit={openEditForRow}
      />

      {/* Edit Post / Clip / Moment Modal */}
      <CreatorEditModal
        target={editTarget}
        isPrivateAccount={profile?.isPrivate}
        onClose={() => setEditTarget(null)}
        onSavePost={handleSavePost}
        onSaveClip={handleSaveClip}
        onSaveMoment={handleSaveMoment}
      />

      {/* Creator Account & Tracking Settings Modal */}
      <CreatorAccountModal
        isOpen={accountModalOpen}
        settings={accountSettings}
        viewsConfig={viewsConfig}
        onClose={() => setAccountModalOpen(false)}
        onSaveSettings={persistAccountSettings}
        onUpdateViewsConfig={updateViewsConfig}
      />

      {/* Export / Reports Modal */}
      <Modal
        isOpen={reportsModalOpen}
        onClose={() => setReportsModalOpen(false)}
        title={isPl ? 'Raporty i eksport danych' : 'Reports & data export'}
        description={
          isPl
            ? `Pobierz rzeczywiste statystyki konta (${dateWindows.current.label}).`
            : `Download verified account analytics (${dateWindows.current.label}).`
        }
        maxWidthClass="md:max-w-md"
        footer={
          <Button variant="ghost" onClick={() => setReportsModalOpen(false)}>
            {isPl ? 'Zamknij' : 'Close'}
          </Button>
        }
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              handleExportCsv();
              setReportsModalOpen(false);
            }}
            className="w-full rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 hover:border-[var(--vs-border-strong)] p-3.5 text-left flex items-center gap-3 cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5 text-[#6EE7B7] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--vs-ink)]">CSV (Excel / Arkusze)</p>
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {isPl ? 'Tabela wszystkich publikacji i rzeczywistych metryk.' : 'Spreadsheet of publications and real metrics.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={exportingJson}
            onClick={() => void handleExportJson()}
            className="w-full rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 hover:border-[var(--vs-border-strong)] p-3.5 text-left flex items-center gap-3 cursor-pointer disabled:opacity-50"
          >
            <FileJson className="w-5 h-5 text-[#38BDF8] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--vs-ink)]">JSON (Pełna kopia konta)</p>
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {isPl ? 'Kompletny eksport Twoich danych z bazy.' : 'Full JSON export of your account data.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="w-full rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 hover:border-[var(--vs-border-strong)] p-3.5 text-left flex items-center gap-3 cursor-pointer"
          >
            <Printer className="w-5 h-5 text-[#B8A9FF] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--vs-ink)]">{isPl ? 'Drukuj / zapisz jako PDF' : 'Print / Save as PDF'}</p>
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {isPl ? 'Wygeneruj raport przez okno drukowania przeglądarki.' : 'Generate a PDF summary via your browser print dialog.'}
              </p>
            </div>
          </button>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        title={t.creator.deleteConfirmTitle}
        description={t.creator.deleteConfirmDesc}
        maxWidthClass="md:max-w-sm"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
            {t.common.cancel}
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={() => void handleConfirmDelete()}>
            {t.creator.deleteBtn}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
