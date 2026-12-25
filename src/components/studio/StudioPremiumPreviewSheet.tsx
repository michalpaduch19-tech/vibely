import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Crown,
  Film,
  Layers,
  Laptop,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  STUDIO_FREE_BENEFITS,
  STUDIO_PREMIUM_BENEFITS,
  STUDIO_PREMIUM_FEATURES,
  StudioPremiumFeatureId,
} from '../../data/studioSubscription';
import { Button } from '../ui/Button';

interface StudioPremiumPreviewSheetProps {
  featureId: StudioPremiumFeatureId | null;
  language: 'pl' | 'en';
  isPremium: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

function FeatureVisualPreview({
  featureId,
  isPl,
}: {
  featureId: StudioPremiumFeatureId;
  isPl: boolean;
}) {
  if (featureId === 'overview') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-[#F4F5F8]">FREE</span>
            <span className="text-[11px] text-[#9AA2B2]">
              {isPl ? 'Pełna baza montażu' : 'Full core editing'}
            </span>
          </div>
          <ul className="space-y-1.5">
            {STUDIO_FREE_BENEFITS.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-[#C7CDD8]">
                <Check className="w-3.5 h-3.5 text-[#9AA2B2] shrink-0 mt-0.5" />
                <span>{isPl ? item.pl : item.en}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[14px] border border-[#F5C451]/40 bg-[#18171E] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#F5C451]">
              <Crown className="w-4 h-4" />
              <span>PREMIUM</span>
            </span>
            <span className="text-[11px] text-[#C4B5FD]">
              {isPl ? 'AI + 4K + Pro' : 'AI + 4K + Pro'}
            </span>
          </div>
          <ul className="space-y-1.5">
            {STUDIO_PREMIUM_BENEFITS.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-[#F4F5F8]">
                <Crown className="w-3 h-3 text-[#F5C451] shrink-0 mt-0.5" />
                <span>{isPl ? item.pl : item.en}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (featureId === 'ai_edit') {
    const cuts = [
      { label: '#1 Intro Hook', dur: '2.4s', fx: 'Zoom · Fade' },
      { label: '#2 Dynamic Cut', dur: '4.1s', fx: 'Slide · Beat' },
      { label: '#3 Detail Shot', dur: '3.2s', fx: 'Cinematic · Glow' },
      { label: '#4 Closing CTA', dur: '2.8s', fx: 'Fade · Text' },
    ];
    return (
      <div className="space-y-2">
        {cuts.map((cut) => (
          <div
            key={cut.label}
            className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F4F5F8] truncate">{cut.label}</p>
              <p className="text-[11px] text-[#9AA2B2]">{cut.fx}</p>
            </div>
            <span className="text-xs font-mono-tabular tabular-nums text-[#A78BFA] shrink-0">
              {cut.dur}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_script') {
    const beats = isPl
      ? [
          { t: '00:00–00:03', visual: 'Zbliżenie na gotowy efekt', vo: '„Sprawdź ten prosty trik, zanim nagrasz kolejną rolkę.”' },
          { t: '00:03–00:12', visual: 'Krótki montaż 3 kroków', vo: '„Najpierw ustaw kadr, potem przytnij pauzy i dodaj mocne napisy.”' },
          { t: '00:12–00:25', visual: 'Porównanie przed i po', vo: '„Różnica w utrzymaniu uwagi jest widoczna od pierwszej sekundy.”' },
          { t: '00:25–00:30', visual: 'Kadr końcowy + tekst', vo: '„Zapisz ten film na później i przetestuj na swoim klipie.”' },
        ]
      : [
          { t: '00:00–00:03', visual: 'Close-up of final result', vo: '“Try this quick fix before posting your next reel.”' },
          { t: '00:03–00:12', visual: 'Fast 3-step montage', vo: '“Frame your shot tight, cut dead pauses, and sync captions.”' },
          { t: '00:12–00:25', visual: 'Before & after split', vo: '“The pacing difference shows up in the very first second.”' },
          { t: '00:25–00:30', visual: 'Closing shot + CTA', vo: '“Save this for later and test it on your next clip.”' },
        ];
    return (
      <div className="space-y-2">
        {beats.map((b) => (
          <div
            key={b.t}
            className="rounded-[12px] border border-[#262A36] bg-[#14161C] p-3 space-y-1"
          >
            <div className="flex items-center gap-2 text-[11px] font-mono-tabular tabular-nums text-[#A78BFA]">
              <span>{b.t}</span>
              <span className="text-[#6B7280]">·</span>
              <span className="text-[#9AA2B2] font-sans">{b.visual}</span>
            </div>
            <p className="text-xs text-[#F4F5F8] leading-relaxed">{b.vo}</p>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_hook') {
    const hooks = isPl
      ? [
          { type: 'Ciekawość', text: '„Większość osób traci 70% widzów w pierwszych 2 sekundach — zobacz dlaczego.”' },
          { type: 'Kontrast', text: '„To samo ujęcie, ale dwa zupełnie różne rezultaty po 10 sekundach montażu.”' },
          { type: 'Pytanie', text: '„Chcesz wiedzieć, dlaczego Twoje rolki zatrzymują się po 300 wyświetleniach?”' },
        ]
      : [
          { type: 'Curiosity', text: '“Most edits lose viewers in the first 2 seconds — here is why.”' },
          { type: 'Contrast', text: '“Same clip, completely different energy after 10 seconds of pacing.”' },
          { type: 'Question', text: '“Want to know why viewers scroll right before your main point?”' },
        ];
    return (
      <div className="space-y-2">
        {hooks.map((h) => (
          <div
            key={h.type}
            className="rounded-[12px] border border-[#262A36] bg-[#14161C] p-3 space-y-1"
          >
            <span className="text-[11px] font-medium text-[#A78BFA]">{h.type}</span>
            <p className="text-xs text-[#F4F5F8] leading-relaxed">{h.text}</p>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_quality') {
    const metrics = [
      { label: isPl ? 'Ostrość i kadr' : 'Framing & clarity', value: 86 },
      { label: isPl ? 'Balans audio' : 'Audio balance', value: 74 },
      { label: isPl ? 'Czytelność napisów' : 'Caption readability', value: 91 },
      { label: isPl ? 'Tempo cięć' : 'Cut pacing', value: 68 },
    ];
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-4 space-y-3">
        {metrics.map((m) => (
          <div key={m.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#C7CDD8]">{m.label}</span>
              <span className="font-mono-tabular tabular-nums font-semibold text-[#F4F5F8]">
                {m.value}/100
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#262A36] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#8B5CF6]"
                style={{ width: `${m.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_retention') {
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F5F8]">
            <TrendingUp className="w-3.5 h-3.5 text-[#A78BFA]" />
            {isPl ? 'Szacowane utrzymanie uwagi' : 'Estimated viewer retention'}
          </span>
          <span className="font-mono-tabular tabular-nums text-[#9AA2B2]">00:00 – 00:30</span>
        </div>
        <svg viewBox="0 0 320 96" className="w-full h-24 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="studioRetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 0 12 C 45 14, 70 28, 115 32 C 165 36, 195 58, 235 60 C 270 62, 295 66, 320 72 L 320 96 L 0 96 Z"
            fill="url(#studioRetFill)"
          />
          <path
            d="M 0 12 C 45 14, 70 28, 115 32 C 165 36, 195 58, 235 60 C 270 62, 295 66, 320 72"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="115" cy="32" r="4" fill="#F5C451" />
          <circle cx="215" cy="54" r="4" fill="#F5C451" />
        </svg>
        <div className="space-y-1.5 text-xs text-[#C7CDD8]">
          <p>
            <strong className="font-mono-tabular text-[#F5C451]">00:08</strong> ·{' '}
            {isPl ? 'Warto dodać zbliżenie lub zmianę ujęcia, aby utrzymać dynamikę.' : 'Add a punch-in cut or B-roll to keep pacing fresh.'}
          </p>
          <p>
            <strong className="font-mono-tabular text-[#F5C451]">00:18</strong> ·{' '}
            {isPl ? 'Skróć pauzę przed puentą i wyróżnij kluczowe słowo w napisach.' : 'Trim pause before your payoff and highlight key caption words.'}
          </p>
        </div>
      </div>
    );
  }

  if (featureId === 'multilang_subtitles') {
    const samples = [
      { code: 'PL', text: 'Najważniejszy jest pierwszy kadr filmu.' },
      { code: 'EN', text: 'The opening frame sets the entire mood.' },
      { code: 'ES', text: 'El primer plano define todo el ritmo.' },
      { code: 'AR', text: 'اللقطة الأولى تحدد إيقاع الفيديو بالكامل.' },
    ];
    return (
      <div className="space-y-2">
        {samples.map((s) => (
          <div
            key={s.code}
            className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2.5 flex items-center justify-between gap-3"
          >
            <span className="font-mono-tabular text-[11px] font-semibold text-[#A78BFA] shrink-0">
              {s.code}
            </span>
            <p
              dir={s.code === 'AR' ? 'rtl' : 'ltr'}
              className="text-xs text-[#F4F5F8] flex-1 truncate"
            >
              {s.text}
            </p>
          </div>
        ))}
        <p className="text-[11px] text-[#9AA2B2] px-1">
          {isPl ? 'Łącznie 50 języków z pełną synchronizacją czasu i obsługą RTL.' : '50 languages total with synced timestamps and full RTL layout.'}
        </p>
      </div>
    );
  }

  if (featureId === 'pro_color_grading') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#9AA2B2]">FREE (5)</p>
          <p className="text-xs text-[#F4F5F8]">
            {isPl ? 'Jasność · Kontrast · Nasycenie · Ekspozycja · Winieta' : 'Brightness · Contrast · Saturation · Exposure · Vignette'}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#F5C451]/35 bg-[#18171E] p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>PREMIUM (+10)</span>
          </p>
          <p className="text-xs text-[#F4F5F8]">
            {isPl ? 'Światła · Cienie · Biele · Czernie · Temperatura · Odcień · Ostrość · Klarowność · Fade · Ziarno' : 'Highlights · Shadows · Whites · Blacks · Temperature · Tint · Sharpness · Clarity · Fade · Grain'}
          </p>
        </div>
      </div>
    );
  }

  if (featureId === 'pro_filters_presets') {
    const packs = [
      { name: 'Cinematic', desc: isPl ? 'Kinowy kontrast i głębia' : 'Film contrast & depth', grad: 'from-[#1e3a5f] via-[#2b3040] to-[#b45309]/70' },
      { name: 'Moody', desc: isPl ? 'Ciemne, nastrojowe tony' : 'Rich, atmospheric darks', grad: 'from-[#1f2937] via-[#111318] to-[#4c1d95]/70' },
      { name: 'Vintage', desc: isPl ? 'Analogowy Kodak i Fuji' : 'Analog Kodak & Fuji', grad: 'from-[#78350f]/75 via-[#292524] to-[#ca8a04]/55' },
    ];
    return (
      <div className="grid grid-cols-3 gap-2">
        {packs.map((p) => (
          <div key={p.name} className="rounded-[12px] border border-[#262A36] bg-[#14161C] overflow-hidden">
            <div className={`h-16 bg-gradient-to-br ${p.grad}`} />
            <div className="p-2">
              <p className="text-xs font-semibold text-[#F4F5F8]">{p.name}</p>
              <p className="text-[10px] text-[#9AA2B2] leading-snug">{p.desc}</p>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'pro_effects_anim') {
    const items = [
      { name: 'Glitch', sub: isPl ? 'Efekt cyfrowy' : 'Digital FX' },
      { name: 'Neon', sub: isPl ? 'Światło i kontrast' : 'Glow accents' },
      { name: 'Karaoke', sub: isPl ? 'Słowo po słowie' : 'Word-by-word sync' },
      { name: 'Word Highlight', sub: isPl ? 'Dynamiczne akcenty' : 'Dynamic highlight' },
    ];
    return (
      <div className="grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div key={it.name} className="rounded-[12px] border border-[#262A36] bg-[#14161C] p-3 flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#F5C451] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F4F5F8] truncate">{it.name}</p>
              <p className="text-[10px] text-[#9AA2B2] truncate">{it.sub}</p>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'export_pro') {
    const rows = [
      { name: '1080p · 30 FPS', tier: 'FREE', bitrate: '8–12 Mbps' },
      { name: '1440p · 60 FPS', tier: 'PREMIUM', bitrate: '18–24 Mbps' },
      { name: '4K · 60 FPS', tier: 'PREMIUM', bitrate: '35–50 Mbps' },
    ];
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] divide-y divide-[#262A36]">
        {rows.map((r) => (
          <div key={r.name} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#F4F5F8] font-mono-tabular tabular-nums">{r.name}</p>
              <p className="text-[11px] text-[#9AA2B2] font-mono-tabular tabular-nums">{r.bitrate}</p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap ${
                r.tier === 'PREMIUM' ? 'text-[#F5C451]' : 'text-[#9AA2B2]'
              }`}
            >
              {r.tier === 'PREMIUM' && <Crown className="w-3 h-3" />}
              <span>{r.tier}</span>
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'cloud_sync') {
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col items-center gap-1 text-[#C7CDD8]">
          <Smartphone className="w-6 h-6 text-[#A78BFA]" />
          <span className="text-[11px]">{isPl ? 'Telefon' : 'Phone'}</span>
        </div>
        <div className="flex-1 h-px bg-gradient-to-r from-[#8B5CF6]/40 via-[#F5C451]/60 to-[#8B5CF6]/40 relative flex items-center justify-center">
          <Cloud className="w-5 h-5 text-[#F5C451] bg-[#14161C] px-0.5" />
        </div>
        <div className="flex flex-col items-center gap-1 text-[#C7CDD8]">
          <Tablet className="w-6 h-6 text-[#A78BFA]" />
          <span className="text-[11px]">{isPl ? 'Tablet' : 'Tablet'}</span>
        </div>
        <div className="flex-1 h-px bg-gradient-to-r from-[#8B5CF6]/40 via-[#F5C451]/60 to-[#8B5CF6]/40 relative flex items-center justify-center">
          <Cloud className="w-5 h-5 text-[#F5C451] bg-[#14161C] px-0.5" />
        </div>
        <div className="flex flex-col items-center gap-1 text-[#C7CDD8]">
          <Laptop className="w-6 h-6 text-[#A78BFA]" />
          <span className="text-[11px]">{isPl ? 'Komputer' : 'Desktop'}</span>
        </div>
      </div>
    );
  }

  if (featureId === 'pro_timeline_12') {
    const freeTracks = isPl
      ? ['1. Wideo', '2. Zdjęcia', '3. Tekst', '4. Muzyka', '5. Dźwięk', '6. Efekty', '7. Napisy']
      : ['1. Video', '2. Photos', '3. Text', '4. Music', '5. Audio', '6. Effects', '7. Captions'];
    const proTracks = isPl
      ? ['8. B-roll', '9. Lektor', '10. Naklejki Pro', '11. SFX', '12. Korekcja']
      : ['8. B-roll', '9. Voiceover', '10. Pro Stickers', '11. SFX', '12. Adjustment'];
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#9AA2B2]">FREE (7)</p>
          <div className="flex flex-wrap gap-1.5">
            {freeTracks.map((tr) => (
              <span key={tr} className="px-2 py-0.5 rounded-md bg-[#1B1E26] border border-[#262A36] text-[10px] text-[#F4F5F8]">
                {tr}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-[14px] border border-[#F5C451]/35 bg-[#18171E] p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1">
            <Crown className="w-3.5 h-3.5" />
            <span>PREMIUM (+5 = 12)</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {proTracks.map((tr) => (
              <span key={tr} className="px-2 py-0.5 rounded-md bg-[#F5C451]/12 border border-[#F5C451]/35 text-[10px] text-[#F5C451]">
                {tr}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (featureId === 'motion_tracking') {
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-4 space-y-2.5">
        <div className="relative h-28 rounded-[10px] bg-gradient-to-br from-[#1B1E26] via-[#0D0E12] to-[#2e1065]/40 overflow-hidden border border-[#262A36]">
          <svg viewBox="0 0 320 110" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <path d="M 48 76 C 110 38, 175 74, 268 34" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeDasharray="5 4" />
            <circle cx="48" cy="76" r="4" fill="#6EE7B7" />
            <circle cx="152" cy="56" r="4" fill="#F5C451" />
            <circle cx="268" cy="34" r="4" fill="#8B5CF6" />
          </svg>
          <div className="absolute left-[44%] top-[36%] -translate-x-1/2 -translate-y-1/2 w-14 h-12 rounded-md border-2 border-[#F5C451] shadow-[0_0_12px_rgba(245,196,81,0.35)] flex items-end justify-center pb-0.5">
            <span className="text-[9px] font-mono-tabular font-bold text-[#F5C451] bg-black/70 px-1 rounded">
              TRACK
            </span>
          </div>
        </div>
        <p className="text-[11px] text-[#9AA2B2]">
          {isPl
            ? 'Ramka śledzenia automatycznie prowadzi tekst lub naklejkę wzdłuż ścieżki klatek kluczowych.'
            : 'The tracking box guides text or stickers along an editable keyframe path.'}
        </p>
      </div>
    );
  }

  if (featureId === 'scene_detection') {
    const cuts = [
      { t: '00:00.0', label: isPl ? 'Scena 1 · Otwarcie' : 'Scene 1 · Intro', score: '98%' },
      { t: '00:04.2', label: isPl ? 'Scena 2 · Zmiana kadru' : 'Scene 2 · Angle shift', score: '91%' },
      { t: '00:09.6', label: isPl ? 'Scena 3 · Zbliżenie' : 'Scene 3 · Close-up', score: '87%' },
    ];
    return (
      <div className="space-y-2">
        {cuts.map((c) => (
          <div key={c.t} className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#F4F5F8] truncate">{c.label}</p>
              <p className="text-[10px] font-mono-tabular text-[#A78BFA]">{c.t}</p>
            </div>
            <span className="text-[10px] font-mono-tabular text-[#6EE7B7]">{c.score}</span>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'smart_beat_sync') {
    const bars = [35, 90, 45, 78, 32, 95, 40, 82, 30, 88, 42, 76];
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#F4F5F8]">120 BPM · {isPl ? 'Cięcie co 4 bity' : 'Cut every 4 beats'}</span>
          <span className="font-mono-tabular text-[#6EE7B7]">2.0s / {isPl ? 'klip' : 'clip'}</span>
        </div>
        <div className="flex items-end gap-1.5 h-12">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span
                style={{ height: `${h}%` }}
                className={`w-full rounded-sm ${i % 4 === 0 ? 'bg-[#F5C451]' : 'bg-[#8B5CF6]/70'}`}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (featureId === 'ai_storyboard') {
    const cards = isPl
      ? [
          { idx: 'Scena 1', shot: 'Zbliżenie · 0–3s', note: 'Mocny detal otwierający uwagę' },
          { idx: 'Scena 2', shot: 'Plan średni · 3–9s', note: 'Rozwinięcie historii i ruchu' },
          { idx: 'Scena 3', shot: 'Finał + CTA · 9–15s', note: 'Puenta z czystym kadrem' },
        ]
      : [
          { idx: 'Scene 1', shot: 'Close-up · 0–3s', note: 'Strong opening visual hook' },
          { idx: 'Scene 2', shot: 'Medium · 3–9s', note: 'Story progression & motion' },
          { idx: 'Scene 3', shot: 'Payoff + CTA · 9–15s', note: 'Clean closing frame' },
        ];
    return (
      <div className="space-y-2">
        {cards.map((c) => (
          <div key={c.idx} className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#F4F5F8]">{c.idx} · <span className="text-[#A78BFA] font-normal">{c.shot}</span></p>
              <p className="text-[11px] text-[#9AA2B2] truncate">{c.note}</p>
            </div>
            <Check className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_scene_selection') {
    const picks = isPl
      ? [
          { clip: 'Klip #2 · Najlepszy kadr', score: '96 pkt', tag: 'Hook' },
          { clip: 'Klip #1 · Stabilny ruch', score: '89 pkt', tag: 'Intro' },
          { clip: 'Klip #3 · Dobra kompozycja', score: '84 pkt', tag: 'Finał' },
        ]
      : [
          { clip: 'Clip #2 · Top framing', score: '96 pts', tag: 'Hook' },
          { clip: 'Clip #1 · Smooth motion', score: '89 pts', tag: 'Intro' },
          { clip: 'Clip #3 · Clean finish', score: '84 pts', tag: 'Payoff' },
        ];
    return (
      <div className="space-y-2">
        {picks.map((p) => (
          <div key={p.clip} className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[#F4F5F8] truncate">{p.clip}</p>
              <p className="text-[10px] text-[#A78BFA]">{p.tag}</p>
            </div>
            <span className="font-mono-tabular text-[#6EE7B7] shrink-0">{p.score}</span>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_chapters') {
    const ch = isPl
      ? ['00:00 Wprowadzenie', '00:08 Kluczowa zmiana', '00:18 Podsumowanie i CTA']
      : ['00:00 Intro hook', '00:08 Main turn', '00:18 Summary & CTA'];
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
        {ch.map((row) => (
          <p key={row} className="text-xs text-[#E2E8F0] font-mono-tabular">{row}</p>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_assistant' || featureId === 'ai_suggestions') {
    const tips = isPl
      ? [
          'Skróć ujęcie otwierające do 2.5 s dla lepszej retencji.',
          'Włącz dynamiczne napisy w pierwszych 3 sekundach.',
          'Dopasuj przejście do mocniejszego beatu w muzyce.',
        ]
      : [
          'Trim the opening shot to 2.5s for stronger retention.',
          'Enable dynamic captions during the first 3 seconds.',
          'Snap a cut to the strongest beat in your music track.',
        ];
    return (
      <div className="space-y-2">
        {tips.map((tip) => (
          <div key={tip} className="rounded-[12px] border border-[#262A36] bg-[#14161C] px-3 py-2.5 flex items-start gap-2 text-xs text-[#E2E8F0]">
            <Sparkles className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
            <span>{tip}</span>
          </div>
        ))}
      </div>
    );
  }

  if (featureId === 'ai_voice_cleanup') {
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#F4F5F8]">{isPl ? 'Redukcja szumu tła' : 'Background noise reduction'}</span>
          <span className="font-mono-tabular text-[#6EE7B7]">-18 dB</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#F4F5F8]">{isPl ? 'Czytelność dialogu' : 'Dialogue clarity boost'}</span>
          <span className="font-mono-tabular text-[#A78BFA]">+4.5 dB</span>
        </div>
      </div>
    );
  }

  if (featureId === 'ai_audio_ducking') {
    return (
      <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#C7CDD8]">{isPl ? 'Muzyka podczas mowy' : 'Music during speech'}</span>
          <span className="font-mono-tabular text-[#F5C451]">18%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#C7CDD8]">{isPl ? 'Muzyka w pauzach' : 'Music during pauses'}</span>
          <span className="font-mono-tabular text-[#6EE7B7]">65%</span>
        </div>
      </div>
    );
  }

  if (featureId === 'ai_reframe') {
    const ratios = ['9:16', '4:5', '1:1', '16:9'];
    return (
      <div className="grid grid-cols-4 gap-2">
        {ratios.map((r) => (
          <div key={r} className="rounded-[12px] border border-[#262A36] bg-[#14161C] py-3 text-center">
            <p className="text-xs font-mono-tabular font-semibold text-[#F4F5F8]">{r}</p>
            <p className="text-[10px] text-[#A78BFA] mt-0.5">{isPl ? 'Auto' : 'Auto'}</p>
          </div>
        ))}
      </div>
    );
  }

  // premium_library
  const tpls = [
    { name: isPl ? 'Kinowy Noir' : 'Cinema Noir', meta: '16:9 · 18s', grad: 'from-zinc-500/40 via-[#111318] to-zinc-800' },
    { name: isPl ? 'Dziennik Podróży' : 'Travel Diary', meta: '9:16 · 24s', grad: 'from-[#0ea5e9]/60 via-[#0f172a] to-[#8B5CF6]/40' },
    { name: isPl ? 'Klubowy Drop' : 'Music Drop', meta: '9:16 · 12s', grad: 'from-[#7c3aed]/70 via-[#111318] to-[#ec4899]/50' },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {tpls.map((t) => (
        <div key={t.name} className="rounded-[12px] border border-[#262A36] bg-[#14161C] overflow-hidden">
          <div className={`h-16 bg-gradient-to-br ${t.grad} flex items-center justify-center`}>
            <Film className="w-4 h-4 text-white/80" />
          </div>
          <div className="p-2">
            <p className="text-xs font-semibold text-[#F4F5F8] truncate">{t.name}</p>
            <p className="text-[10px] font-mono-tabular tabular-nums text-[#9AA2B2]">{t.meta}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function StudioPremiumPreviewSheet({
  featureId,
  language,
  isPremium,
  onClose,
  onUpgrade,
}: StudioPremiumPreviewSheetProps) {
  const isPl = language === 'pl';
  const [showUnlocks, setShowUnlocks] = useState(false);

  useEffect(() => {
    if (!featureId) return;
    setShowUnlocks(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [featureId, onClose]);

  if (!featureId) return null;

  const spec = STUDIO_PREMIUM_FEATURES[featureId];
  const isOverview = featureId === 'overview';

  return (
    <div
      className={`fixed z-50 pointer-events-none inset-x-2 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:right-4 sm:bottom-4 ${
        isOverview ? 'sm:w-[540px]' : 'sm:w-[390px]'
      }`}
      role="dialog"
      aria-modal="false"
      aria-label={isPl ? spec.titlePl : spec.titleEn}
    >
      <div className="pointer-events-auto w-full max-h-[68dvh] flex flex-col rounded-[18px] border border-[#262A36] bg-[#111318]/98 backdrop-blur-md text-[#F4F5F8] shadow-2xl overflow-hidden studio-sheet-up">
        {/* Compact Header */}
        <div className="px-4 py-3 border-b border-[#262A36] flex items-start justify-between gap-2.5 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F5C451]">
              <Crown className="w-3 h-3 shrink-0" />
              <span>{isOverview ? 'FREE · PREMIUM' : 'Premium'}</span>
            </span>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F4F5F8] leading-snug">
              {isPl ? spec.titlePl : spec.titleEn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isPl ? 'Zamknij podgląd' : 'Close preview'}
            className="w-8 h-8 rounded-[9px] bg-[#1B1E26] border border-[#262A36] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Short Preview Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2.5">
          {!isOverview && (
            <p className="text-[11px] text-[#C7CDD8] leading-relaxed">
              {isPl ? spec.previewSummaryPl : spec.previewSummaryEn}
            </p>
          )}
          <FeatureVisualPreview featureId={featureId} isPl={isPl} />

          {!isOverview && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowUnlocks((v) => !v)}
                className="text-[11px] font-medium text-[#A78BFA] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                <span>
                  {showUnlocks
                    ? isPl
                      ? 'Ukryj szczegóły'
                      : 'Hide details'
                    : isPl
                    ? 'Zobacz, co odblokowuje'
                    : 'See what unlocks'}
                </span>
              </button>
              {showUnlocks && (
                <ul className="mt-2 space-y-1.5 rounded-[12px] border border-[#262A36] bg-[#14161C] p-3">
                  {(isPl ? spec.unlocksPl : spec.unlocksEn).map((line, i) => (
                    <li key={i} className="flex items-start gap-2 text-[11px] text-[#E2E8F0]">
                      <Check className="w-3 h-3 text-[#F5C451] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Simple Footer */}
        <div className="px-4 py-2.5 border-t border-[#262A36] bg-[#14161C] flex items-center gap-2 shrink-0">
          {isPremium ? (
            <Button
              size="sm"
              className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
              onClick={onClose}
            >
              {isPl ? 'Aktywne w Premium' : 'Active in Premium'}
            </Button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] px-3 rounded-[10px] border border-[#262A36] text-xs font-medium text-[#9AA2B2] hover:text-white cursor-pointer whitespace-nowrap"
              >
                {isPl ? 'Zamknij' : 'Close'}
              </button>
              <Button
                size="sm"
                leftIcon={<Crown className="w-3.5 h-3.5" />}
                className="flex-1 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold border-0"
                onClick={() => {
                  onClose();
                  onUpgrade();
                }}
              >
                {isPl ? 'Odblokuj Premium' : 'Unlock Premium'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
