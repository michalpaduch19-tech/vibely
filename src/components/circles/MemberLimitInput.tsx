import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const MIN_LIMIT = 2;
const MAX_LIMIT = 5000;
const STEP_UP = 10;
const STEP_DOWN = 5;

function clampLimit(val: number): number {
  return Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, Math.round(val)));
}

interface MemberLimitInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  isPl: boolean;
}

export function MemberLimitInput({
  id,
  label,
  value,
  onChange,
  isPl,
}: MemberLimitInputProps) {
  const parseCurrent = () => {
    const num = Number(value);
    return Number.isFinite(num) && value.trim() !== '' ? num : 500;
  };

  const stepUp = () => {
    onChange(String(clampLimit(parseCurrent() + STEP_UP)));
  };

  const stepDown = () => {
    onChange(String(clampLimit(parseCurrent() - STEP_DOWN)));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepUp();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepDown();
    }
  };

  const handleBlur = () => {
    const num = Number(value);
    if (!Number.isFinite(num) || value.trim() === '') {
      onChange('500');
      return;
    }
    onChange(String(clampLimit(num)));
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[var(--vs-ink)]">
        {label}
      </label>
      <div className="flex items-stretch h-11 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] overflow-hidden focus-within:ring-2 focus-within:ring-[var(--vs-accent)] focus-within:border-transparent transition">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={MIN_LIMIT}
          max={MAX_LIMIT}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className="flex-1 min-w-0 px-3.5 bg-transparent text-sm text-[var(--vs-ink)] tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <div className="flex flex-col w-9 border-l border-[var(--vs-border)] shrink-0">
          <button
            type="button"
            onClick={stepUp}
            aria-label={isPl ? 'Zwiększ limit o 10 osób' : 'Increase limit by 10'}
            title={isPl ? '+10 osób' : '+10 members'}
            className="flex-1 flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vs-ink)] border-b border-[var(--vs-border)] transition cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={stepDown}
            aria-label={isPl ? 'Zmniejsz limit o 5 osób' : 'Decrease limit by 5'}
            title={isPl ? '-5 osób' : '-5 members'}
            className="flex-1 flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vs-ink)] transition cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <p className="text-[11px] text-[var(--vs-ink-muted)]">
        {isPl ? 'Strzałka ↑ +10 osób · ↓ −5 osób' : 'Arrow ↑ +10 · ↓ −5'}
      </p>
    </div>
  );
}
