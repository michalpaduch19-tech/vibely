import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatUserFriendlyError } from '../../services/firebase/errors';
import { ChatThemeId, ChatWallpaperId, ConversationRecord } from '../../types/vibe';
import { Button } from '../ui/Button';
import { Switch } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { ChatThemePicker } from './ChatThemePicker';
import { ChatWallpaperPicker } from './ChatWallpaperPicker';

interface ChatSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeConversation?: ConversationRecord | null;
  currentUid?: string;
  onSelectConversationTheme?: (themeId: ChatThemeId) => Promise<void> | void;
  typingIndicatorEnabled?: boolean;
  onToggleTypingIndicator?: (checked: boolean) => void;
}

export function ChatSettingsModal({
  isOpen,
  onClose,
  activeConversation = null,
  currentUid = '',
  onSelectConversationTheme,
  typingIndicatorEnabled = true,
  onToggleTypingIndicator,
}: ChatSettingsModalProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();
  const { userSettings, saveUserSettings, updateConversationTheme } = useWorkspace();
  const [saving, setSaving] = useState(false);

  const activeWallpaper: ChatWallpaperId = userSettings?.chatWallpaper ?? 'default';
  const activeWallpaperImage = userSettings?.chatWallpaperImage;
  const globalTheme: ChatThemeId = userSettings?.chatTheme ?? 'default';
  const activeTheme: ChatThemeId =
    (activeConversation && currentUid && activeConversation.chatThemes?.[currentUid]) ||
    globalTheme;
  const allowDirectMessages = userSettings?.allowDirectMessages !== false;

  const persistPatch = async (
    patch: Parameters<typeof saveUserSettings>[0],
    successTitle: string,
    throwOnError = false
  ) => {
    setSaving(true);
    try {
      await saveUserSettings(patch);
      showToast({ variant: 'success', title: successTitle });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.settings.toastSettingError,
        description: formatUserFriendlyError(err),
      });
      if (throwOnError) throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleSelectTheme = async (themeId: ChatThemeId) => {
    if (activeConversation && currentUid) {
      setSaving(true);
      try {
        if (onSelectConversationTheme) {
          await onSelectConversationTheme(themeId);
        } else {
          await updateConversationTheme(activeConversation.id, themeId);
          showToast({ variant: 'success', title: t.messages.chatThemeSavedToast });
        }
      } catch (err) {
        if (!onSelectConversationTheme) {
          showToast({
            variant: 'error',
            title: t.settings.toastSettingError,
            description: formatUserFriendlyError(err),
          });
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    await persistPatch({ chatTheme: themeId }, t.messages.chatThemeSavedToast);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.messages.chatSettingsTitle}
      description={t.messages.chatSettingsDesc}
      maxWidthClass="md:max-w-xl"
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      <div className="space-y-6">
        <ChatThemePicker
          theme={activeTheme}
          showPreview
          saving={saving}
          onSelectTheme={handleSelectTheme}
        />

        <div className="pt-5 border-t border-[var(--vs-border)]">
          <ChatWallpaperPicker
            wallpaper={activeWallpaper}
            wallpaperImage={activeWallpaperImage}
            chatTheme={activeTheme}
            saving={saving}
            onSelectPreset={(presetId) =>
              persistPatch(
                { chatWallpaper: presetId, chatWallpaperImage: undefined },
                t.messages.chatWallpaperSavedToast,
                true
              )
            }
            onSelectCustomImage={(dataUrl) =>
              persistPatch(
                { chatWallpaper: 'custom', chatWallpaperImage: dataUrl },
                t.messages.chatWallpaperSavedToast,
                true
              )
            }
            onResetDefault={() =>
              persistPatch(
                { chatWallpaper: 'default', chatWallpaperImage: undefined },
                t.messages.chatWallpaperSavedToast,
                true
              )
            }
          />
        </div>

        <div className="pt-4 border-t border-[var(--vs-border)] space-y-4">
          <Switch
            id="chat-settings-allow-dms"
            checked={allowDirectMessages}
            disabled={saving}
            onChange={(checked) =>
              void persistPatch(
                { allowDirectMessages: checked },
                t.settings.toastDmsUpdated
              )
            }
            label={t.settings.allowDmsLabel}
            description={t.settings.allowDmsDesc}
          />

          {onToggleTypingIndicator && (
            <Switch
              id="chat-settings-typing-indicator"
              checked={typingIndicatorEnabled}
              onChange={onToggleTypingIndicator}
              label={isPl ? 'Wskaźnik pisania' : 'Typing indicator'}
              description={
                isPl
                  ? 'Pokazuj innym, kiedy piszesz wiadomość w rozmowie.'
                  : 'Let others see when you are typing in a chat.'
              }
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--vs-border)]/70">
            <p className="text-[11px] text-[var(--vs-ink-muted)] leading-relaxed flex-1 min-w-[200px]">
              {isPl
                ? 'Rozmowy prywatne i połączenia głosowe są szyfrowane 1:1. Czaty grupowe i połączenia wideo nie są obecnie dostępne.'
                : 'Private chats and voice calls support 1:1 encryption. Group chats and video calls are not currently available.'}
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
              onClick={() => {
                onClose();
                navigateToPath('/safety');
              }}
              className="!rounded-xl shrink-0"
            >
              {isPl ? 'Zablokowani i bezpieczeństwo' : 'Blocked & safety'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
