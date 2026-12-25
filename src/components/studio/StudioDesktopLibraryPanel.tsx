import React, { useState } from 'react';
import {
  BarChart3,
  Camera,
  Captions,
  Clock,
  Film,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Music2,
  Plus,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import { ClipDraft } from '../../types/vibe';
import { STUDIO_TEMPLATES, StudioTemplateDefinition } from '../../data/studioTemplates';
import { PREMIUM_TEMPLATE_IDS } from '../../data/studioSubscription';
import { computeStudioTimeline, formatStudioTime, StudioDraftSegment } from '../../utils/studio';
import { StudioTierBadge } from './StudioNavMenu';

type LibraryTab = 'media' | 'projects' | 'templates' | 'assets';

export type DesktopLibraryToolId =
  | 'media'
  | 'music'
  | 'text'
  | 'effects'
  | 'filters'
  | 'stickers'
  | 'captions'
  | 'polls'
  | 'cover'
  | 'aiEdit'
  | 'publish';

interface StudioDesktopLibraryPanelProps {
  language: 'pl' | 'en';
  segments: StudioDraftSegment[];
  selectedSegmentId: string | null;
  drafts: ClipDraft[];
  activeDraftId: string | null;
  isPremium: boolean;
  onSelectSegment: (id: string) => void;
  onDuplicateSegment: (id: string) => void;
  onImportFiles: () => void;
  onDropFiles: (files: File[]) => void;
  onOpenCamera: () => void;
  onNewProject: () => void;
  onLoadDraft: (draft: ClipDraft) => void;
  onUseTemplate: (template: StudioTemplateDefinition) => void;
  onSelectTool: (tool: DesktopLibraryToolId) => void;
}

export function StudioDesktopLibraryPanel({
  language,
  segments,
  selectedSegmentId,
  drafts,
  activeDraftId,
  isPremium,
  onSelectSegment,
  onDuplicateSegment,
  onImportFiles,
  onDropFiles,
  onOpenCamera,
  onNewProject,
  onLoadDraft,
  onUseTemplate,
  onSelectTool,
}: StudioDesktopLibraryPanelProps) {
  const isPl = language === 'pl';
  const [tab, setTab] = useState<LibraryTab>('media');
  const [dragOver, setDragOver] = useState(false);

  const tabs: Array<{ id: LibraryTab; label: string; icon: React.ReactNode }> = [
    { id: 'media', label: 'Media', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'projects', label: isPl ? 'Projekty' : 'Projects', icon: <FolderOpen className="w-3.5 h-3.5" /> },
    { id: 'templates', label: isPl ? 'Szablony' : 'Templates', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'assets', label: isPl ? 'Zasoby' : 'Assets', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const assets: Array<{
    id: DesktopLibraryToolId;
    label: string;
    desc: string;
    tier: 'free' | 'pro';
    icon: React.ReactNode;
  }> = [
    { id: 'text', label: isPl ? 'Tekst' : 'Text', desc: isPl ? 'Napisy i tytuły' : 'Titles & labels', tier: 'free', icon: <Type className="w-4 h-4" /> },
    { id: 'music', label: isPl ? 'Muzyka' : 'Music', desc: 'Spotify', tier: 'free', icon: <Music2 className="w-4 h-4" /> },
    { id: 'captions', label: isPl ? 'Napisy AI' : 'AI Captions', desc: isPl ? 'Transkrypcja + 50 jęz.' : 'Speech + 50 langs', tier: 'free', icon: <Captions className="w-4 h-4" /> },
    { id: 'stickers', label: isPl ? 'Naklejki' : 'Stickers', desc: isPl ? 'Ikony i nakładki' : 'Overlays', tier: 'free', icon: <Sticker className="w-4 h-4" /> },
    { id: 'effects', label: isPl ? 'Efekty' : 'Effects', desc: isPl ? 'Glow, Glitch, Retro' : 'Glow, Glitch, Retro', tier: 'free', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'filters', label: isPl ? 'Filtry Pro' : 'Pro Filters', desc: isPl ? '50 filtrów · presety' : '50 filters · presets', tier: 'pro', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'aiEdit', label: 'AI Edit', desc: isPl ? 'Montaż, scenariusz' : 'Smart cut & script', tier: 'pro', icon: <Wand2 className="w-4 h-4" /> },
    { id: 'polls', label: isPl ? 'Ankieta' : 'Poll', desc: isPl ? 'Głosowanie na klipie' : 'Interactive poll', tier: 'free', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'cover', label: isPl ? 'Okładka' : 'Cover', desc: isPl ? 'Miniatura i tekst' : 'Thumbnail overlay', tier: 'free', icon: <Camera className="w-4 h-4" /> },
    { id: 'publish', label: isPl ? 'Publikuj' : 'Publish', desc: isPl ? 'Opis i hasztagi' : 'Post & tags', tier: 'free', icon: <Rocket className="w-4 h-4" /> },
  ];

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) onDropFiles(files);
  };

  return (
    <aside className="h-full min-h-0 flex flex-col rounded-[16px] border border-[#262A36] bg-[#14161C] overflow-hidden">
      {/* Library Tabs */}
      <div className="grid grid-cols-4 gap-0.5 p-1.5 border-b border-[#262A36] bg-[#111318] shrink-0">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] px-1 rounded-[10px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1F232E] text-[#F4F5F8] border border-[#8B5CF6]/45'
                  : 'text-[#9AA2B2] hover:text-[#F4F5F8] border border-transparent'
              }`}
            >
              <span className={active ? 'text-[#A78BFA]' : ''}>{item.icon}</span>
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {tab === 'media' && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onImportFiles}
                className="min-h-[38px] px-2.5 rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isPl ? 'Importuj' : 'Import'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCamera}
                className="min-h-[38px] px-2.5 rounded-[10px] bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6]/50 text-[#F4F5F8] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#9AA2B2]" />
                <span>{isPl ? 'Nagraj' : 'Record'}</span>
              </button>
            </div>

            {/* Drag-and-Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={onImportFiles}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onImportFiles();
                }
              }}
              className={`rounded-[12px] border border-dashed p-3 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-[#8B5CF6] bg-[#8B5CF6]/12 text-[#F4F5F8]'
                  : 'border-[#2D3240] bg-[#0D0E12] text-[#9AA2B2] hover:border-[#8B5CF6]/50'
              }`}
            >
              <p className="text-[11px] font-medium">
                {isPl ? 'Upuść filmy lub zdjęcia tutaj' : 'Drop videos or photos here'}
              </p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">MP4 · MOV · WebM · JPG · PNG</p>
            </div>

            {/* Project Media Clips */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#6B7280] px-0.5">
                <span>{isPl ? 'Klipy w projekcie' : 'Project media'}</span>
                <span className="font-mono-tabular tabular-nums">{segments.length}</span>
              </div>

              {segments.length === 0 ? (
                <p className="text-[11px] text-[#6B7280] py-4 text-center">
                  {isPl ? 'Brak zaimportowanych plików.' : 'No media imported yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {segments.map((seg, idx) => {
                    const active = selectedSegmentId === seg.id;
                    const dur = seg.kind === 'video' && seg.trimEnd != null && seg.trimStart != null
                      ? Math.max(0.5, seg.trimEnd - seg.trimStart)
                      : seg.durationSeconds;
                    return (
                      <div
                        key={seg.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-vibely-segment', seg.id);
                        }}
                        className={`group relative rounded-[10px] overflow-hidden border text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/12'
                            : 'border-[#262A36] bg-[#1B1E26] hover:border-[#3A4154]'
                        }`}
                        onClick={() => onSelectSegment(seg.id)}
                      >
                        <div className="relative h-16 bg-[#0D0E12] flex items-center justify-center overflow-hidden">
                          {seg.kind === 'image' ? (
                            <img
                              src={seg.url}
                              alt={seg.label || `Clip ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Film className="w-5 h-5 text-[#9AA2B2]/70" />
                          )}
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-mono-tabular tabular-nums text-white">
                            {formatStudioTime(dur)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDuplicateSegment(seg.id);
                            }}
                            title={isPl ? 'Dodaj kopię na oś czasu' : 'Duplicate onto timeline'}
                            aria-label={isPl ? 'Duplikuj klip' : 'Duplicate clip'}
                            className="absolute top-1 right-1 w-5 h-5 rounded-md bg-black/75 text-white opacity-0 group-hover:opacity-100 inline-flex items-center justify-center hover:bg-[#8B5CF6] transition-opacity cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="px-1.5 py-1 flex items-center gap-1 min-w-0">
                          {seg.kind === 'image' ? (
                            <ImageIcon className="w-2.5 h-2.5 text-[#9AA2B2] shrink-0" />
                          ) : (
                            <Film className="w-2.5 h-2.5 text-[#A78BFA] shrink-0" />
                          )}
                          <span className="text-[10px] text-[#E4E7EE] truncate">
                            {seg.label || `${isPl ? 'Klip' : 'Clip'} ${idx + 1}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'projects' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onNewProject}
              className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isPl ? 'Utwórz projekt' : 'Create project'}</span>
            </button>

            {drafts.length === 0 ? (
              <p className="text-[11px] text-[#6B7280] py-6 text-center">
                {isPl ? 'Brak zapisanych projektów.' : 'No saved projects.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {drafts.map((draft) => {
                  const active = activeDraftId === draft.id;
                  const duration = computeStudioTimeline(draft.segments).totalDuration;
                  const thumb =
                    draft.posterUrl || draft.segments.find((s) => s.kind === 'image')?.url || null;
                  return (
                    <button
                      key={draft.id}
                      type="button"
                      onClick={() => onLoadDraft(draft)}
                      className={`w-full p-2 rounded-[10px] border flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[#8B5CF6] bg-[#8B5CF6]/12'
                          : 'border-[#262A36] bg-[#1B1E26] hover:border-[#3A4154]'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-[8px] bg-[#0D0E12] overflow-hidden flex items-center justify-center shrink-0">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={draft.title || 'Project'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Film className="w-4 h-4 text-[#6B7280]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#F4F5F8] truncate">
                          {draft.title || (isPl ? 'Projekt bez nazwy' : 'Untitled project')}
                        </p>
                        <p className="text-[10px] text-[#9AA2B2] font-mono-tabular tabular-nums mt-0.5 flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{formatStudioTime(duration)}</span>
                          <span>·</span>
                          <span>{draft.aspectRatio}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'templates' && (
          <div className="space-y-2">
            {STUDIO_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onUseTemplate(tpl)}
                className="w-full rounded-[12px] overflow-hidden border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 text-left cursor-pointer transition-colors"
              >
                <div className={`h-14 bg-gradient-to-br ${tpl.gradientClass} p-2 flex items-end justify-between`}>
                  <span className="text-[10px] font-semibold text-white/95 drop-shadow truncate">
                    {tpl.category}
                  </span>
                  <span className="text-[9px] font-mono-tabular text-white/90 bg-black/55 px-1.5 py-0.5 rounded">
                    {tpl.aspectRatio} · {tpl.durationSeconds}s
                  </span>
                </div>
                <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F4F5F8] truncate">
                    {isPl ? tpl.namePl : tpl.nameEn}
                  </span>
                  <StudioTierBadge tier={PREMIUM_TEMPLATE_IDS.has(tpl.id) ? 'pro' : 'free'} compact />
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'assets' && (
          <div className="space-y-1.5">
            {assets.map((asset) => {
              const showPro = asset.tier === 'pro';
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelectTool(asset.id)}
                  className="w-full min-h-[46px] px-2.5 py-2 rounded-[10px] border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/55 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0 ${
                      showPro && !isPremium
                        ? 'bg-[#F5C451]/12 text-[#F5C451]'
                        : 'bg-[#8B5CF6]/15 text-[#A78BFA]'
                    }`}
                  >
                    {asset.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-[#F4F5F8] truncate">
                        {asset.label}
                      </span>
                      <StudioTierBadge tier={showPro ? 'pro' : 'free'} compact />
                    </div>
                    <p className="text-[10px] text-[#9AA2B2] truncate">{asset.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
