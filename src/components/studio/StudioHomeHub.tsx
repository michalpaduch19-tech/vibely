import React, { useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Crown,
  Edit3,
  Film,
  Gauge,
  LayoutGrid,
  MoreVertical,
  Music2,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import { ClipDraft } from '../../types/vibe';
import { formatRelativeTime } from '../../utils/formatters';
import { computeStudioTimeline, formatStudioTime } from '../../utils/studio';
import { StudioAutosaveSnapshot } from '../../utils/studioPreferences';
import { Button } from '../ui/Button';
import { StudioTierBadge } from './StudioNavMenu';
import { STUDIO_FREE_BENEFITS, STUDIO_PREMIUM_BENEFITS } from '../../data/studioSubscription';

export type StudioQuickToolId =
  | 'aiEdit'
  | 'music'
  | 'captions'
  | 'effects'
  | 'filters'
  | 'speed'
  | 'transitions'
  | 'stickers';

interface StudioHomeHubProps {
  language: 'pl' | 'en';
  drafts: ClipDraft[];
  draftsLoading: boolean;
  autosaveSnapshot: StudioAutosaveSnapshot | null;
  onStartRecord: () => void;
  onTriggerImport: () => void;
  onOpenTemplates: () => void;
  onNewBlankProject: () => void;
  onOpenDraft: (draft: ClipDraft) => void;
  onDuplicateDraft: (draft: ClipDraft) => void;
  onRenameDraft: (draft: ClipDraft, newTitle: string) => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onRestoreAutosave: () => void;
  onDiscardAutosave: () => void;
  onQuickTool: (tool: StudioQuickToolId) => void;
}

const POPULAR_TOOLS: Array<{
  id: StudioQuickToolId;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
  tier: 'free' | 'pro';
  icon: React.ReactNode;
}> = [
  {
    id: 'aiEdit',
    labelPl: 'AI Edit',
    labelEn: 'AI Edit',
    descPl: 'Montaż, hooki, retencja',
    descEn: 'Edit, hooks, retention',
    tier: 'pro',
    icon: <Wand2 className="w-4 h-4" />,
  },
  {
    id: 'filters',
    labelPl: 'Filtry & Kolor',
    labelEn: 'Filters & Color',
    descPl: 'Podstawowe FREE · Pro',
    descEn: 'Core FREE · Pro',
    tier: 'free',
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'captions',
    labelPl: 'Napisy AI',
    labelEn: 'AI Captions',
    descPl: '1 język FREE · 50 PRO',
    descEn: '1 lang FREE · 50 PRO',
    tier: 'free',
    icon: <Type className="w-4 h-4" />,
  },
  {
    id: 'music',
    labelPl: 'Muzyka',
    labelEn: 'Music',
    descPl: 'Spotify i miks audio',
    descEn: 'Spotify & audio mix',
    tier: 'free',
    icon: <Music2 className="w-4 h-4" />,
  },
  {
    id: 'effects',
    labelPl: 'Efekty',
    labelEn: 'Effects',
    descPl: 'Podstawowe FREE',
    descEn: 'Core effects FREE',
    tier: 'free',
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: 'speed',
    labelPl: 'Prędkość',
    labelEn: 'Speed',
    descPl: '0.25x – 3x FREE',
    descEn: '0.25x – 3x FREE',
    tier: 'free',
    icon: <Gauge className="w-4 h-4" />,
  },
];

export function StudioHomeHub({
  language,
  drafts,
  draftsLoading,
  autosaveSnapshot,
  onStartRecord,
  onTriggerImport,
  onOpenTemplates,
  onNewBlankProject,
  onOpenDraft,
  onDuplicateDraft,
  onRenameDraft,
  onDeleteDraft,
  onRestoreAutosave,
  onDiscardAutosave,
  onQuickTool,
}: StudioHomeHubProps) {
  const isPl = language === 'pl';
  const [menuDraftId, setMenuDraftId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleConfirmRename = async (draft: ClipDraft) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    setBusyId(draft.id);
    try {
      await onRenameDraft(draft, trimmed);
    } finally {
      setBusyId(null);
      setRenamingId(null);
    }
  };

  const handleConfirmDelete = async (draftId: string) => {
    setBusyId(draftId);
    try {
      await onDeleteDraft(draftId);
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 pb-6 max-w-6xl mx-auto">
      {/* Studio Focal Hero — Big "Utwórz projekt" CTA + Quick Actions */}
      <section className="relative overflow-hidden rounded-[20px] border border-[#262A36] bg-[#14161C] p-5 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 w-72 h-72 rounded-full bg-[#8B5CF6]/12 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#F4F5F8] [text-wrap:balance]">
              {isPl ? 'Twoje studio montażowe' : 'Your creative editing studio'}
            </h2>
            <p className="text-sm text-[#9AA2B2] leading-relaxed">
              {isPl
                ? 'Montuj rolki, TikToki, Shortsy i vlogi na telefonie, tablecie lub komputerze.'
                : 'Cut Reels, TikToks, Shorts, and vlogs seamlessly across phone, tablet, and desktop.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onNewBlankProject}
            className="w-full lg:w-auto min-h-[54px] px-7 rounded-[16px] bg-[#8B5CF6] hover:bg-[#7C3AED] active:scale-[0.99] text-white font-display text-base font-bold inline-flex items-center justify-center gap-2.5 shadow-lg shadow-[#8B5CF6]/20 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>{isPl ? 'Utwórz projekt' : 'Create project'}</span>
          </button>
        </div>

        {/* 3 Secondary Quick Actions */}
        <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-3.5 mt-5 sm:mt-6 pt-5 border-t border-[#262A36]">
          <button
            type="button"
            onClick={onStartRecord}
            className="group min-h-[68px] sm:min-h-[78px] rounded-[14px] px-3 py-3 sm:px-4 border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 transition-colors cursor-pointer flex flex-col sm:flex-row items-center sm:items-center justify-center sm:justify-start gap-2 sm:gap-3 text-center sm:text-left"
          >
            <div className="w-9 h-9 rounded-[11px] bg-[#8B5CF6]/15 text-[#A78BFA] flex items-center justify-center shrink-0 group-hover:bg-[#8B5CF6]/25 transition-colors">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F4F5F8] truncate">
                {isPl ? 'Nagraj' : 'Record'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#9AA2B2] truncate">
                {isPl ? 'Kamera i ujęcia' : 'Camera takes'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onTriggerImport}
            className="group min-h-[68px] sm:min-h-[78px] rounded-[14px] px-3 py-3 sm:px-4 border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3 text-center sm:text-left"
          >
            <div className="w-9 h-9 rounded-[11px] bg-[#8B5CF6]/15 text-[#A78BFA] flex items-center justify-center shrink-0 group-hover:bg-[#8B5CF6]/25 transition-colors">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F4F5F8] truncate">
                {isPl ? 'Importuj' : 'Import'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#9AA2B2] truncate">
                {isPl ? 'Filmy i zdjęcia' : 'Videos & photos'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenTemplates}
            className="group min-h-[68px] sm:min-h-[78px] rounded-[14px] px-3 py-3 sm:px-4 border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3 text-center sm:text-left"
          >
            <div className="w-9 h-9 rounded-[11px] bg-[#8B5CF6]/15 text-[#A78BFA] flex items-center justify-center shrink-0 group-hover:bg-[#8B5CF6]/25 transition-colors">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F4F5F8] truncate">
                {isPl ? 'Szablony' : 'Templates'}
              </p>
              <p className="hidden sm:block text-[11px] text-[#9AA2B2] truncate">
                {isPl ? 'Gotowe style' : 'Ready presets'}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Autosave Recovery */}
      {autosaveSnapshot && (
        <div className="rounded-[16px] border border-[#8B5CF6]/45 bg-[#14161C] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-semibold text-[#F4F5F8] truncate">
              {isPl ? 'Niedokończony projekt' : 'Unsaved session'}
            </p>
            <p className="text-xs text-[#9AA2B2] tabular-nums">
              {autosaveSnapshot.title || (isPl ? 'Projekt bez nazwy' : 'Untitled project')} ·{' '}
              {formatRelativeTime(new Date(autosaveSnapshot.savedAt).toISOString(), language)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="ghost" onClick={onDiscardAutosave} className="text-[#9AA2B2]">
              {isPl ? 'Odrzuć' : 'Discard'}
            </Button>
            <Button
              size="sm"
              onClick={onRestoreAutosave}
              className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold border-0"
            >
              {isPl ? 'Wznów' : 'Resume'}
            </Button>
          </div>
        </div>
      )}

      {/* Recent Projects */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-3 px-0.5">
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4F5F8]">
            {isPl ? 'Ostatnio edytowane' : 'Recent projects'}
          </h3>
          <span className="text-xs text-[#9AA2B2] font-mono-tabular tabular-nums">
            {drafts.length} {isPl ? 'zapisanych' : 'saved'}
          </span>
        </div>

        {draftsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-44 rounded-[16px] bg-[#14161C] border border-[#262A36] animate-pulse"
              />
            ))}
          </div>
        ) : drafts.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-[#2D3240] bg-[#14161C] p-8 text-center space-y-2.5">
            <Film className="w-7 h-7 text-[#8B5CF6] mx-auto" />
            <p className="text-sm font-semibold text-[#F4F5F8]">
              {isPl ? 'Nie masz jeszcze projektów' : 'No projects yet'}
            </p>
            <p className="text-xs text-[#9AA2B2] max-w-sm mx-auto">
              {isPl
                ? 'Kliknij „Utwórz projekt”, aby rozpocząć montaż pierwszej rolki lub vloga.'
                : 'Tap "Create project" to start editing your first reel or vlog.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {drafts.map((draft) => {
              const duration = computeStudioTimeline(draft.segments).totalDuration;
              const thumb =
                draft.posterUrl ||
                draft.segments.find((s) => s.kind === 'image')?.url ||
                null;
              const menuOpen = menuDraftId === draft.id;
              const isRenaming = renamingId === draft.id;
              const isConfirmingDel = confirmDeleteId === draft.id;

              return (
                <div
                  key={draft.id}
                  className="relative rounded-[16px] border border-[#262A36] bg-[#14161C] overflow-hidden flex flex-col hover:border-[#8B5CF6]/55 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDraft(draft)}
                    className="relative h-28 sm:h-32 w-full bg-[#1B1E26] overflow-hidden cursor-pointer group"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={draft.title || 'Project'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#232033] to-[#14161C] flex items-center justify-center">
                        <Film className="w-7 h-7 text-[#6B7280]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex items-center justify-center">
                      <span className="w-9 h-9 rounded-full bg-black/55 border border-white/20 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono-tabular tabular-nums text-white/95">
                      <span>{draft.aspectRatio}</span>
                      <span>{formatStudioTime(duration)}</span>
                    </span>
                  </button>

                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleConfirmRename(draft);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          autoFocus
                          maxLength={80}
                          className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-[#0D0E12] border border-[#8B5CF6] text-xs text-white focus:outline-none"
                        />
                        <Button size="sm" type="submit" isLoading={busyId === draft.id}>
                          OK
                        </Button>
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenDraft(draft)}
                          className="min-w-0 text-left flex-1 cursor-pointer"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-[#F4F5F8] truncate">
                            {draft.title || draft.description || (isPl ? 'Projekt bez nazwy' : 'Untitled project')}
                          </p>
                          <p className="text-[11px] text-[#9AA2B2] inline-flex items-center gap-1 mt-0.5 tabular-nums truncate max-w-full">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{formatRelativeTime(draft.updatedAt, language)}</span>
                            <span>·</span>
                            <span>{draft.segments.length} {isPl ? 'kl.' : 'clips'}</span>
                          </p>
                        </button>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => setMenuDraftId(menuOpen ? null : draft.id)}
                            aria-label={isPl ? 'Opcje projektu' : 'Project options'}
                            className="w-8 h-8 rounded-lg hover:bg-[#1B1E26] inline-flex items-center justify-center text-[#9AA2B2] hover:text-white cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {menuOpen && (
                            <div className="absolute right-0 mt-1 w-40 rounded-[12px] border border-[#262A36] bg-[#1B1E26] shadow-2xl p-1 z-30 space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuDraftId(null);
                                  setRenameValue(draft.title || '');
                                  setRenamingId(draft.id);
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#F4F5F8] hover:bg-[#262A36] flex items-center gap-2 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#A78BFA]" />
                                {isPl ? 'Zmień nazwę' : 'Rename'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuDraftId(null);
                                  onDuplicateDraft(draft);
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#F4F5F8] hover:bg-[#262A36] flex items-center gap-2 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#9AA2B2]" />
                                {isPl ? 'Duplikuj' : 'Duplicate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuDraftId(null);
                                  setConfirmDeleteId(draft.id);
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {isPl ? 'Usuń' : 'Delete'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {isConfirmingDel && (
                      <div className="p-2 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/35 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-rose-200">{isPl ? 'Usunąć?' : 'Delete?'}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded text-[#9AA2B2] hover:text-white cursor-pointer"
                          >
                            {isPl ? 'Nie' : 'No'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === draft.id}
                            onClick={() => void handleConfirmDelete(draft.id)}
                            className="px-2 py-0.5 rounded bg-[#EF4444] text-white font-semibold cursor-pointer"
                          >
                            {isPl ? 'Usuń' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Popular Tools with clear FREE / PRO badges */}
      <section className="space-y-3.5">
        <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4F5F8] px-0.5">
          {isPl ? 'Narzędzia' : 'Tools'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {POPULAR_TOOLS.map((tool) => {
            const isPro = tool.tier === 'pro';
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onQuickTool(tool.id)}
                className={`rounded-[14px] border bg-[#14161C] p-3.5 text-left space-y-2.5 cursor-pointer transition-colors group ${
                  isPro
                    ? 'border-[#F5C451]/25 hover:border-[#F5C451]/60'
                    : 'border-[#262A36] hover:border-[#8B5CF6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-[10px] flex items-center justify-center transition-colors ${
                      isPro
                        ? 'bg-[#F5C451]/12 text-[#F5C451]'
                        : 'bg-[#8B5CF6]/15 text-[#A78BFA]'
                    }`}
                  >
                    {tool.icon}
                  </div>
                  <StudioTierBadge tier={tool.tier} compact />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F5F8] truncate">
                    {isPl ? tool.labelPl : tool.labelEn}
                  </p>
                  <p className="text-[11px] text-[#9AA2B2] truncate">
                    {isPl ? tool.descPl : tool.descEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* At-a-glance FREE vs PREMIUM overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#F4F5F8]">FREE</span>
            <span className="text-[10px] text-[#9AA2B2]">
              {isPl ? 'Pełny podstawowy montaż' : 'Core editing free'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STUDIO_FREE_BENEFITS.map((item) => (
              <span
                key={item.pl}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1B1E26] border border-[#262A36] text-[10px] text-[#C7CDD8]"
              >
                <Check className="w-2.5 h-2.5 text-[#9AA2B2] shrink-0" />
                <span>{isPl ? item.pl : item.en}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#F5C451]/30 bg-[#14161C] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F5C451]">
              <Crown className="w-3.5 h-3.5" />
              <span>PREMIUM</span>
            </span>
            <span className="text-[10px] text-[#9AA2B2]">
              {isPl ? 'Oznaczone małą koroną' : 'Marked with a small crown'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STUDIO_PREMIUM_BENEFITS.map((item) => (
              <span
                key={item.pl}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1B1E26] border border-[#F5C451]/25 text-[10px] text-[#F4F5F8]"
              >
                <Crown className="w-2.5 h-2.5 text-[#F5C451] shrink-0" />
                <span>{isPl ? item.pl : item.en}</span>
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
