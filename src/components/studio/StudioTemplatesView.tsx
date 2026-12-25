import React, { useState } from 'react';
import { Clock, Film, Play } from 'lucide-react';
import {
  STUDIO_TEMPLATE_CATEGORIES,
  STUDIO_TEMPLATES,
  StudioTemplateCategory,
  StudioTemplateDefinition,
} from '../../data/studioTemplates';
import { PREMIUM_TEMPLATE_IDS, StudioPremiumFeatureId } from '../../data/studioSubscription';
import { Button } from '../ui/Button';
import { StudioTierBadge } from './StudioNavMenu';

interface StudioTemplatesViewProps {
  language: 'pl' | 'en';
  isPremium?: boolean;
  onUseTemplate: (template: StudioTemplateDefinition) => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
}

export function StudioTemplatesView({
  language,
  isPremium = false,
  onUseTemplate,
  onInspectPremiumFeature,
}: StudioTemplatesViewProps) {
  const isPl = language === 'pl';
  const [category, setCategory] = useState<StudioTemplateCategory>('All');

  const filtered =
    category === 'All'
      ? STUDIO_TEMPLATES
      : STUDIO_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="space-y-6 pb-8 max-w-6xl mx-auto">
      <div className="space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F5F8]">
          {isPl ? 'Szablony wideo' : 'Video templates'}
        </h2>
        <p className="text-sm text-[#9AA2B2]">
          {isPl
            ? 'Podstawowe szablony są darmowe. Kolekcje oznaczone koroną możesz najpierw podejrzeć w planie PREMIUM.'
            : 'Core templates are free. Preview crown-marked collections anytime in PREMIUM.'}
        </p>
      </div>

      {/* Category Filter Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar studio-scroll-x">
        {STUDIO_TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          const label = cat === 'All' ? (isPl ? 'Wszystkie' : 'All') : cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-[10px] border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#8B5CF6] text-white border-transparent'
                  : 'bg-[#14161C] text-[#9AA2B2] border-[#262A36] hover:text-[#F4F5F8]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((tpl) => {
          const isTplPremium = PREMIUM_TEMPLATE_IDS.has(tpl.id);
          const needsUpgrade = isTplPremium && !isPremium;
          return (
            <div
              key={tpl.id}
              className={`rounded-[16px] border bg-[#14161C] overflow-hidden flex flex-col transition-colors group ${
                needsUpgrade
                  ? 'border-[#F5C451]/30 hover:border-[#F5C451]/60'
                  : 'border-[#262A36] hover:border-[#8B5CF6]/60'
              }`}
            >
              <div
                className={`relative h-44 bg-gradient-to-br ${tpl.gradientClass} p-4 flex flex-col justify-between overflow-hidden`}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35 pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-white/90">
                    {tpl.category} · {tpl.aspectRatio}
                  </span>
                  <StudioTierBadge tier={isTplPremium ? 'pro' : 'free'} compact />
                </div>

                <div className="relative z-10 space-y-1">
                  <p className="font-display text-lg font-bold text-white leading-snug">
                    {isPl ? tpl.hookTextPl : tpl.hookTextEn}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-white/85 font-mono-tabular tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {tpl.durationSeconds}s
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Film className="w-3 h-3" /> {tpl.requiredClips} {isPl ? 'klipów' : 'clips'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                <div className="space-y-0.5">
                  <h3 className="font-display text-sm font-bold text-[#F4F5F8]">
                    {isPl ? tpl.namePl : tpl.nameEn}
                  </h3>
                  <p className="text-[11px] text-[#9AA2B2] line-clamp-1">
                    {tpl.filterPreset} · {tpl.effectId} · {tpl.transition}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    if (needsUpgrade && onInspectPremiumFeature) {
                      onInspectPremiumFeature('premium_library');
                      return;
                    }
                    onUseTemplate(tpl);
                  }}
                  leftIcon={<Play className="w-3.5 h-3.5" />}
                  className={
                    needsUpgrade
                      ? 'w-full rounded-[10px] bg-[#1B1E26] hover:bg-[#232734] text-[#F5C451] border border-[#F5C451]/40'
                      : 'w-full rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0'
                  }
                >
                  {needsUpgrade
                    ? isPl
                      ? 'Podgląd PREMIUM'
                      : 'Preview PREMIUM'
                    : isPl
                    ? 'Użyj szablonu'
                    : 'Use template'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
