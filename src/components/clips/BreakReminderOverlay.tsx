import React from 'react';
import { Coffee, Play } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../ui/Button';

interface BreakReminderOverlayProps {
  minutesWatched: number;
  onContinue: () => void;
  onTakeBreak: () => void;
}

export function BreakReminderOverlay({
  minutesWatched,
  onContinue,
  onTakeBreak,
}: BreakReminderOverlayProps) {
  const { t, format } = useLanguage();

  return (
    <div
      role="dialog"
      aria-modal="false"
      className="w-full h-full bg-[#070B16]/94 backdrop-blur-md p-6 flex flex-col items-center justify-center text-center gap-4"
    >
      <div className="w-12 h-12 rounded-2xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/30 text-[#6EE7B7] flex items-center justify-center">
        <Coffee className="w-6 h-6" />
      </div>
      <div className="space-y-1.5 max-w-[260px]">
        <h3 className="font-display text-base font-semibold text-white">
          {t.clips.breakOverlayTitle}
        </h3>
        <p className="text-xs text-[#C5D1EA] leading-relaxed">
          {format(t.clips.breakOverlayDesc, { minutes: minutesWatched })}
        </p>
      </div>
      <div className="flex flex-col w-full max-w-[240px] gap-2 pt-1">
        <Button
          size="sm"
          leftIcon={<Play className="w-3.5 h-3.5" />}
          onClick={onContinue}
        >
          {t.clips.breakOverlayContinueBtn}
        </Button>
        <Button size="sm" variant="secondary" onClick={onTakeBreak}>
          {t.clips.breakOverlayRestBtn}
        </Button>
      </div>
    </div>
  );
}
