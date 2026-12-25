import React, { useEffect, useState } from 'react';
import { Check, ImagePlus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { AvatarPresetId } from '../../types/vibe';
import { Avatar, AVATAR_PRESETS } from './Avatar';

interface AvatarPickerProps {
  displayName: string;
  selectedPreset: AvatarPresetId;
  onSelectPreset: (preset: AvatarPresetId) => void;
  currentAvatarUrl?: string;
  selectedFile?: File | null;
  onSelectFile?: (file: File | null) => void;
  onClearUploadedUrl?: () => void;
  allowUpload?: boolean;
  uploadDisabledHint?: string;
  label?: string;
  uploadLabel?: string;
}

export function AvatarPicker({
  displayName,
  selectedPreset,
  onSelectPreset,
  currentAvatarUrl,
  selectedFile,
  onSelectFile,
  onClearUploadedUrl,
  allowUpload = false,
  uploadDisabledHint,
  label,
  uploadLabel,
}: AvatarPickerProps) {
  const { t } = useLanguage();
  const resolvedLabel = label ?? t.profile.avatarLabel;
  const resolvedUploadLabel = uploadLabel ?? t.profile.avatarUploadLabel;
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewObjectUrl(undefined);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const activePreviewSrc = previewObjectUrl || currentAvatarUrl;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
          {resolvedLabel}
        </span>
        <div className="flex items-center gap-2">
          <Avatar
            name={displayName || 'Vibe'}
            preset={selectedPreset}
            src={activePreviewSrc}
            size="sm"
          />
          {activePreviewSrc && (selectedFile || onClearUploadedUrl) && (
            <button
              type="button"
              onClick={() => {
                onSelectFile?.(null);
                onClearUploadedUrl?.();
              }}
              aria-label={t.profile.avatarRemoveLabel}
              className="p-1.5 rounded-lg text-xs text-[#687696] dark:text-[#8E9EBE] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#EEF2FA] dark:hover:bg-[#151D33] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2">
        {AVATAR_PRESETS.map((preset) => {
          const isSelected = selectedPreset === preset.id && !activePreviewSrc;
          const presetLabel = t.avatarPresets[preset.id] || preset.label;
          return (
            <button
              key={preset.id}
              type="button"
              title={presetLabel}
              aria-label={presetLabel}
              aria-pressed={isSelected}
              onClick={() => {
                onSelectFile?.(null);
                onClearUploadedUrl?.();
                onSelectPreset(preset.id);
              }}
              className={`relative h-11 rounded-xl ${preset.gradientClass} flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF] ${
                isSelected
                  ? 'ring-2 ring-[#5B37EB] dark:ring-[#B8A9FF] ring-offset-2 ring-offset-white dark:ring-offset-[#101627] scale-[1.03]'
                  : 'opacity-85 hover:opacity-100'
              }`}
            >
              {isSelected && <Check className="w-4 h-4 text-white drop-shadow" />}
            </button>
          );
        })}
      </div>

      {onSelectFile && (
        <div className="space-y-1">
          {allowUpload ? (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] text-[#0C1224] dark:text-[#D7E0F2] hover:bg-[#E2E9F6] dark:hover:bg-[#1B2540] transition-colors cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />
              <span>{selectedFile ? selectedFile.name : resolvedUploadLabel}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  onSelectFile(file);
                }}
              />
            </label>
          ) : (
            uploadDisabledHint && (
              <p className="text-[11px] text-[#687696] dark:text-[#8E9EBE]">
                {uploadDisabledHint}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
