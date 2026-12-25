import React, { useState } from 'react';
import {
  Activity,
  Bookmark,
  ClipboardCopy,
  ClipboardPaste,
  Crop,
  Crown,
  Crosshair,
  Film,
  Gauge,
  History,
  Layers,
  Plus,
  RotateCcw,
  ScanLine,
  Trash2,
  X,
} from 'lucide-react';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';
import { formatStudioTime } from '../../utils/studio';
import {
  ClipGroup,
  CopiedStudioStyle,
  DetectedSceneSuggestion,
  DetectedSilenceGap,
  MotionTrackConfig,
  PreviewQualityMode,
  SMART_CROP_PRESETS,
  SmartCropMode,
  TimelineMarker,
  TimelineVersionSnapshot,
} from '../../utils/studioProTimeline';

type ProToolDrawerId =
  | 'beat'
  | 'scene'
  | 'silence'
  | 'crop'
  | 'tracking'
  | 'group'
  | 'style'
  | 'markers'
  | 'versions'
  | 'proxy';

interface StudioProToolsBarProps {
  language: 'pl' | 'en';
  isPremium: boolean;
  currentTime: number;
  totalDuration: number;
  activeBpm: number;
  hasSelectedSegment: boolean;
  hasSelectedText: boolean;
  segmentCount: number;
  // Beat sync
  onSnapToBeat: () => void;
  onSmartBeatSync: (beatsPerClip: 2 | 4 | 8) => void;
  // Scene detection
  sceneSuggestions: DetectedSceneSuggestion[];
  onRunSceneDetection: () => void;
  onApplySceneMarkers: (items: DetectedSceneSuggestion[]) => void;
  // Silence detection
  silenceGaps: DetectedSilenceGap[];
  silenceScanning: boolean;
  onRunSilenceDetection: () => void;
  onAddMarkerAt: (time: number, label: string) => void;
  // Smart crop
  smartCropMode: SmartCropMode;
  onChangeSmartCropMode: (mode: SmartCropMode) => void;
  // Motion tracking
  motionTrack: MotionTrackConfig;
  onChangeMotionTrack: (next: MotionTrackConfig) => void;
  // Clip grouping
  groups: ClipGroup[];
  selectedItemId: string | null;
  onToggleGroupSelected: () => void;
  onDissolveGroup: (groupId: string) => void;
  // Copy style
  copiedStyle: CopiedStudioStyle | null;
  onCopySelectedStyle: () => void;
  onPasteStyleToSelected: () => void;
  onPasteStyleToAllClips: () => void;
  // Markers
  markers: TimelineMarker[];
  onSeek: (sec: number) => void;
  onDeleteMarker: (id: string) => void;
  // Version history
  versions: TimelineVersionSnapshot[];
  onSaveVersion: (label: string) => void;
  onRestoreVersion: (snapshot: TimelineVersionSnapshot) => void;
  onDeleteVersion: (id: string) => void;
  // Proxy preview
  previewQuality: PreviewQualityMode;
  onChangePreviewQuality: (mode: PreviewQualityMode) => void;
  // Premium preview trigger (calm, non-aggressive)
  onOpenPremiumPreview: (featureId: StudioPremiumFeatureId) => void;
}

export function StudioProToolsBar({
  language,
  isPremium,
  currentTime,
  activeBpm,
  hasSelectedSegment,
  hasSelectedText,
  segmentCount,
  onSnapToBeat,
  onSmartBeatSync,
  sceneSuggestions,
  onRunSceneDetection,
  onApplySceneMarkers,
  silenceGaps,
  silenceScanning,
  onRunSilenceDetection,
  onAddMarkerAt,
  smartCropMode,
  onChangeSmartCropMode,
  motionTrack,
  onChangeMotionTrack,
  groups,
  selectedItemId,
  onToggleGroupSelected,
  onDissolveGroup,
  copiedStyle,
  onCopySelectedStyle,
  onPasteStyleToSelected,
  onPasteStyleToAllClips,
  markers,
  onSeek,
  onDeleteMarker,
  versions,
  onSaveVersion,
  onRestoreVersion,
  onDeleteVersion,
  previewQuality,
  onChangePreviewQuality,
  onOpenPremiumPreview,
}: StudioProToolsBarProps) {
  const isPl = language === 'pl';
  const [openTool, setOpenTool] = useState<ProToolDrawerId | null>(null);
  const [markerLabel, setMarkerLabel] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [beatStep, setBeatStep] = useState<2 | 4 | 8>(4);

  const tools: Array<{
    id: ProToolDrawerId;
    label: string;
    icon: React.ReactNode;
    pro?: boolean;
    badge?: string;
  }> = [
    { id: 'beat', label: 'Beat Sync', icon: <Activity className="w-3.5 h-3.5" />, badge: activeBpm > 0 ? `${activeBpm}` : undefined },
    { id: 'scene', label: isPl ? 'Sceny' : 'Scenes', icon: <ScanLine className="w-3.5 h-3.5" />, pro: true },
    { id: 'silence', label: isPl ? 'Cisza' : 'Silence', icon: <Film className="w-3.5 h-3.5" />, badge: silenceGaps.length > 0 ? String(silenceGaps.length) : undefined },
    { id: 'crop', label: 'Smart Crop', icon: <Crop className="w-3.5 h-3.5" /> },
    { id: 'tracking', label: 'Motion Track', icon: <Crosshair className="w-3.5 h-3.5" />, pro: true },
    { id: 'group', label: isPl ? 'Grupy' : 'Groups', icon: <Layers className="w-3.5 h-3.5" />, badge: groups.length > 0 ? String(groups.length) : undefined },
    { id: 'style', label: isPl ? 'Kopiuj styl' : 'Copy Style', icon: <ClipboardCopy className="w-3.5 h-3.5" /> },
    { id: 'markers', label: isPl ? 'Markery' : 'Markers', icon: <Bookmark className="w-3.5 h-3.5" />, badge: markers.length > 0 ? String(markers.length) : undefined },
    { id: 'versions', label: isPl ? 'Wersje' : 'Versions', icon: <History className="w-3.5 h-3.5" />, badge: versions.length > 0 ? String(versions.length) : undefined },
    { id: 'proxy', label: previewQuality === 'proxy' ? 'Proxy' : isPl ? 'Podgląd' : 'Preview', icon: <Gauge className="w-3.5 h-3.5" /> },
  ];

  const activeGroup = selectedItemId
    ? groups.find((g) => g.memberIds.includes(selectedItemId))
    : undefined;

  return (
    <div className="space-y-2">
      {/* Compact Horizontal Chip Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-0.5 studio-scroll-x">
        {tools.map((tool) => {
          const active = openTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setOpenTool((prev) => (prev === tool.id ? null : tool.id))}
              className={`shrink-0 h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                  : tool.pro
                  ? 'bg-[#18171E] border-[#F5C451]/30 text-[#F5C451] hover:border-[#F5C451]/60'
                  : 'bg-[#0D0E12] border-[#262A36] text-[#C7CDD8] hover:text-white hover:border-[#3A4052]'
              }`}
            >
              {tool.icon}
              <span>{tool.label}</span>
              {tool.pro && <Crown className="w-3 h-3 text-[#F5C451]" />}
              {tool.badge && (
                <span className="px-1 rounded bg-[#262A36] text-[9px] font-mono-tabular text-[#E4E7EE]">
                  {tool.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tool Drawer */}
      {openTool && (
        <div className="rounded-[12px] border border-[#262A36] bg-[#0D0E12] p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#F4F5F8] inline-flex items-center gap-1.5">
              {tools.find((t) => t.id === openTool)?.label}
              {(openTool === 'scene' || openTool === 'tracking') && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F5C451]/15 text-[#F5C451] text-[9px] font-bold">
                  <Crown className="w-2.5 h-2.5" />
                  PREMIUM
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setOpenTool(null)}
              aria-label={isPl ? 'Zamknij narzędzie' : 'Close tool'}
              className="w-6 h-6 rounded-md text-[#9AA2B2] hover:text-white hover:bg-[#1B1E26] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {openTool === 'beat' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={activeBpm <= 0}
                  onClick={onSnapToBeat}
                  className="h-8 px-3 rounded-lg bg-[#1B1E26] border border-[#262A36] hover:border-[#2EE6C5] disabled:opacity-40 text-[11px] font-medium text-white cursor-pointer"
                >
                  {isPl ? 'Przyciągnij do rytmu (FREE)' : 'Snap playhead to beat (FREE)'}
                </button>
                <div className="inline-flex items-center gap-1 bg-[#14161C] border border-[#262A36] rounded-lg p-0.5">
                  {([2, 4, 8] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBeatStep(b)}
                      className={`px-2 py-1 rounded text-[10px] font-mono-tabular cursor-pointer ${
                        beatStep === b ? 'bg-[#8B5CF6] text-white' : 'text-[#9AA2B2]'
                      }`}
                    >
                      {b} {isPl ? 'bity' : 'beats'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isPremium) {
                      onOpenPremiumPreview('smart_beat_sync');
                      return;
                    }
                    onSmartBeatSync(beatStep);
                  }}
                  disabled={isPremium && (activeBpm <= 0 || segmentCount === 0)}
                  className="h-8 px-3 rounded-lg bg-[#F5C451]/15 border border-[#F5C451]/45 hover:bg-[#F5C451]/25 disabled:opacity-40 text-[11px] font-semibold text-[#F5C451] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-3 h-3" />
                  <span>{isPl ? 'Auto-Sync cięć' : 'Auto-Sync cuts'}</span>
                </button>
              </div>
              {activeBpm <= 0 && (
                <p className="text-[11px] text-[#9AA2B2]">
                  {isPl
                    ? 'Dodaj utwór z zakładki Muzyka (z wykrytym BPM), aby korzystać z przyciągania do rytmu.'
                    : 'Add a track with BPM from the Music tab to align cuts to the beat.'}
                </p>
              )}
            </div>
          )}

          {openTool === 'scene' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onRunSceneDetection}
                  className="h-8 px-3 rounded-lg bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6] text-[11px] font-medium text-white cursor-pointer"
                >
                  {isPl ? 'Podgląd wykrywania scen' : 'Preview scene scan'}
                </button>
                {sceneSuggestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPremium) {
                        onOpenPremiumPreview('scene_detection');
                        return;
                      }
                      onApplySceneMarkers(sceneSuggestions);
                    }}
                    className="h-8 px-3 rounded-lg bg-[#F5C451]/15 border border-[#F5C451]/45 text-[11px] font-semibold text-[#F5C451] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3 h-3" />
                    <span>
                      {isPl ? `Dodaj ${sceneSuggestions.length} markerów` : `Apply ${sceneSuggestions.length} markers`}
                    </span>
                  </button>
                )}
              </div>
              {sceneSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sceneSuggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSeek(s.timeSec)}
                      className="px-2 py-1 rounded-lg bg-[#14161C] border border-[#262A36] hover:border-[#8B5CF6] text-[10px] text-[#E4E7EE] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="font-mono-tabular text-[#A78BFA]">{formatStudioTime(s.timeSec, true)}</span>
                      <span>{isPl ? s.labelPl : s.labelEn}</span>
                    </button>
                  ))}
                </div>
              )}
              {!isPremium && (
                <p className="text-[11px] text-[#9AA2B2]">
                  {isPl ? 'W FREE możesz podejrzeć wykryte punkty cięć. Automatyczne wstawianie i analiza klatek są w PREMIUM.' : 'FREE shows a preview of cut points. Automated scanning and marker insertion unlock in PREMIUM.'}
                </p>
              )}
            </div>
          )}

          {openTool === 'silence' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={silenceScanning}
                  onClick={onRunSilenceDetection}
                  className="h-8 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {silenceScanning
                    ? isPl ? 'Analizuję audio...' : 'Scanning audio...'
                    : isPl ? 'Wykryj ciszę w nagraniu' : 'Detect silence gaps'}
                </button>
              </div>
              {silenceGaps.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {silenceGaps.map((g) => (
                    <div
                      key={g.id}
                      className="px-2 py-1 rounded-lg bg-[#14161C] border border-[#262A36] text-[10px] text-[#E4E7EE] inline-flex items-center gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSeek(g.startSec)}
                        className="font-mono-tabular text-[#20D6C7] hover:underline cursor-pointer"
                      >
                        {formatStudioTime(g.startSec, true)}–{formatStudioTime(g.endSec, true)} ({g.durationSec}s)
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddMarkerAt(g.startSec, isPl ? 'Cisza' : 'Silence')}
                        className="text-[#9AA2B2] hover:text-white cursor-pointer"
                        title={isPl ? 'Dodaj marker' : 'Add marker'}
                      >
                        <Bookmark className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {openTool === 'crop' && (
            <div className="flex flex-wrap gap-1.5">
              {SMART_CROP_PRESETS.map((preset) => {
                const active = smartCropMode === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeSmartCropMode(preset.id)}
                    className={`h-8 px-3 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                        : 'bg-[#14161C] border-[#262A36] text-[#C7CDD8] hover:text-white'
                    }`}
                  >
                    {isPl ? preset.labelPl : preset.labelEn}
                  </button>
                );
              })}
            </div>
          )}

          {openTool === 'tracking' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeMotionTrack({ ...motionTrack, enabled: !motionTrack.enabled })
                  }
                  className={`h-8 px-3 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    motionTrack.enabled
                      ? 'bg-[#F5C451]/20 border-[#F5C451] text-[#F5C451]'
                      : 'bg-[#1B1E26] border-[#262A36] text-white'
                  }`}
                >
                  {motionTrack.enabled
                    ? isPl ? 'Ukryj podgląd śledzenia' : 'Hide tracking preview'
                    : isPl ? 'Pokaż ramkę śledzenia' : 'Show tracking target'}
                </button>
                {!isPremium && (
                  <button
                    type="button"
                    onClick={() => onOpenPremiumPreview('motion_tracking')}
                    className="h-8 px-3 rounded-lg bg-[#F5C451]/15 border border-[#F5C451]/45 text-[11px] font-semibold text-[#F5C451] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Crown className="w-3 h-3" />
                    <span>{isPl ? 'Odblokuj śledzenie AI' : 'Unlock tracking'}</span>
                  </button>
                )}
              </div>
              {motionTrack.enabled && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[10px] text-[#9AA2B2]">
                    <span>{isPl ? 'Pozycja X' : 'Position X'} ({Math.round(motionTrack.posX)}%)</span>
                    <input
                      type="range"
                      min={15}
                      max={85}
                      value={motionTrack.posX}
                      onChange={(e) => {
                        const x = Number(e.target.value);
                        onChangeMotionTrack({
                          ...motionTrack,
                          posX: x,
                          keyframes: [
                            { timeRatio: 0, x: Math.max(15, x - 12), y: motionTrack.posY + 4 },
                            { timeRatio: 0.5, x, y: motionTrack.posY },
                            { timeRatio: 1, x: Math.min(85, x + 12), y: motionTrack.posY - 2 },
                          ],
                        });
                      }}
                      className="w-full accent-[#F5C451]"
                    />
                  </label>
                  <label className="space-y-1 text-[10px] text-[#9AA2B2]">
                    <span>{isPl ? 'Pozycja Y' : 'Position Y'} ({Math.round(motionTrack.posY)}%)</span>
                    <input
                      type="range"
                      min={15}
                      max={85}
                      value={motionTrack.posY}
                      onChange={(e) => {
                        const y = Number(e.target.value);
                        onChangeMotionTrack({
                          ...motionTrack,
                          posY: y,
                          keyframes: [
                            { timeRatio: 0, x: Math.max(15, motionTrack.posX - 12), y: Math.min(85, y + 4) },
                            { timeRatio: 0.5, x: motionTrack.posX, y },
                            { timeRatio: 1, x: Math.min(85, motionTrack.posX + 12), y: Math.max(15, y - 2) },
                          ],
                        });
                      }}
                      className="w-full accent-[#F5C451]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {openTool === 'group' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!selectedItemId}
                  onClick={onToggleGroupSelected}
                  className="h-8 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {activeGroup
                    ? isPl ? `Usuń z grupy „${activeGroup.label}”` : `Remove from "${activeGroup.label}"`
                    : isPl ? 'Dodaj zaznaczony element do grupy' : 'Group selected item'}
                </button>
              </div>
              {groups.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {groups.map((g) => (
                    <span
                      key={g.id}
                      style={{ borderColor: g.color }}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#14161C] border text-[10px] text-white"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
                      <span>{g.label} ({g.memberIds.length})</span>
                      <button
                        type="button"
                        onClick={() => onDissolveGroup(g.id)}
                        className="text-[#9AA2B2] hover:text-rose-400 cursor-pointer"
                        aria-label={isPl ? 'Rozwiąż grupę' : 'Ungroup'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {openTool === 'style' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasSelectedSegment && !hasSelectedText}
                onClick={onCopySelectedStyle}
                className="h-8 px-3 rounded-lg bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6] disabled:opacity-40 text-[11px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>{isPl ? 'Kopiuj styl zaznaczenia' : 'Copy selected style'}</span>
              </button>
              <button
                type="button"
                disabled={!copiedStyle || (!hasSelectedSegment && !hasSelectedText)}
                onClick={onPasteStyleToSelected}
                className="h-8 px-3 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/50 disabled:opacity-40 text-[11px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>{isPl ? 'Wklej do zaznaczenia' : 'Paste to selected'}</span>
              </button>
              {copiedStyle?.kind === 'clip' && (
                <button
                  type="button"
                  onClick={onPasteStyleToAllClips}
                  className="h-8 px-3 rounded-lg bg-[#1B1E26] border border-[#262A36] hover:border-[#2EE6C5] text-[11px] font-medium text-[#2EE6C5] cursor-pointer"
                >
                  {isPl ? 'Wklej na wszystkie klipy' : 'Apply to all clips'}
                </button>
              )}
              {copiedStyle && (
                <span className="text-[10px] text-[#9AA2B2]">
                  {isPl ? `Skopiowano: ${copiedStyle.label}` : `Copied: ${copiedStyle.label}`}
                </span>
              )}
            </div>
          )}

          {openTool === 'markers' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={markerLabel}
                  onChange={(e) => setMarkerLabel(e.target.value)}
                  placeholder={isPl ? `Nazwa markera (${formatStudioTime(currentTime, true)})` : `Marker label (${formatStudioTime(currentTime, true)})`}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#14161C] border border-[#262A36] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onAddMarkerAt(currentTime, markerLabel.trim() || `${isPl ? 'Marker' : 'Marker'} ${markers.length + 1}`);
                    setMarkerLabel('');
                  }}
                  className="h-8 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isPl ? 'Dodaj' : 'Add'}</span>
                </button>
              </div>
              {markers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {markers
                    .slice()
                    .sort((a, b) => a.time - b.time)
                    .map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#14161C] border border-[#262A36] text-[10px] text-white"
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                        <button
                          type="button"
                          onClick={() => onSeek(m.time)}
                          className="hover:underline font-mono-tabular cursor-pointer"
                        >
                          {formatStudioTime(m.time, true)} · {m.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMarker(m.id)}
                          aria-label={isPl ? 'Usuń marker' : 'Remove marker'}
                          className="text-[#9AA2B2] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                </div>
              )}
            </div>
          )}

          {openTool === 'versions' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  placeholder={isPl ? 'Nazwa wersji (np. Wersja po cięciu)' : 'Version label (e.g. Rough cut)'}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#14161C] border border-[#262A36] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveVersion(versionLabel.trim() || `${isPl ? 'Wersja' : 'Version'} ${versions.length + 1}`);
                    setVersionLabel('');
                  }}
                  className="h-8 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isPl ? 'Zapisz' : 'Save'}</span>
                </button>
              </div>
              {versions.length === 0 ? (
                <p className="text-[11px] text-[#9AA2B2]">
                  {isPl ? 'Zapisz migawkę osi czasu, aby później wrócić do wcześniejszej wersji.' : 'Save a snapshot to restore earlier edits anytime.'}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#14161C] border border-[#262A36]"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-white truncate">{v.label}</p>
                        <p className="text-[10px] text-[#9AA2B2] font-mono-tabular">
                          {new Date(v.savedAt).toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                          {' · '}
                          {v.segmentCount} {isPl ? 'klipów' : 'clips'} · {formatStudioTime(v.totalDuration)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreVersion(v)}
                          className="h-7 px-2 rounded bg-[#8B5CF6]/20 border border-[#8B5CF6]/45 text-[10px] font-semibold text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isPl ? 'Przywróć' : 'Restore'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVersion(v.id)}
                          aria-label={isPl ? 'Usuń wersję' : 'Delete version'}
                          className="w-7 h-7 rounded text-[#9AA2B2] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {openTool === 'proxy' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'auto', label: isPl ? 'Auto (zalecane)' : 'Auto (recommended)' },
                  { id: 'high', label: isPl ? 'Wysoka jakość' : 'High quality' },
                  { id: 'proxy', label: isPl ? 'Proxy (płynny podgląd)' : 'Proxy (smoother)' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangePreviewQuality(m.id)}
                    className={`h-8 px-3 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                      previewQuality === m.id
                        ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                        : 'bg-[#14161C] border-[#262A36] text-[#C7CDD8] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#9AA2B2]">
                {isPl
                  ? 'Tryb Proxy wyłącza ciężkie filtry rozmycia i ziarna podczas podglądu, nie wpływając na jakość eksportu.'
                  : 'Proxy mode skips heavy blur and grain overlays during preview without affecting final export quality.'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
