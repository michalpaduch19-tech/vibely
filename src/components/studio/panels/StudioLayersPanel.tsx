import React, { useState } from 'react';
import {
  Captions,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Music2,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { StudioDraftSegment, formatStudioTime } from '../../../utils/studio';
import {
  StudioMusicAttribution,
  StudioStickerLayer,
  StudioTextLayer,
} from '../../../types/vibe';
import { StudioTrackId, TrackControlMap } from '../../../utils/studioProTimeline';

interface StudioLayersPanelProps {
  language: 'pl' | 'en';
  segments: StudioDraftSegment[];
  selectedSegmentId: string | null;
  onSelectSegment: (id: string) => void;
  onRemoveSegment: (id: string) => void;
  textLayers: StudioTextLayer[];
  selectedTextId: string | null;
  onSelectText: (id: string) => void;
  onRemoveText: (id: string) => void;
  stickerLayers: StudioStickerLayer[];
  selectedStickerId: string | null;
  onSelectSticker: (id: string) => void;
  onRemoveSticker: (id: string) => void;
  subtitleCount: number;
  musicAttribution?: StudioMusicAttribution;
  onRemoveMusic: () => void;
  activeEffectsCount: number;
  onJumpToTool: (tool: 'media' | 'text' | 'stickers' | 'captions' | 'music' | 'effects') => void;
  trackStates: TrackControlMap;
  onToggleTrackHidden: (trackId: StudioTrackId) => void;
  onToggleTrackLocked: (trackId: StudioTrackId) => void;
  onSeekTo: (timeSec: number) => void;
}

export function StudioLayersPanel({
  language,
  segments,
  selectedSegmentId,
  onSelectSegment,
  onRemoveSegment,
  textLayers,
  selectedTextId,
  onSelectText,
  onRemoveText,
  stickerLayers,
  selectedStickerId,
  onSelectSticker,
  onRemoveSticker,
  subtitleCount,
  musicAttribution,
  onRemoveMusic,
  activeEffectsCount,
  onJumpToTool,
  trackStates,
  onToggleTrackHidden,
  onToggleTrackLocked,
  onSeekTo,
}: StudioLayersPanelProps) {
  const isPl = language === 'pl';
  const [showAdvancedTracks, setShowAdvancedTracks] = useState(false);

  const trackMeta: Array<{ id: StudioTrackId; label: string }> = [
    { id: 'video', label: isPl ? 'Wideo' : 'Video' },
    { id: 'text', label: isPl ? 'Tekst' : 'Text' },
    { id: 'captions', label: isPl ? 'Napisy' : 'Captions' },
    { id: 'effects', label: isPl ? 'Efekty' : 'Effects' },
    { id: 'music', label: isPl ? 'Muzyka' : 'Music' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-white inline-flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-[#A78BFA]" />
          <span>{isPl ? 'Warstwy projektu' : 'Project Layers'}</span>
        </h3>
        <span className="text-[11px] font-mono-tabular text-[#9AA2B2]">
          {segments.length + textLayers.length + stickerLayers.length + (musicAttribution ? 1 : 0) + (subtitleCount > 0 ? 1 : 0)}
        </span>
      </div>

      {/* Text Layers */}
      <div className="rounded-[12px] border border-[#262A36] bg-[#111318] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>{isPl ? `Teksty (${textLayers.length})` : `Text (${textLayers.length})`}</span>
          </span>
          <button
            type="button"
            onClick={() => onJumpToTool('text')}
            className="text-[#A78BFA] hover:underline font-medium cursor-pointer"
          >
            + {isPl ? 'Dodaj' : 'Add'}
          </button>
        </div>
        {textLayers.length > 0 && (
          <div className="space-y-1">
            {textLayers.map((tl) => {
              const active = selectedTextId === tl.id;
              return (
                <div
                  key={tl.id}
                  onClick={() => {
                    onSelectText(tl.id);
                    onSeekTo(tl.startTime);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectText(tl.id);
                      onSeekTo(tl.startTime);
                    }
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                    active
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                      : 'border-[#262A36] bg-[#14161C] text-[#CBD5E1]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{tl.text || (isPl ? 'Pusty tekst' : 'Empty text')}</p>
                    <p className="text-[10px] font-mono-tabular text-[#9AA2B2]">
                      {formatStudioTime(tl.startTime)} – {formatStudioTime(tl.endTime)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveText(tl.id);
                    }}
                    aria-label={isPl ? 'Usuń tekst' : 'Remove text'}
                    className="p-1 text-[#9AA2B2] hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Stickers */}
      <div className="rounded-[12px] border border-[#262A36] bg-[#111318] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5">
            <Smile className="w-3.5 h-3.5 text-[#20D6C7]" />
            <span>{isPl ? `Naklejki (${stickerLayers.length})` : `Stickers (${stickerLayers.length})`}</span>
          </span>
          <button
            type="button"
            onClick={() => onJumpToTool('stickers')}
            className="text-[#20D6C7] hover:underline font-medium cursor-pointer"
          >
            + {isPl ? 'Dodaj' : 'Add'}
          </button>
        </div>
        {stickerLayers.length > 0 && (
          <div className="space-y-1">
            {stickerLayers.map((st) => {
              const active = selectedStickerId === st.id;
              return (
                <div
                  key={st.id}
                  onClick={() => {
                    onSelectSticker(st.id);
                    onSeekTo(st.startTime);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectSticker(st.id);
                      onSeekTo(st.startTime);
                    }
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                    active
                      ? 'border-[#20D6C7] bg-[#20D6C7]/15 text-white'
                      : 'border-[#262A36] bg-[#14161C] text-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{st.glyph}</span>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{st.label}</p>
                      <p className="text-[10px] font-mono-tabular text-[#9AA2B2]">
                        {formatStudioTime(st.startTime)} – {formatStudioTime(st.endTime)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSticker(st.id);
                    }}
                    aria-label={isPl ? 'Usuń naklejkę' : 'Remove sticker'}
                    className="p-1 text-[#9AA2B2] hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Layer Links: Subtitles, Effects, Music */}
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          onClick={() => onJumpToTool('captions')}
          className="flex items-center justify-between px-3 py-2 rounded-[11px] border border-[#262A36] bg-[#111318] hover:border-[#8B5CF6]/50 text-xs text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Captions className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>{isPl ? 'Napisy AI' : 'AI Captions'}</span>
          </span>
          <span className="text-[11px] font-mono-tabular text-[#9AA2B2]">
            {subtitleCount > 0 ? subtitleCount : (isPl ? 'Brak' : 'None')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onJumpToTool('effects')}
          className="flex items-center justify-between px-3 py-2 rounded-[11px] border border-[#262A36] bg-[#111318] hover:border-[#8B5CF6]/50 text-xs text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#F5C451]" />
            <span>{isPl ? 'Efekty wizualne' : 'Visual Effects'}</span>
          </span>
          <span className="text-[11px] font-mono-tabular text-[#9AA2B2]">
            {activeEffectsCount > 0 ? `${activeEffectsCount} ON` : (isPl ? 'Brak' : 'None')}
          </span>
        </button>

        <div className="flex items-center justify-between px-3 py-2 rounded-[11px] border border-[#262A36] bg-[#111318] text-xs text-white">
          <button
            type="button"
            onClick={() => onJumpToTool('music')}
            className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
          >
            <Music2 className="w-3.5 h-3.5 text-[#20D6C7] shrink-0" />
            <span className="truncate">
              {musicAttribution?.title || (isPl ? 'Dodaj muzykę' : 'Add music')}
            </span>
          </button>
          {musicAttribution && (
            <button
              type="button"
              onClick={onRemoveMusic}
              aria-label={isPl ? 'Usuń muzykę' : 'Remove music'}
              className="p-1 text-[#9AA2B2] hover:text-rose-400 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Video / Photo Clips */}
      <div className="rounded-[12px] border border-[#262A36] bg-[#111318] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>{isPl ? `Klipy (${segments.length})` : `Clips (${segments.length})`}</span>
          </span>
          <button
            type="button"
            onClick={() => onJumpToTool('media')}
            className="text-[#A78BFA] hover:underline font-medium cursor-pointer"
          >
            + {isPl ? 'Dodaj' : 'Add'}
          </button>
        </div>
        <div className="space-y-1">
          {segments.map((seg, idx) => (
            <div
              key={seg.id}
              onClick={() => onSelectSegment(seg.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectSegment(seg.id);
              }}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                selectedSegmentId === seg.id
                  ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                  : 'border-[#262A36] bg-[#14161C] text-[#CBD5E1]'
              }`}
            >
              <span className="truncate">
                #{idx + 1} · {seg.kind === 'video' ? (isPl ? 'Wideo' : 'Video') : (isPl ? 'Zdjęcie' : 'Photo')}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveSegment(seg.id);
                }}
                aria-label={isPl ? 'Usuń klip' : 'Remove clip'}
                className="p-1 text-[#9AA2B2] hover:text-rose-400 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Advanced Track Controls */}
      <div className="rounded-[12px] border border-[#262A36] bg-[#0D0E12] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedTracks((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-[#9AA2B2] hover:text-white cursor-pointer"
        >
          <span>{isPl ? 'Zaawansowane (widoczność i blokada ścieżek)' : 'Advanced (track hide & lock)'}</span>
          {showAdvancedTracks ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showAdvancedTracks && (
          <div className="px-3 pb-2.5 space-y-1.5 border-t border-[#262A36] pt-2">
            {trackMeta.map((tr) => {
              const st = trackStates[tr.id] ?? { locked: false, hidden: false };
              return (
                <div key={tr.id} className="flex items-center justify-between text-xs text-[#CBD5E1]">
                  <span>{tr.label}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleTrackHidden(tr.id)}
                      className={`w-7 h-7 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                        st.hidden
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                          : 'border-[#262A36] bg-[#14161C] text-[#9AA2B2]'
                      }`}
                    >
                      {st.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrackLocked(tr.id)}
                      className={`w-7 h-7 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                        st.locked
                          ? 'border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#C4B5FD]'
                          : 'border-[#262A36] bg-[#14161C] text-[#9AA2B2]'
                      }`}
                    >
                      {st.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
