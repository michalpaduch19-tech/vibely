import React from 'react';
import { Check, CheckCheck, Lock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ChatThemeId } from '../../types/vibe';
import { CHAT_THEME_PRESETS, getChatThemeMeta } from '../../utils/chatThemes';

interface ChatThemePickerProps {
  theme: ChatThemeId;
  saving?: boolean;
  showPreview?: boolean;
  onSelectTheme: (theme: ChatThemeId) => Promise<void> | void;
}

export function ChatThemePicker({
  theme,
  saving = false,
  showPreview = false,
  onSelectTheme,
}: ChatThemePickerProps) {
  const { t } = useLanguage();
  const activeMeta = getChatThemeMeta(theme);

  return (
    <div className="space-y-3.5">
      <div>
        <h4 className="text-sm font-semibold text-[var(--vs-ink)]">
          {t.messages.chatThemeSectionTitle}
        </h4>
        <p className="text-xs text-[var(--vs-ink-secondary)] mt-0.5">
          {t.messages.chatThemeSectionDesc}
        </p>
      </div>

      {showPreview && (
        <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3.5 space-y-2">
          <div className="flex justify-start">
            <div
              className={`max-w-[78%] rounded-[18px] rounded-es-[5px] px-3 py-2 text-xs leading-relaxed ${activeMeta.incomingBubbleClass}`}
            >
              <p>{t.messages.chatWallpaperPreviewIncoming}</p>
              <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
                <Lock className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
                <span>12:41</span>
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <div
              className={`max-w-[78%] rounded-[18px] rounded-ee-[5px] px-3 py-2 text-xs leading-relaxed ${activeMeta.outgoingBubbleClass}`}
            >
              <p>{t.messages.chatWallpaperPreviewOutgoing}</p>
              <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-mono-tabular text-white/85">
                <Lock className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
                <span>12:42</span>
                <CheckCheck className={`w-3 h-3 ${activeMeta.seenCheckClass}`} aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {CHAT_THEME_PRESETS.map((preset) => {
          const active = theme === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={saving}
              aria-pressed={active}
              onClick={() => void onSelectTheme(preset.id)}
              className={`group relative rounded-2xl border p-2 text-start transition-all cursor-pointer disabled:opacity-60 ${
                active
                  ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)] ring-2 ring-[var(--vs-accent)]/25'
                  : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-border-strong)]'
              }`}
            >
              <div className="relative h-12 rounded-xl border border-[var(--vs-border)]/70 bg-[var(--vs-surface)] px-2.5 py-2 flex flex-col justify-between overflow-hidden">
                <span className={`w-10 h-2.5 rounded-full self-start border ${preset.incomingBubbleClass}`} />
                <span className={`w-12 h-2.5 rounded-full self-end ${preset.swatchClass} shadow-2xs`} />
                {active && (
                  <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[var(--vs-accent)] text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 px-0.5 text-xs font-medium text-[var(--vs-ink)] truncate">
                {t.messages.chatThemes[preset.id]}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
