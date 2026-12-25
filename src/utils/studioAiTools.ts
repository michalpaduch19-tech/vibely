import { StudioAspectRatio, StudioMusicAttribution } from '../types/vibe';
import { formatStudioTime, TimelineSlot } from './studio';
import { SmartCropMode } from './studioProTimeline';
import { ProSubtitleCue } from '../data/studioSubtitlesPro';

export type AiScriptStyle = 'dynamic' | 'storytelling' | 'tutorial' | 'cinematic' | 'comedy';

export interface AiStoryboardScene {
  id: string;
  timeLabel: string;
  timeSec: number;
  shotTypePl: string;
  shotTypeEn: string;
  visualPl: string;
  visualEn: string;
  linePl: string;
  lineEn: string;
}

export interface AiSceneRankItem {
  segmentId: string;
  index: number;
  score: number;
  rolePl: string;
  roleEn: string;
  reasonPl: string;
  reasonEn: string;
}

export interface AiAssistantSuggestion {
  id: string;
  category: 'cut' | 'length' | 'music' | 'captions';
  titlePl: string;
  titleEn: string;
  detailPl: string;
  detailEn: string;
  actionType: 'smart_crop' | 'duck_music' | 'trim_long' | 'add_captions' | 'add_marker';
  targetTimeSec?: number;
}

export interface AiRetentionCurveData {
  points: Array<{ t: number; pct: number }>;
  dropOffs: Array<{ timeSec: number; labelPl: string; labelEn: string }>;
  summaryPl: string;
  summaryEn: string;
}

export interface VoiceCleanupPreset {
  id: 'mild' | 'studio' | 'podcast' | 'deess';
  labelPl: string;
  labelEn: string;
  noiseReductionPct: number;
  voiceBoostVolume: number;
  descPl: string;
  descEn: string;
}

export const VOICE_CLEANUP_PRESETS: VoiceCleanupPreset[] = [
  {
    id: 'mild',
    labelPl: 'Delikatny',
    labelEn: 'Mild',
    noiseReductionPct: 35,
    voiceBoostVolume: 1.0,
    descPl: 'Usuwa lekki szum tła z zachowaniem naturalnej barwy głosu.',
    descEn: 'Removes light room hiss while keeping a natural vocal tone.',
  },
  {
    id: 'studio',
    labelPl: 'Studyjny',
    labelEn: 'Studio Vocal',
    noiseReductionPct: 65,
    voiceBoostVolume: 1.0,
    descPl: 'Wyraźne oczyszczenie i wyrównanie głosu do rolek oraz vlogów.',
    descEn: 'Balanced noise cleanup and clarity for reels and vlogs.',
  },
  {
    id: 'podcast',
    labelPl: 'Podcast Crisp',
    labelEn: 'Podcast Crisp',
    noiseReductionPct: 80,
    voiceBoostVolume: 1.0,
    descPl: 'Mocna izolacja mowy i ciepły środek dla nagrań dialogowych.',
    descEn: 'Strong speech isolation and crisp mids for spoken content.',
  },
  {
    id: 'deess',
    labelPl: 'Redukcja sybilantów',
    labelEn: 'De-ess Smooth',
    noiseReductionPct: 50,
    voiceBoostVolume: 0.95,
    descPl: 'Łagodzi ostre głoski „s/sz” i szum mikrofonu krawatowego.',
    descEn: 'Softens harsh sibilance from close lavalier microphones.',
  },
];

export interface AudioDuckingPreset {
  id: 'soft' | 'balanced' | 'strong';
  labelPl: string;
  labelEn: string;
  dbLabel: string;
  musicVolume: number;
}

export const AUDIO_DUCKING_PRESETS: AudioDuckingPreset[] = [
  { id: 'soft', labelPl: 'Lekkie', labelEn: 'Soft', dbLabel: '-6 dB', musicVolume: 0.45 },
  { id: 'balanced', labelPl: 'Zbalansowane', labelEn: 'Balanced', dbLabel: '-10 dB', musicVolume: 0.3 },
  { id: 'strong', labelPl: 'Mocne (lektor)', labelEn: 'Strong (VO)', dbLabel: '-14 dB', musicVolume: 0.18 },
];

export interface AiReframeProposal {
  id: string;
  ratio: StudioAspectRatio;
  cropMode: SmartCropMode;
  platformPl: string;
  platformEn: string;
  reasonPl: string;
  reasonEn: string;
}

export interface AiEditingSuggestion {
  id: string;
  areaPl: string;
  areaEn: string;
  tipPl: string;
  tipEn: string;
  actionType: 'add_marker' | 'duck_music' | 'set_crop_top' | 'open_captions' | 'enable_safe_grid';
  timeSec?: number;
}

export function buildLocalStoryboardProposals(
  topic: string,
  style: AiScriptStyle,
  targetDurationSec: number
): AiStoryboardScene[] {
  const safeTopic = topic.trim() || 'Twój film';
  const dur = Math.max(15, Math.min(300, targetDurationSec));
  const split = [0, Math.round(dur * 0.12), Math.round(dur * 0.42), Math.round(dur * 0.78)];

  const styleHintPl: Record<AiScriptStyle, string> = {
    dynamic: 'szybki montaż',
    storytelling: 'budowanie napięcia',
    tutorial: 'krok po kroku',
    cinematic: 'płynny ruch kamery',
    comedy: 'wyraźna puenta',
  };

  return [
    {
      id: 'sb_1',
      timeSec: split[0],
      timeLabel: formatStudioTime(split[0]),
      shotTypePl: 'Zbliżenie (Hook)',
      shotTypeEn: 'Close-up (Hook)',
      visualPl: `Mocne otwarcie (${styleHintPl[style]}): pokaż finałowy efekt tematu „${safeTopic}”.`,
      visualEn: `Strong opener (${style}): tease the payoff of "${safeTopic}".`,
      linePl: `Zanim zaczniesz z „${safeTopic}”, zobacz ten jeden szczegół.`,
      lineEn: `Before you start with "${safeTopic}", watch this detail.`,
    },
    {
      id: 'sb_2',
      timeSec: split[1],
      timeLabel: formatStudioTime(split[1]),
      shotTypePl: 'Półzbliżenie (Kontekst)',
      shotTypeEn: 'Medium Shot (Setup)',
      visualPl: 'Ujęcie z twarzą lub rękami w akcji — wyjaśnij punkt wyjścia.',
      visualEn: 'Subject on frame explaining the starting point.',
      linePl: 'Najwięcej osób pomija przygotowanie na samym początku.',
      lineEn: 'Most creators overlook setup right at the start.',
    },
    {
      id: 'sb_3',
      timeSec: split[2],
      timeLabel: formatStudioTime(split[2]),
      shotTypePl: 'Detal / B-roll',
      shotTypeEn: 'Detail / B-roll',
      visualPl: 'Przebitka z bliska na kluczowy moment procesu i zmianę kadru.',
      visualEn: 'Tight cutaway showing the key transformation step.',
      linePl: 'Kiedy skrócisz pauzy i wyrównasz kadr, tempo od razu rośnie.',
      lineEn: 'Once you trim pauses and align the shot, pacing snaps together.',
    },
    {
      id: 'sb_4',
      timeSec: split[3],
      timeLabel: formatStudioTime(split[3]),
      shotTypePl: 'Plan końcowy + CTA',
      shotTypeEn: 'Closing Shot + CTA',
      visualPl: 'Pokaż pełny rezultat i zostaw miejsce na napis końcowy.',
      visualEn: 'Show the full result with clean room for your CTA text.',
      linePl: 'Zapisz ten film i wróć do niego przy kolejnym montażu.',
      lineEn: 'Save this video and use it on your next edit.',
    },
  ];
}

export function buildAiSceneSelection(slots: TimelineSlot[]): AiSceneRankItem[] {
  if (slots.length === 0) return [];
  return slots
    .map((slot, idx) => {
      const isVideo = slot.segment.kind === 'video';
      const dur = slot.effectiveDuration;
      let score = isVideo ? 82 : 72;
      if (dur >= 1.8 && dur <= 5.5) score += 12;
      else if (dur > 9) score -= 8;
      if (slot.segment.filterPreset && slot.segment.filterPreset !== 'none') score += 3;
      if (idx === 0) score += 2;
      score = Math.min(98, Math.max(54, score));

      return {
        segmentId: slot.segment.id,
        index: idx,
        score,
        rolePl: score >= 90 ? 'Najlepszy Hook' : idx === slots.length - 1 ? 'Dobre zamknięcie' : 'Mocne ujęcie B-roll',
        roleEn: score >= 90 ? 'Best Hook' : idx === slots.length - 1 ? 'Strong Outro' : 'Solid B-roll',
        reasonPl:
          dur >= 1.8 && dur <= 5.5
            ? `Optymalna długość (${dur}s) i dobra dynamika ${isVideo ? 'ruchu' : 'kadru'}.`
            : dur > 9
            ? `Dłuższe ujęcie (${dur}s) — warto rozważyć podzielenie lub skrócenie.`
            : `Krótki akcent (${dur}s) świetny do szybkich przejść.`,
        reasonEn:
          dur >= 1.8 && dur <= 5.5
            ? `Ideal length (${dur}s) with strong ${isVideo ? 'motion' : 'framing'}.`
            : dur > 9
            ? `Long clip (${dur}s) — consider trimming or splitting.`
            : `Short punch (${dur}s) great for rhythmic cuts.`,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function buildAiVideoAssistantSuggestions(
  slots: TimelineSlot[],
  musicAttribution: StudioMusicAttribution | undefined,
  cues: ProSubtitleCue[],
  totalDuration: number
): AiAssistantSuggestion[] {
  const list: AiAssistantSuggestion[] = [];
  const longSlot = slots.find((s) => s.effectiveDuration > 7.5);
  if (longSlot) {
    list.push({
      id: 'ast_trim',
      category: 'length',
      titlePl: `Skróć lub podziel klip #${longSlot.index + 1}`,
      titleEn: `Tighten clip #${longSlot.index + 1}`,
      detailPl: `Klip trwa ${longSlot.effectiveDuration}s — dodaj marker cięcia w połowie, aby poprawić dynamikę.`,
      detailEn: `Clip runs ${longSlot.effectiveDuration}s — place a cut marker mid-way for stronger pacing.`,
      actionType: 'add_marker',
      targetTimeSec: Number((longSlot.startAt + longSlot.effectiveDuration / 2).toFixed(2)),
    });
  }
  if (musicAttribution?.title && !musicAttribution.duckOriginalAudio) {
    list.push({
      id: 'ast_duck',
      category: 'music',
      titlePl: 'Włącz Audio Ducking pod wypowiedź',
      titleEn: 'Enable Audio Ducking under speech',
      detailPl: 'Muzyka w tle gra pełną głośnością — przyciszenie poprawi czytelność głosu.',
      detailEn: 'Background music plays at full level — ducking boosts vocal clarity.',
      actionType: 'duck_music',
    });
  }
  if (cues.length === 0 && totalDuration >= 3) {
    list.push({
      id: 'ast_cap',
      category: 'captions',
      titlePl: 'Dodaj napisy na pierwsze 3 sekundy',
      titleEn: 'Add captions for the first 3 seconds',
      detailPl: 'Większość widzów ogląda bez dźwięku — otwórz edytor napisów AI Pro.',
      detailEn: 'Many viewers watch muted — open Captions AI Pro to add subtitles.',
      actionType: 'add_captions',
    });
  }
  list.push({
    id: 'ast_crop',
    category: 'cut',
    titlePl: 'Dopasuj kadr pod twarz / górę kadru',
    titleEn: 'Align framing to face / upper third',
    detailPl: 'Ustaw punkt Smart Crop na górną część kadru, aby napisy nie zasłaniały twarzy.',
    detailEn: 'Shift Smart Crop focus upward so captions leave faces clear.',
    actionType: 'smart_crop',
  });
  return list;
}

export function buildAiRetentionReport(
  slots: TimelineSlot[],
  hasHookText: boolean,
  hasCaptions: boolean,
  hasMusic: boolean,
  totalDuration: number
): AiRetentionCurveData {
  const dur = Math.max(5, totalDuration);
  const startBoost = hasHookText ? 98 : 89;
  const captionHold = hasCaptions ? 8 : 0;
  const musicHold = hasMusic ? 4 : 0;
  const cutCount = slots.length;

  const points = [
    { t: 0, pct: 100 },
    { t: 0.12, pct: startBoost },
    { t: 0.3, pct: Math.min(92, 68 + captionHold + Math.min(8, cutCount * 2)) },
    { t: 0.55, pct: Math.min(85, 55 + captionHold + musicHold) },
    { t: 0.8, pct: Math.min(78, 46 + captionHold + musicHold) },
    { t: 1, pct: Math.min(72, 41 + captionHold + musicHold) },
  ];

  const dropOffs: AiRetentionCurveData['dropOffs'] = [];
  if (!hasHookText) {
    dropOffs.push({
      timeSec: Math.min(2, Number((dur * 0.08).toFixed(1))),
      labelPl: 'Brak wyraźnego hooka tekstowego w 0–3s.',
      labelEn: 'Missing clear opening hook text in 0–3s.',
    });
  }
  const mid = Number((dur * 0.45).toFixed(1));
  dropOffs.push({
    timeSec: mid,
    labelPl: 'Potencjalny spadek uwagi — dodaj zmianę kadru, zoom lub napis.',
    labelEn: 'Likely mid-video dip — add a punch-in cut or fresh caption.',
  });
  if (dur >= 12) {
    dropOffs.push({
      timeSec: Number((dur * 0.78).toFixed(1)),
      labelPl: 'Warto przyspieszyć przejście do puenty i zakończenia (CTA).',
      labelEn: 'Tighten pacing before your closing payoff & CTA.',
    });
  }

  return {
    points,
    dropOffs,
    summaryPl: hasCaptions && hasHookText
      ? 'Dobre fundamenty retencji — dopracuj środek materiału krótkimi zmianami ujęć.'
      : 'Dodaj mocny tekst w pierwszych 3 sekundach oraz napisy, aby podnieść utrzymanie uwagi.',
    summaryEn: hasCaptions && hasHookText
      ? 'Strong retention base — keep mid-video energy up with crisp shot shifts.'
      : 'Adding a 0–3s text hook and synced captions can significantly boost retention.',
  };
}

export function buildAiReframeProposals(currentRatio: StudioAspectRatio): AiReframeProposal[] {
  const all: AiReframeProposal[] = [
    {
      id: 'rf_916',
      ratio: '9:16',
      cropMode: 'top',
      platformPl: 'TikTok / Reels / Shorts',
      platformEn: 'TikTok / Reels / Shorts',
      reasonPl: 'Pionowy kadr pełnoekranowy z punktem ostrości na twarzy.',
      reasonEn: 'Full vertical frame focused on face/upper third.',
    },
    {
      id: 'rf_45',
      ratio: '4:5',
      cropMode: 'top',
      platformPl: 'Instagram Feed',
      platformEn: 'Instagram Feed',
      reasonPl: 'Więcej przestrzeni w pionowym feedzie bez agresywnego cięcia boków.',
      reasonEn: 'Balanced portrait feed frame with minimal side cropping.',
    },
    {
      id: 'rf_11',
      ratio: '1:1',
      cropMode: 'center',
      platformPl: 'Kwadrat / Post',
      platformEn: 'Square / Post',
      reasonPl: 'Uniwersalny kadr centrowany idealny do szybkich porównań.',
      reasonEn: 'Universal centered crop ideal for carousels and feeds.',
    },
    {
      id: 'rf_169',
      ratio: '16:9',
      cropMode: 'center',
      platformPl: 'YouTube / Poziomy',
      platformEn: 'YouTube / Landscape',
      reasonPl: 'Szeroki kinowy kadr pod vlogi i dłuższe tutoriale.',
      reasonEn: 'Wide cinematic frame suited for vlogs and tutorials.',
    },
  ];
  return all.filter((item) => item.ratio !== currentRatio);
}

export function buildAiEditingSuggestions(params: {
  totalDuration: number;
  hasHookText: boolean;
  hasCaptions: boolean;
  hasMusic: boolean;
  isDucked: boolean;
  showSafeGrid: boolean;
}): AiEditingSuggestion[] {
  const list: AiEditingSuggestion[] = [];
  if (!params.showSafeGrid) {
    list.push({
      id: 'sg_grid',
      areaPl: 'Kompozycja',
      areaEn: 'Framing',
      tipPl: 'Włącz siatkę bezpiecznych stref, aby przyciski aplikacji nie zasłaniały napisów.',
      tipEn: 'Enable safe-zone grid so platform UI never overlaps your captions.',
      actionType: 'enable_safe_grid',
    });
  }
  if (!params.hasCaptions) {
    list.push({
      id: 'sg_cap',
      areaPl: 'Napisy',
      areaEn: 'Captions',
      tipPl: 'Wygeneruj napisy AI Pro, aby zatrzymać widzów oglądających bez dźwięku.',
      tipEn: 'Generate Captions AI Pro to keep muted viewers engaged.',
      actionType: 'open_captions',
    });
  }
  if (params.hasMusic && !params.isDucked) {
    list.push({
      id: 'sg_duck',
      areaPl: 'Audio',
      areaEn: 'Audio',
      tipPl: 'Przyciś muzykę w tle (Audio Ducking), żeby głos był wyraźny w całym filmie.',
      tipEn: 'Duck background music so speech stays clear throughout.',
      actionType: 'duck_music',
    });
  }
  list.push({
    id: 'sg_crop',
    areaPl: 'Kadr',
    areaEn: 'Crop',
    tipPl: 'Przesuń fokus Smart Crop na twarz / górną trzecią część kadru.',
    tipEn: 'Shift Smart Crop focus toward the face / upper third.',
    actionType: 'set_crop_top',
  });
  list.push({
    id: 'sg_cta',
    areaPl: 'Zakończenie',
    areaEn: 'Ending',
    tipPl: 'Dodaj marker przed końcówką (CTA), aby zsynchronizować napis końcowy.',
    tipEn: 'Place a marker near the ending to align your closing CTA.',
    actionType: 'add_marker',
    timeSec: Math.max(0, Number((params.totalDuration - 2.5).toFixed(1))),
  });
  return list;
}
