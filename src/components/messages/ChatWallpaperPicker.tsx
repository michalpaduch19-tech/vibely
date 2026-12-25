import React, { useId, useState } from 'react';
import { Check, CheckCheck, ImagePlus, Lock, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatUserFriendlyError } from '../../services/firebase/errors';
import { ChatThemeId, ChatWallpaperId } from '../../types/vibe';
import { getChatThemeMeta } from '../../utils/chatThemes';
import {
  CHAT_WALLPAPER_PRESETS,
  getChatWallpaperClass,
} from '../../utils/chatWallpapers';
import { compressImageToDataUrl } from '../../utils/imageCompression';
import { Button } from '../ui/Button';
import { VibeLoader } from '../ui/FeedbackStates';

interface ChatWallpaperPickerProps {
  wallpaper: ChatWallpaperId;
  wallpaperImage?: string;
  chatTheme?: ChatThemeId;
  saving?: boolean;
  onSelectPreset: (id: Exclude<ChatWallpaperId, 'custom'>) => Promise<void> | void;
  onSelectCustomImage: (dataUrl: string) => Promise<void> | void;
  onResetDefault: () => Promise<void> | void;
}

export function ChatWallpaperPicker({
  wallpaper,
  wallpaperImage,
  chatTheme = 'default',
  saving = false,
  onSelectPreset,
  onSelectCustomImage,
  onResetDefault,
}: ChatWallpaperPickerProps) {
  const { t } = useLanguage();
  const fileInputId = useId();
  const themeMeta = getChatThemeMeta(chatTheme);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const activeIsCustom = wallpaper === 'custom' && Boolean(wallpaperImage);
  const previewClass = getChatWallpaperClass(wallpaper);
  const isBusy = saving || compressing;

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const mime = (file.type || '').toLowerCase().trim();
    const isImageMime = mime.startsWith('image/');
    const isExplicitlyNonGraphicMime =
      mime.startsWith('video/') ||
      mime.startsWith('audio/') ||
      mime === 'application/pdf' ||
      mime === 'application/zip' ||
      mime === 'application/json' ||
      mime === 'text/plain' ||
      mime === 'text/html' ||
      mime === 'text/csv';
    const isClearlyNonImageDoc =
      !isImageMime &&
      /\.(txt|pdf|docx?|xlsx?|pptx?|csv|json|html?|zip|rar|7z|mp3|wav|ogg|m4a|flac|aac|mp4|mov|webm|mkv|avi|exe|apk|dmg)$/i.test(
        file.name
      );

    if (isExplicitlyNonGraphicMime || isClearlyNonImageDoc) {
      setUploadError(t.messages.chatWallpaperUploadError);
      return;
    }

    setUploadError(null);
    setCompressing(true);
    let dataUrl: string;
    try {
      dataUrl = await compressImageToDataUrl(file, {
        maxDimension: 1280,
        maxDataUrlLength: 350_000,
        initialQuality: 0.82,
      });
    } catch {
      setCompressing(false);
      setUploadError(t.messages.chatWallpaperUploadError);
      return;
    } finally {
      setCompressing(false);
    }

    try {
      await onSelectCustomImage(dataUrl);
    } catch (err) {
      const friendly = formatUserFriendlyError(err);
      setUploadError(friendly || t.messages.chatWallpaperUploadError);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[var(--vs-ink)]">
            {t.messages.chatWallpaperSectionTitle}
          </h4>
          <p className="text-xs text-[var(--vs-ink-secondary)] mt-0.5">
            {t.messages.chatWallpaperSectionDesc}
          </p>
        </div>

        {(wallpaper !== 'default' || wallpaperImage) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isBusy}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => {
              setUploadError(null);
              void Promise.resolve(onResetDefault()).catch((err) => {
                setUploadError(
                  formatUserFriendlyError(err) || t.messages.chatWallpaperUploadError
                );
              });
            }}
          >
            {t.messages.chatWallpaperResetBtn}
          </Button>
        )}
      </div>

      {/* Live Mini Chat Preview */}
      <div
        className={`relative rounded-2xl overflow-hidden border border-[var(--vs-border)] p-3.5 sm:p-4 space-y-2.5 ${previewClass}`}
      >
        {activeIsCustom && wallpaperImage && (
          <>
            <img
              src={wallpaperImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#070b16]/45 pointer-events-none"
            />
          </>
        )}

        <div className="relative z-10 flex justify-center">
          <span className="px-2.5 py-0.5 rounded-lg bg-[var(--vs-surface)]/90 border border-[var(--vs-border)] text-[10px] font-semibold text-[var(--vs-ink-secondary)] shadow-2xs">
            {t.messages.todayDivider}
          </span>
        </div>

        <div className="relative z-10 flex justify-start">
          <div className={`max-w-[78%] rounded-[18px] rounded-es-[5px] px-3 py-2 text-xs leading-relaxed ${themeMeta.incomingBubbleClass}`}>
            <p>{t.messages.chatWallpaperPreviewIncoming}</p>
            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
              <Lock className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
              <span>12:41</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex justify-end">
          <div className={`max-w-[78%] rounded-[18px] rounded-ee-[5px] px-3 py-2 text-xs leading-relaxed ${themeMeta.outgoingBubbleClass}`}>
            <p>{t.messages.chatWallpaperPreviewOutgoing}</p>
            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-mono-tabular text-white/85">
              <Lock className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
              <span>12:42</span>
              <CheckCheck className={`w-3 h-3 ${themeMeta.seenCheckClass}`} aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* Curated Presets + Custom Photo Swatch */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {CHAT_WALLPAPER_PRESETS.map((preset) => {
          const active = wallpaper === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={isBusy}
              aria-pressed={active}
              onClick={() => {
                setUploadError(null);
                void Promise.resolve(onSelectPreset(preset.id)).catch((err) => {
                  setUploadError(
                    formatUserFriendlyError(err) || t.messages.chatWallpaperUploadError
                  );
                });
              }}
              className={`group rounded-2xl border p-1.5 text-start transition-all cursor-pointer disabled:opacity-60 ${
                active
                  ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)] ring-2 ring-[var(--vs-accent)]/25'
                  : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-border-strong)]'
              }`}
            >
              <div
                className={`relative h-14 rounded-xl overflow-hidden border border-[var(--vs-border)]/70 p-2 flex flex-col justify-between ${preset.cssClass}`}
              >
                <span className="w-10 h-2.5 rounded-full bg-[var(--vs-surface)]/95 border border-[var(--vs-border)]/80 self-start" />
                <span className={`w-12 h-2.5 rounded-full self-end shadow-2xs ${themeMeta.swatchClass}`} />
                {active && (
                  <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[var(--vs-accent)] text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 px-1 text-xs font-medium text-[var(--vs-ink)] truncate">
                {t.messages.chatWallpapers[preset.id]}
              </p>
            </button>
          );
        })}

        {/* Custom Uploaded Wallpaper Card (native <label> ensures reliable picker trigger across iOS/Android & modals) */}
        <label
          htmlFor={fileInputId}
          aria-disabled={isBusy}
          className={`group relative block rounded-2xl border p-1.5 text-start transition-all ${
            isBusy ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
          } ${
            activeIsCustom
              ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)] ring-2 ring-[var(--vs-accent)]/25'
              : 'border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-accent)]/60'
          }`}
        >
          <input
            id={fileInputId}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.jfif,.pjpeg,.pjp,.webp,.gif,.svg,.bmp,.ico,.cur,.tif,.tiff,.avif,.heic,.heif,.apng"
            disabled={isBusy}
            onChange={(e) => void handlePickFile(e)}
            className="sr-only"
          />

          <div className="relative h-14 rounded-xl overflow-hidden border border-[var(--vs-border)]/70 bg-[var(--vs-surface)] flex items-center justify-center">
            {wallpaperImage ? (
              <>
                <img
                  src={wallpaperImage}
                  alt={t.messages.chatWallpaperCustomLabel}
                  className="w-full h-full object-cover"
                />
                {compressing ? (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    <VibeLoader size="sm" />
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ImagePlus className="w-4 h-4 text-white" />
                  </div>
                )}
              </>
            ) : compressing ? (
              <VibeLoader size="sm" />
            ) : (
              <div className="flex flex-col items-center gap-0.5 text-[var(--vs-accent)]">
                <ImagePlus className="w-4 h-4" />
              </div>
            )}

            {activeIsCustom && !compressing && (
              <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[var(--vs-accent)] text-white flex items-center justify-center shadow-sm">
                <Check className="w-3 h-3" />
              </span>
            )}
          </div>
          <p className="mt-1.5 px-1 text-xs font-medium text-[var(--vs-ink)] truncate">
            {wallpaperImage
              ? t.messages.chatWallpaperChangePhotoBtn
              : t.messages.chatWallpaperUploadBtn}
          </p>
        </label>
      </div>

      {uploadError && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
}
