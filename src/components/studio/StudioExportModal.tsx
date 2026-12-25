import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Crown,
  Download,
  Film,
  ImageDown,
  Languages,
  Layers,
  Plus,
  Rocket,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { StudioAspectRatio } from '../../types/vibe';
import { formatStudioTime } from '../../utils/studio';
import {
  computeExportDimensions,
  estimateExportSizeBytes,
  getSupportedExportCapabilities,
  StudioExportResult,
  StudioImageExportFormat,
} from '../../utils/studioExport';
import {
  deleteExportPreset,
  loadExportPresets,
  saveExportPreset,
  StudioExportFormat,
  StudioExportFps,
  StudioExportPreset,
  StudioExportQuality,
} from '../../utils/studioPreferences';
import {
  downloadSubtitleFile,
  ProSubtitleCue,
  STUDIO_SUBTITLE_LANGUAGES,
} from '../../data/studioSubtitlesPro';
import { Button } from '../ui/Button';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';

type ExportCodecPref = 'auto' | 'h264' | 'vp9' | 'vp8' | 'av1';
type AudioBitrateKbps = 128 | 192 | 320;

export interface StudioExportRenderOptions {
  quality: StudioExportQuality;
  fps: StudioExportFps;
  format: StudioExportFormat;
  burnInCaptions?: boolean;
  bitrateMbpsOverride?: number;
  audioBitrateKbps?: AudioBitrateKbps;
  codecPref?: ExportCodecPref;
  aspectRatioOverride?: StudioAspectRatio;
}

interface StudioExportModalProps {
  open: boolean;
  language: 'pl' | 'en';
  title: string;
  aspectRatio: StudioAspectRatio;
  totalDuration: number;
  quality: StudioExportQuality;
  onChangeQuality: (q: StudioExportQuality) => void;
  onClose: () => void;
  onExportFramePng: () => Promise<void>;
  onExportImage?: (format: StudioImageExportFormat) => Promise<void>;
  onStartRender: (
    opts: StudioExportRenderOptions,
    onProgress: (pct: number) => void,
    signal: AbortSignal
  ) => Promise<StudioExportResult>;
  onGoToPublish: (result: StudioExportResult) => void;
  subtitleCues?: ProSubtitleCue[];
  burnInCaptions?: boolean;
  onChangeBurnInCaptions?: (next: boolean) => void;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
}

const QUALITY_OPTIONS: StudioExportQuality[] = ['720p', '1080p', '1440p', '4k'];
const FPS_OPTIONS: StudioExportFps[] = [24, 25, 30, 50, 60];
const VERSION_RATIOS: Array<{ id: StudioAspectRatio; label: string }> = [
  { id: '9:16', label: '9:16 (TikTok / Reels)' },
  { id: '4:5', label: '4:5 (Feed)' },
  { id: '1:1', label: '1:1 (Square)' },
  { id: '16:9', label: '16:9 (YouTube)' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StudioExportModal({
  open,
  language,
  title,
  aspectRatio,
  totalDuration,
  quality,
  onChangeQuality,
  onClose,
  onExportFramePng,
  onExportImage,
  onStartRender,
  onGoToPublish,
  subtitleCues,
  burnInCaptions = true,
  onChangeBurnInCaptions,
  isPremium = true,
  onOpenPremium,
  onInspectPremiumFeature,
}: StudioExportModalProps) {
  const isPl = language === 'pl';
  const caps = useMemo(() => getSupportedExportCapabilities(), []);

  const [fps, setFps] = useState<StudioExportFps>(30);
  const [highBitrateMode, setHighBitrateMode] = useState(false);
  const [customBitrateMbps, setCustomBitrateMbps] = useState(50);
  const [codecPref, setCodecPref] = useState<ExportCodecPref>('auto');
  const [audioBitrateKbps, setAudioBitrateKbps] = useState<AudioBitrateKbps>(192);
  const [format, setFormat] = useState<StudioExportFormat>(() =>
    caps.supportsMp4 ? 'mp4' : 'webm'
  );
  const [selectedVersions, setSelectedVersions] = useState<StudioAspectRatio[]>([aspectRatio]);
  const [selectedSubLangs, setSelectedSubLangs] = useState<string[]>(['pl', 'en']);
  const [presets, setPresets] = useState<StudioExportPreset[]>(() => loadExportPresets());
  const [newPresetName, setNewPresetName] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [renderLabel, setRenderLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Array<StudioExportResult & { versionRatio: StudioAspectRatio }>>([]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setRendering(false);
      setProgress(0);
      setRenderLabel(null);
      setError(null);
      return;
    }
    setSelectedVersions([aspectRatio]);
  }, [open, aspectRatio]);

  if (!open) return null;

  const dims = computeExportDimensions(aspectRatio, quality, fps);
  const effectiveBitrateMbps = highBitrateMode
    ? customBitrateMbps
    : Number((dims.bitrate / 1_000_000).toFixed(1));
  const estBytes = highBitrateMode
    ? Math.max(100_000, Math.round(((customBitrateMbps * 1_000_000) / 8) * Math.max(1, totalDuration) * 0.85))
    : estimateExportSizeBytes(totalDuration, quality, fps);

  const hasPremiumExportSelected =
    !isPremium &&
    (quality === '1440p' ||
      quality === '4k' ||
      fps >= 50 ||
      highBitrateMode ||
      selectedVersions.length > 1 ||
      codecPref !== 'auto' ||
      audioBitrateKbps > 192);

  const inspectExportPremium = () => {
    if (onInspectPremiumFeature) {
      onInspectPremiumFeature('export_pro');
    } else {
      onOpenPremium?.();
    }
  };

  const toggleVersion = (ratio: StudioAspectRatio) => {
    setSelectedVersions((prev) => {
      if (prev.includes(ratio)) {
        return prev.length > 1 ? prev.filter((r) => r !== ratio) : prev;
      }
      return [...prev, ratio];
    });
  };

  const toggleSubLang = (code: string) => {
    setSelectedSubLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSaveExportPreset = () => {
    if (!newPresetName.trim()) return;
    setPresets(
      saveExportPreset({
        name: newPresetName.trim(),
        quality,
        fps,
        format,
        bitrateMbps: Math.round(effectiveBitrateMbps),
        audioBitrateKbps,
        codecPref,
      })
    );
    setNewPresetName('');
  };

  const handleApplyExportPreset = (preset: StudioExportPreset) => {
    onChangeQuality(preset.quality);
    setFps(preset.fps);
    setFormat(preset.format);
    setCodecPref(preset.codecPref);
    setAudioBitrateKbps(preset.audioBitrateKbps);
    if (preset.bitrateMbps >= 20) {
      setHighBitrateMode(true);
      setCustomBitrateMbps(Math.min(65, Math.max(12, preset.bitrateMbps)));
    } else {
      setHighBitrateMode(false);
    }
  };

  const handleRunRender = async () => {
    setRendering(true);
    setError(null);
    setResults([]);
    setProgress(1);
    const controller = new AbortController();
    abortRef.current = controller;
    const targets = selectedVersions.length > 0 ? selectedVersions : [aspectRatio];
    const doneList: Array<StudioExportResult & { versionRatio: StudioAspectRatio }> = [];
    try {
      for (let i = 0; i < targets.length; i++) {
        const targetRatio = targets[i];
        setRenderLabel(
          targets.length > 1
            ? `${isPl ? 'Wersja' : 'Version'} ${i + 1}/${targets.length} · ${targetRatio}`
            : null
        );
        const rendered = await onStartRender(
          {
            quality,
            fps,
            format,
            burnInCaptions,
            bitrateMbpsOverride: highBitrateMode ? customBitrateMbps : undefined,
            audioBitrateKbps,
            codecPref,
            aspectRatioOverride: targetRatio,
          },
          (pct) => {
            const overall = Math.round(((i * 100 + pct) / targets.length));
            setProgress(overall);
          },
          controller.signal
        );
        doneList.push({ ...rendered, versionRatio: targetRatio });
      }
      setResults(doneList);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError(isPl ? 'Eksport został anulowany.' : 'Export was canceled.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się wyrenderować wideo.'
            : 'Failed to render video.'
        );
      }
    } finally {
      setRendering(false);
      setRenderLabel(null);
      abortRef.current = null;
    }
  };

  const handleDownloadResult = (res: StudioExportResult) => {
    const a = document.createElement('a');
    a.href = res.objectUrl;
    a.download = res.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleExportMultilangSubtitles = (ext: 'srt' | 'vtt') => {
    if (!subtitleCues || subtitleCues.length === 0) return;
    const langs = selectedSubLangs.length > 0 ? selectedSubLangs : ['pl'];
    langs.forEach((code) => {
      downloadSubtitleFile(subtitleCues, ext, `${title || 'vibely-clip'}-${code}`);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Eksportuj film' : 'Export video'}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-xl rounded-[20px] border border-[#292936] bg-[#14141C] text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#292936]">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#20D6C7]" />
            <h3 className="font-display text-base font-bold">
              {isPl ? 'Eksport Studio' : 'Export Studio'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              if (rendering) abortRef.current?.abort();
              onClose();
            }}
            aria-label={isPl ? 'Zamknij' : 'Close'}
            className="w-8 h-8 rounded-lg hover:bg-[#1B1B26] inline-flex items-center justify-center text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82dvh] overflow-y-auto">
          {results.length === 0 ? (
            <>
              {/* Saved Export Presets (Premium) */}
              {(presets.length > 0 || isPremium) && (
                <div className="space-y-2 rounded-[14px] border border-[#262A36] bg-[#0D0E12] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#C4B5FD] inline-flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isPl ? 'Presety eksportu' : 'Export presets'}</span>
                      {!isPremium && <Crown className="w-3 h-3 text-[#F5C451]" />}
                    </span>
                  </div>
                  {presets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {presets.map((p) => (
                        <div key={p.id} className="inline-flex items-center rounded-lg border border-[#262A36] bg-[#14161C] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleApplyExportPreset(p)}
                            className="px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#8B5CF6]/20 cursor-pointer"
                          >
                            {p.name} · {p.quality}/{p.fps}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPresets(deleteExportPreset(p.id))}
                            aria-label={isPl ? 'Usuń preset' : 'Delete preset'}
                            className="px-1.5 py-1 text-[#9AA2B2] hover:text-rose-400 border-l border-[#262A36] cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveExportPreset();
                      }}
                      placeholder={isPl ? 'Zapisz obecne ustawienia jako preset...' : 'Save current settings as preset...'}
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[#14161C] border border-[#262A36] text-[11px] text-white placeholder:text-[#7E8799] focus:outline-none focus:border-[#8B5CF6]"
                    />
                    <button
                      type="button"
                      disabled={!newPresetName.trim()}
                      onClick={handleSaveExportPreset}
                      className="h-8 px-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isPl ? 'Zapisz' : 'Save'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Resolution */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white">
                  {isPl ? 'Rozdzielczość' : 'Resolution'}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {QUALITY_OPTIONS.map((q) => {
                    const active = quality === q;
                    const isProQ = !isPremium && (q === '1440p' || q === '4k');
                    return (
                      <button
                        key={q}
                        type="button"
                        disabled={rendering}
                        onClick={() => onChangeQuality(q)}
                        className={`h-10 rounded-[12px] border text-xs font-mono-tabular font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1 ${
                          active
                            ? 'bg-[#8B5CF6] text-white border-transparent shadow-sm shadow-[#8B5CF6]/40'
                            : isProQ
                            ? 'bg-[#18171E] text-[#F5C451] border-[#F5C451]/35 hover:border-[#F5C451]'
                            : 'bg-[#1B1E26] text-[#9AA2B2] border-[#262A36] hover:text-white'
                        }`}
                      >
                        {isProQ && <Crown className="w-3 h-3 shrink-0" />}
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white">
                  {isPl ? 'Liczba klatek (FPS)' : 'Frame rate (FPS)'}
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {FPS_OPTIONS.map((val) => {
                    const isProFps = !isPremium && val >= 50;
                    return (
                      <button
                        key={val}
                        type="button"
                        disabled={rendering}
                        onClick={() => setFps(val)}
                        className={`h-9 rounded-[10px] border text-xs font-mono-tabular font-semibold cursor-pointer transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-0.5 ${
                          fps === val
                            ? 'bg-[#8B5CF6] text-white border-transparent'
                            : isProFps
                            ? 'bg-[#18171E] text-[#F5C451] border-[#F5C451]/35 hover:border-[#F5C451]'
                            : 'bg-[#1B1E26] text-[#9AA2B2] border-[#262A36] hover:text-white'
                        }`}
                      >
                        {isProFps && <Crown className="w-2.5 h-2.5 shrink-0" />}
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bitrate profile & High Bitrate up to 65 Mbps */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white">
                  {isPl ? 'Profil bitrate' : 'Bitrate profile'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={rendering}
                    onClick={() => setHighBitrateMode(false)}
                    className={`h-9 rounded-[10px] border text-xs font-semibold cursor-pointer transition-colors ${
                      !highBitrateMode
                        ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                        : 'bg-[#1B1E26] border-[#262A36] text-[#9AA2B2] hover:text-white'
                    }`}
                  >
                    {isPl ? 'Standard (FREE)' : 'Standard (FREE)'}
                  </button>
                  <button
                    type="button"
                    disabled={rendering}
                    onClick={() => setHighBitrateMode(true)}
                    className={`h-9 rounded-[10px] border text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1 transition-colors ${
                      highBitrateMode
                        ? 'bg-[#F5C451]/15 border-[#F5C451] text-[#F5C451]'
                        : 'bg-[#18171E] border-[#F5C451]/35 text-[#F5C451]/90 hover:border-[#F5C451]'
                    }`}
                  >
                    {!isPremium && <Crown className="w-3 h-3 shrink-0" />}
                    <span>{isPl ? 'Wysoki (do 65 Mbps)' : 'High (up to 65 Mbps)'}</span>
                  </button>
                </div>

                {highBitrateMode && (
                  <div className="rounded-[12px] border border-[#F5C451]/30 bg-[#18171E] p-3 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#E2E8F0]">{isPl ? 'Docelowy bitrate wideo' : 'Target video bitrate'}</span>
                      <strong className="font-mono-tabular text-[#F5C451]">{customBitrateMbps} Mbps</strong>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={65}
                      step={2}
                      value={customBitrateMbps}
                      onChange={(e) => setCustomBitrateMbps(Number(e.target.value))}
                      className="w-full accent-[#F5C451]"
                    />
                    <p className="text-[10px] text-[#9AA2B2]">
                      {isPl
                        ? 'Rzeczywisty bitrate zależy od możliwości przeglądarki, kodeka i materiału źródłowego.'
                        : 'Effective bitrate depends on browser encoder, codec, and source footage.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Advanced Codec & Audio Quality Toggle */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="text-xs font-semibold text-[#C4B5FD] inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {showAdvanced
                      ? isPl ? 'Ukryj zaawansowane ustawienia kodeka' : 'Hide advanced codec settings'
                      : isPl ? 'Zaawansowane ustawienia kodeka i audio' : 'Advanced codec & audio settings'}
                  </span>
                  {!isPremium && <Crown className="w-3 h-3 text-[#F5C451]" />}
                </button>

                {showAdvanced && (
                  <div className="rounded-[12px] border border-[#262A36] bg-[#0D0E12] p-3 space-y-3">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#9AA2B2]">
                        {isPl ? 'Preferowany kodek wideo' : 'Preferred video codec'}
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(
                          [
                            { id: 'auto', label: 'Auto', ok: true },
                            { id: 'h264', label: 'H.264', ok: caps.supportsMp4 },
                            { id: 'vp9', label: 'VP9', ok: caps.supportsVp9 },
                            { id: 'vp8', label: 'VP8', ok: caps.supportsVp8 },
                            { id: 'av1', label: 'AV1', ok: caps.supportsAv1 },
                          ] as Array<{ id: ExportCodecPref; label: string; ok: boolean }>
                        ).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            disabled={!c.ok}
                            onClick={() => setCodecPref(c.id)}
                            className={`h-8 rounded-lg border text-[10px] font-mono-tabular font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                              codecPref === c.id
                                ? 'bg-[#8B5CF6] text-white border-transparent'
                                : 'bg-[#14161C] text-[#9AA2B2] border-[#262A36]'
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#9AA2B2]">
                        {isPl ? 'Jakość audio' : 'Audio bitrate'}
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([128, 192, 320] as AudioBitrateKbps[]).map((kbps) => (
                          <button
                            key={kbps}
                            type="button"
                            onClick={() => setAudioBitrateKbps(kbps)}
                            className={`h-8 rounded-lg border text-[10px] font-mono-tabular font-semibold cursor-pointer ${
                              audioBitrateKbps === kbps
                                ? 'bg-[#20D6C7]/20 border-[#20D6C7] text-[#20D6C7]'
                                : 'bg-[#14161C] text-[#9AA2B2] border-[#262A36]'
                            }`}
                          >
                            {kbps} kbps
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-version Batch Export (Premium) */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>{isPl ? 'Eksport kilku wersji filmu' : 'Multi-version export'}</span>
                  {!isPremium && <Crown className="w-3 h-3 text-[#F5C451]" />}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {VERSION_RATIOS.map((vr) => {
                    const checked = selectedVersions.includes(vr.id);
                    return (
                      <button
                        key={vr.id}
                        type="button"
                        onClick={() => toggleVersion(vr.id)}
                        className={`h-9 px-2.5 rounded-[10px] border text-[11px] font-medium text-left flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                            : 'bg-[#1B1E26] border-[#262A36] text-[#9AA2B2] hover:text-white'
                        }`}
                      >
                        <span className="truncate">{vr.label}</span>
                        <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[9px] shrink-0 ${checked ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white' : 'border-[#4B5563]'}`}>
                          {checked ? '✓' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasPremiumExportSelected && (
                <div className="rounded-[12px] border border-[#F5C451]/35 bg-[#18171E] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>{isPl ? 'Podgląd ustawień PREMIUM' : 'PREMIUM export preview'}</span>
                    </p>
                    <p className="text-[11px] text-[#9AA2B2]">
                      {isPl
                        ? '1440p, 4K, 60 FPS, wysoki bitrate do 65 Mbps, kodeki Pro i eksport wielu wersji odblokujesz w PREMIUM.'
                        : 'Unlock 1440p, 4K, 60 FPS, up to 65 Mbps bitrate, Pro codecs, and batch versions with PREMIUM.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeQuality('1080p');
                        setFps(30);
                        setHighBitrateMode(false);
                        setCodecPref('auto');
                        setAudioBitrateKbps(192);
                        setSelectedVersions([aspectRatio]);
                      }}
                      className="min-h-[32px] px-2.5 rounded-[9px] border border-[#262A36] bg-[#14161C] text-[11px] text-[#C7CDD8] hover:text-white cursor-pointer"
                    >
                      1080p (FREE)
                    </button>
                    <button
                      type="button"
                      onClick={inspectExportPremium}
                      className="min-h-[32px] px-2.5 rounded-[9px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Crown className="w-3 h-3" />
                      <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Container Format */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-white">
                  {isPl ? 'Format pliku' : 'Output format'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={rendering || !caps.supportsMp4}
                    onClick={() => setFormat('mp4')}
                    className={`p-3 rounded-[12px] border text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      format === 'mp4'
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                        : 'border-[#292936] bg-[#1B1B26] text-[#A1A1AA]'
                    }`}
                  >
                    <p className="text-xs font-bold font-mono-tabular">MP4 (H.264)</p>
                    <p className="text-[10px] mt-0.5">
                      {caps.supportsMp4 ? (isPl ? 'Obsługiwane' : 'Supported') : (isPl ? 'Niedostępne' : 'Unsupported')}
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={rendering || !caps.supportsWebm}
                    onClick={() => setFormat('webm')}
                    className={`p-3 rounded-[12px] border text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      format === 'webm'
                        ? 'border-[#20D6C7] bg-[#20D6C7]/15 text-white'
                        : 'border-[#292936] bg-[#1B1B26] text-[#A1A1AA]'
                    }`}
                  >
                    <p className="text-xs font-bold font-mono-tabular">WebM (VP9/VP8)</p>
                    <p className="text-[10px] mt-0.5">
                      {caps.supportsWebm ? (isPl ? 'Natywne' : 'Native') : (isPl ? 'Niedostępne' : 'Unsupported')}
                    </p>
                  </button>
                </div>
              </div>

              {/* Subtitles Export Mode & Multilingual SRT/VTT */}
              {subtitleCues && subtitleCues.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#20D6C7]" />
                    <span>{isPl ? `Napisy przy eksporcie (${subtitleCues.length})` : `Subtitles on export (${subtitleCues.length})`}</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeBurnInCaptions?.(true)}
                      className={`h-9 rounded-[10px] border text-[11px] font-semibold cursor-pointer ${
                        burnInCaptions
                          ? 'bg-[#20D6C7]/15 border-[#20D6C7] text-[#20D6C7]'
                          : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA]'
                      }`}
                    >
                      {isPl ? 'Wypalone w filmie' : 'Burned-in'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeBurnInCaptions?.(false)}
                      className={`h-9 rounded-[10px] border text-[11px] font-semibold cursor-pointer ${
                        !burnInCaptions
                          ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                          : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA]'
                      }`}
                    >
                      {isPl ? 'Osobny plik' : 'Separate file'}
                    </button>
                  </div>

                  {/* Quick multilingual export pack selector */}
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {STUDIO_SUBTITLE_LANGUAGES.slice(0, 10).map((lang) => {
                      const active = selectedSubLangs.includes(lang.code);
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => toggleSubLang(lang.code)}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular uppercase cursor-pointer ${
                            active
                              ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                              : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2]'
                          }`}
                        >
                          {lang.code}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportMultilangSubtitles('srt')}
                      className="h-8 rounded-[9px] border border-[#292936] bg-[#1B1B26] hover:border-[#20D6C7] text-[11px] font-mono-tabular font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-[#20D6C7]" />
                      <span>.SRT ({selectedSubLangs.length || 1})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportMultilangSubtitles('vtt')}
                      className="h-8 rounded-[9px] border border-[#292936] bg-[#1B1B26] hover:border-[#8B5CF6] text-[11px] font-mono-tabular font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-[#8B5CF6]" />
                      <span>.VTT ({selectedSubLangs.length || 1})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="rounded-[14px] border border-[#292936] bg-[#09090D] p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>{isPl ? 'Projekt' : 'Project'}</span>
                  <strong className="text-white truncate max-w-[200px]">
                    {title || 'vibely-clip'}
                  </strong>
                </div>
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>{isPl ? 'Wymiary, FPS i wersje' : 'Size, FPS & versions'}</span>
                  <strong className="text-white font-mono-tabular">
                    {dims.width}×{dims.height} · {fps}fps · ×{selectedVersions.length}
                  </strong>
                </div>
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>{isPl ? 'Bitrate / Audio' : 'Bitrate / Audio'}</span>
                  <strong className="text-[#A78BFA] font-mono-tabular tabular-nums">
                    {effectiveBitrateMbps} Mbps · {audioBitrateKbps} kbps
                  </strong>
                </div>
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>{isPl ? 'Szacowany rozmiar' : 'Estimated size'}</span>
                  <strong className="text-[#20D6C7] font-mono-tabular">
                    ~{formatBytes(estBytes * selectedVersions.length)}
                  </strong>
                </div>
              </div>

              {rendering && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#20D6C7] font-semibold">
                      {renderLabel || (isPl ? 'Renderowanie klatek...' : 'Rendering frames...')}
                    </span>
                    <span className="font-mono-tabular text-white">{progress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#292936] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-[12px] bg-[#EF4444]/10 border border-[#EF4444]/35 text-xs text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444] mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                {rendering ? (
                  <Button
                    variant="danger"
                    className="w-full"
                    onClick={() => abortRef.current?.abort()}
                  >
                    {isPl ? 'Anuluj eksport' : 'Cancel export'}
                  </Button>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#A1A1AA] inline-flex items-center gap-1.5">
                        <ImageDown className="w-3.5 h-3.5 text-[#20D6C7]" />
                        {isPl ? 'Klatka (FREE):' : 'Frame (FREE):'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['jpg', 'png', 'webp'] as StudioImageExportFormat[]).map((imgFmt) => (
                          <button
                            key={imgFmt}
                            type="button"
                            onClick={() =>
                              void (onExportImage
                                ? onExportImage(imgFmt)
                                : onExportFramePng())
                            }
                            className="min-h-[34px] px-3 rounded-[10px] border border-[#292936] bg-[#1B1B26] hover:border-[#20D6C7] text-[11px] font-mono-tabular font-bold uppercase text-white cursor-pointer"
                          >
                            {imgFmt}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Button
                      disabled={!caps.supportsMediaRecorder || hasPremiumExportSelected}
                      leftIcon={hasPremiumExportSelected ? <Crown className="w-4 h-4 text-[#F5C451]" /> : <Download className="w-4 h-4" />}
                      onClick={() => void handleRunRender()}
                      className="w-full rounded-[12px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold border-0"
                    >
                      {hasPremiumExportSelected
                        ? isPl
                          ? 'Wybierz 1080p · 30 FPS (FREE) lub odblokuj PREMIUM'
                          : 'Switch to 1080p · 30 FPS (FREE) or unlock PREMIUM'
                        : selectedVersions.length > 1
                        ? isPl
                          ? `Eksportuj ${selectedVersions.length} wersje (${format.toUpperCase()})`
                          : `Export ${selectedVersions.length} versions (${format.toUpperCase()})`
                        : isPl
                        ? `Eksportuj wideo (${format.toUpperCase()})`
                        : `Export video (${format.toUpperCase()})`}
                    </Button>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-[16px] border border-[#22C55E]/40 bg-[#22C55E]/10 flex items-center gap-3">
                <CheckCircle2 className="w-7 h-7 text-[#22C55E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">
                    {isPl
                      ? results.length > 1
                        ? `Wyeksportowano ${results.length} wersje!`
                        : 'Eksport zakończony pomyślnie'
                      : results.length > 1
                      ? `Exported ${results.length} versions!`
                      : 'Export completed'}
                  </p>
                  <p className="text-xs text-[#A1A1AA] font-mono-tabular truncate">
                    {results[0].filename} · {formatBytes(results[0].fileSizeBytes)} · {results[0].width}×{results[0].height}
                  </p>
                </div>
              </div>

              <video
                src={results[0].objectUrl}
                controls
                playsInline
                className="w-full max-h-[240px] rounded-[14px] bg-black border border-[#292936]"
              />

              <div className="space-y-2">
                {results.map((res) => (
                  <div
                    key={res.filename + res.versionRatio}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-[12px] border border-[#292936] bg-[#1B1B26]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{res.versionRatio} · {res.width}×{res.height}</p>
                      <p className="text-[10px] font-mono-tabular text-[#9AA2B2]">{formatBytes(res.fileSizeBytes)}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => handleDownloadResult(res)}
                    >
                      {isPl ? 'Pobierz' : 'Download'}
                    </Button>
                  </div>
                ))}
              </div>

              <Button
                leftIcon={<Rocket className="w-4 h-4" />}
                onClick={() => onGoToPublish(results[0])}
                className="w-full rounded-[12px] bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D] font-bold border-0"
              >
                {isPl ? 'Przejdź do publikacji' : 'Go to publish'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
