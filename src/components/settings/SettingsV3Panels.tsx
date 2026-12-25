import React from 'react';
import {
  BarChart3,
  Bookmark,
  Calendar,
  ChevronRight,
  Clapperboard,
  FolderHeart,
  Heart,
  History,
  Image as ImageIcon,
  MessageSquare,
  Palette,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { ChatWallpaperPicker } from '../messages/ChatWallpaperPicker';
import { RecommendationPreferencesPanel } from '../recommendations/RecommendationPreferencesPanel';
import { Card } from '../ui/Card';
import { Select, Switch } from '../ui/FormControls';
import { CHAT_THEME_PRESETS } from '../../utils/chatThemes';
import type {
  ChatThemeId,
  SettingsV3Preferences,
  UserSettings,
  VibeVisibility,
} from '../../types/vibe';

interface CommonV3Props {
  isPl: boolean;
  v3: Required<SettingsV3Preferences>;
  userSettings: UserSettings | null;
  saving?: boolean;
  wallpaperSavedToast?: string;
  updateV3: (patch: Partial<SettingsV3Preferences>, toastText?: string) => Promise<void>;
  updateCore: (
    patch: Partial<Omit<UserSettings, 'userId' | 'updatedAt'>>,
    toastText?: string,
  ) => Promise<void>;
  navigateToPath: (path: string) => void;
}

function ShortcutRow({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/70 hover:border-[var(--vs-border-strong)] transition-colors text-left cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center justify-center text-[var(--vs-accent-ink)] shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--vs-ink)] truncate">{title}</div>
          <div className="text-xs text-[var(--vs-ink-muted)] truncate">{desc}</div>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-[var(--vs-ink-muted)] shrink-0" />
    </button>
  );
}

export function MessagesSettingsPanel({
  isPl,
  v3,
  userSettings,
  saving = false,
  wallpaperSavedToast,
  updateV3,
  updateCore,
  navigateToPath,
}: CommonV3Props) {
  const activeChatTheme: ChatThemeId = userSettings?.chatTheme ?? 'default';
  const themeLabels: Record<ChatThemeId, string> = {
    default: isPl ? 'Fioletowy' : 'Violet',
    ocean: isPl ? 'Ocean' : 'Ocean',
    emerald: isPl ? 'Szmaragd' : 'Emerald',
    sunset: isPl ? 'Zachód' : 'Sunset',
    berry: isPl ? 'Jagoda' : 'Berry',
    graphite: isPl ? 'Grafit' : 'Graphite',
  };
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-[var(--vs-ink)] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[var(--vs-accent-ink)]" />
            {isPl ? 'Wiadomości i czaty' : 'Messages & Chats'}
          </h2>
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {isPl
              ? 'Potwierdzenia odczytu, jakość multimediów, zaproszenia, archiwizacja oraz automatyczne usuwanie.'
              : 'Read receipts, media quality, invites, archiving, and disappearing messages.'}
          </p>
        </div>

        <div className="divide-y divide-[var(--vs-border)]">
          <div className="py-3.5">
            <Switch
              id="v3-read-receipts"
              checked={v3.readReceipts}
              onChange={(checked) => void updateV3({ readReceipts: checked })}
              label={isPl ? 'Potwierdzenia odczytu' : 'Read receipts'}
              description={
                isPl
                  ? 'Pokazuj innym, kiedy przeczytałeś ich wiadomość.'
                  : 'Let others see when you have read their messages.'
              }
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-typing-indicator"
              checked={v3.typingIndicator}
              onChange={(checked) => void updateV3({ typingIndicator: checked })}
              label={isPl ? 'Wskaźnik pisania' : 'Typing indicator'}
              description={
                isPl
                  ? 'Pokazuj w rozmowie, kiedy piszesz odpowiedź.'
                  : 'Show when you are typing in a chat.'
              }
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-archive-muted"
              checked={v3.autoArchiveMuted}
              onChange={(checked) => void updateV3({ autoArchiveMuted: checked })}
              label={isPl ? 'Automatyczna archiwizacja wyciszonych czatów' : 'Auto-archive muted chats'}
              description={
                isPl
                  ? 'Przenoś wyciszone rozmowy do archiwum, aby utrzymać porządek w skrzynce.'
                  : 'Move muted conversations to archive automatically.'
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <Select
            id="v3-msg-invites"
            label={isPl ? 'Zaproszenia do rozmów' : 'Message requests'}
            value={v3.messageInvitesPolicy}
            onChange={(e) =>
              void updateV3({
                messageInvitesPolicy: e.target.value as SettingsV3Preferences['messageInvitesPolicy'],
              })
            }
            options={[
              { value: 'everyone', label: isPl ? 'Wszyscy' : 'Everyone' },
              { value: 'followers', label: isPl ? 'Obserwujący' : 'Followers' },
              { value: 'nobody', label: isPl ? 'Nikt' : 'Nobody' },
            ]}
          />
          <Select
            id="v3-media-quality"
            label={isPl ? 'Jakość zdjęć i filmów' : 'Media quality'}
            value={v3.mediaQuality}
            onChange={(e) =>
              void updateV3({
                mediaQuality: e.target.value as SettingsV3Preferences['mediaQuality'],
              })
            }
            options={[
              { value: 'auto', label: isPl ? 'Automatyczna' : 'Automatic' },
              { value: 'high', label: isPl ? 'Wysoka (HD)' : 'High (HD)' },
              { value: 'data_saver', label: isPl ? 'Oszczędzanie danych' : 'Data saver' },
            ]}
          />
          <Select
            id="v3-auto-delete"
            label={isPl ? 'Automatyczne usuwanie wiadomości' : 'Auto-delete messages'}
            value={v3.autoDeleteMessages}
            onChange={(e) =>
              void updateV3({
                autoDeleteMessages: e.target.value as SettingsV3Preferences['autoDeleteMessages'],
              })
            }
            options={[
              { value: 'off', label: isPl ? 'Wyłączone' : 'Off' },
              { value: '24h', label: isPl ? 'Po 24 godzinach' : 'After 24h' },
              { value: '7d', label: isPl ? 'Po 7 dniach' : 'After 7 days' },
              { value: '30d', label: isPl ? 'Po 30 dniach' : 'After 30 days' },
            ]}
          />
        </div>
      </Card>

      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--vs-accent-ink)]" />
            {isPl ? 'Motywy i tapety czatu' : 'Chat themes & wallpapers'}
          </h3>
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {isPl
              ? 'Zmiany są zapisywane na koncie i widoczne we wszystkich rozmowach.'
              : 'Synced to your account across conversations.'}
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--vs-ink-secondary)]">
            {isPl ? 'Kolor dymków rozmowy' : 'Chat bubble theme'}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {CHAT_THEME_PRESETS.map((preset) => {
              const isSelected = activeChatTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    void updateCore(
                      { chatTheme: preset.id },
                      isPl ? 'Motyw czatu zaktualizowany' : 'Chat theme updated'
                    )
                  }
                  className={`min-h-[40px] px-2.5 py-2 rounded-xl border flex items-center gap-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[var(--vs-ink)]'
                      : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:border-[var(--vs-border-strong)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full shrink-0 border border-white/30 ${preset.swatchClass}`}
                  />
                  <span className="text-xs font-medium truncate">
                    {themeLabels[preset.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--vs-border)]">
          <ChatWallpaperPicker
            wallpaper={userSettings?.chatWallpaper ?? 'default'}
            wallpaperImage={userSettings?.chatWallpaperImage}
            chatTheme={activeChatTheme}
            saving={saving}
            onSelectPreset={(presetId) =>
              updateCore(
                { chatWallpaper: presetId, chatWallpaperImage: undefined },
                wallpaperSavedToast
              )
            }
            onSelectCustomImage={(dataUrl) =>
              updateCore(
                { chatWallpaper: 'custom', chatWallpaperImage: dataUrl },
                wallpaperSavedToast
              )
            }
            onResetDefault={() =>
              updateCore(
                { chatWallpaper: 'default', chatWallpaperImage: undefined },
                wallpaperSavedToast
              )
            }
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3">
        <ShortcutRow
          icon={<ImageIcon className="w-4 h-4" />}
          title={isPl ? 'Otwórz wiadomości' : 'Open messages'}
          desc={isPl ? 'Rozmowy prywatne i archiwum' : 'Direct messages & archive'}
          onClick={() => navigateToPath('/messages')}
        />
      </div>
    </div>
  );
}

export function ClipsSettingsPanel({
  isPl,
  v3,
  updateV3,
  navigateToPath,
}: CommonV3Props) {
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-[var(--vs-ink)] flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-[var(--vs-accent-ink)]" />
            {isPl ? 'VibeClips' : 'VibeClips'}
          </h2>
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {isPl
              ? 'Kontroluj odtwarzanie, jakość wideo, dźwięk, napisy, pobieranie i remiksowanie rolek.'
              : 'Control autoplay, video quality, audio, captions, downloads, and remixing.'}
          </p>
        </div>

        <div className="divide-y divide-[var(--vs-border)]">
          <div className="py-3.5">
            <Switch
              id="v3-clips-autoplay"
              checked={v3.clipsAutoplay}
              onChange={(checked) => void updateV3({ clipsAutoplay: checked })}
              label={isPl ? 'Automatyczne odtwarzanie' : 'Autoplay'}
              description={isPl ? 'Uruchamiaj rolki automatycznie podczas przewijania.' : 'Play clips automatically while scrolling.'}
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-clips-muted"
              checked={v3.clipsDefaultMuted}
              onChange={(checked) => void updateV3({ clipsDefaultMuted: checked })}
              label={isPl ? 'Domyślnie wyciszony dźwięk' : 'Start muted'}
              description={isPl ? 'Otwieraj rolki z wyłączonym dźwiękiem do momentu kliknięcia.' : 'Keep audio muted until unmuted.'}
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-clips-captions"
              checked={v3.clipsDefaultCaptions}
              onChange={(checked) => void updateV3({ clipsDefaultCaptions: checked })}
              label={isPl ? 'Pokazuj napisy domyślnie' : 'Show captions by default'}
              description={isPl ? 'Wyświetlaj napisy, gdy twórca je dodał.' : 'Show captions whenever available.'}
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-clips-downloads"
              checked={v3.clipsAllowDownloads}
              onChange={(checked) => void updateV3({ clipsAllowDownloads: checked })}
              label={isPl ? 'Zezwalaj na pobieranie moich rolek' : 'Allow downloading my clips'}
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-clips-remixes"
              checked={v3.clipsAllowRemixes}
              onChange={(checked) => void updateV3({ clipsAllowRemixes: checked })}
              label={isPl ? 'Zezwalaj na remiksowanie moich rolek' : 'Allow remixing my clips'}
            />
          </div>
        </div>

        <Select
          id="v3-clips-quality"
          label={isPl ? 'Jakość odtwarzania filmów' : 'Video playback quality'}
          value={v3.clipsVideoQuality}
          onChange={(e) =>
            void updateV3({
              clipsVideoQuality: e.target.value as SettingsV3Preferences['clipsVideoQuality'],
            })
          }
          options={[
            { value: 'auto', label: isPl ? 'Automatyczna (zalecane)' : 'Automatic (recommended)' },
            { value: 'hd', label: isPl ? 'Wysoka jakość (HD)' : 'High definition (HD)' },
            { value: 'saver', label: isPl ? 'Oszczędzanie danych' : 'Data saver' },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <ShortcutRow
          icon={<History className="w-4 h-4" />}
          title={isPl ? 'Historia oglądania' : 'Watch history'}
          desc={isPl ? 'Ostatnio oglądane rolki' : 'Recently watched'}
          onClick={() => navigateToPath('/clips')}
        />
        <ShortcutRow
          icon={<Bookmark className="w-4 h-4" />}
          title={isPl ? 'Zapisane filmy' : 'Saved clips'}
          desc={isPl ? 'Twoje kolekcje' : 'Your collections'}
          onClick={() => navigateToPath('/profile?tab=collections')}
        />
        <ShortcutRow
          icon={<Heart className="w-4 h-4" />}
          title={isPl ? 'Polubione filmy' : 'Liked clips'}
          desc={isPl ? 'Rolek, które lubisz' : 'Clips you liked'}
          onClick={() => navigateToPath('/clips')}
        />
      </div>

      <Card padding="lg" className="space-y-3">
        <h3 className="text-base font-semibold text-[var(--vs-ink)]">
          {isPl ? 'Preferencje rekomendacji VibeClips' : 'VibeClips recommendation preferences'}
        </h3>
        <RecommendationPreferencesPanel />
      </Card>
    </div>
  );
}

export function CirclesSettingsPanel({
  isPl,
  v3,
  updateV3,
  navigateToPath,
}: CommonV3Props) {
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-[var(--vs-ink)] flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--vs-accent-ink)]" />
            {isPl ? 'Społeczność i VibeCircle' : 'Community & VibeCircle'}
          </h2>
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {isPl
              ? 'Zarządzanie grupami, zaproszeniami, rolami administratorów i moderatorów, wydarzeniami oraz współtworzeniem.'
              : 'Groups, invites, admin/moderator roles, events, and co-creation settings.'}
          </p>
        </div>

        <Select
          id="v3-circle-invites"
          label={isPl ? 'Kto może wysyłać Ci zaproszenia do kręgów' : 'Who can invite you to circles'}
          value={v3.circleInvitePolicy}
          onChange={(e) =>
            void updateV3({
              circleInvitePolicy: e.target.value as SettingsV3Preferences['circleInvitePolicy'],
            })
          }
          options={[
            { value: 'everyone', label: isPl ? 'Wszyscy użytkownicy' : 'Everyone' },
            { value: 'followers', label: isPl ? 'Tylko osoby, które obserwuję' : 'People I follow' },
            { value: 'manual', label: isPl ? 'Tylko ręczna akceptacja' : 'Manual approval only' },
          ]}
        />

        <Switch
          id="v3-circle-cocreation"
          checked={v3.circleCoCreationEnabled}
          onChange={(checked) => void updateV3({ circleCoCreationEnabled: checked })}
          label={isPl ? 'Współtworzenie treści i albumów' : 'Allow collaborative content & albums'}
          description={
            isPl
              ? 'Pozwalaj członkom grup dodawać materiały do wspólnych kolekcji i zadań.'
              : 'Allow group members to collaborate in shared collections and tasks.'
          }
        />
      </Card>

      <div className="grid grid-cols-1 gap-3">
        <ShortcutRow
          icon={<FolderHeart className="w-4 h-4" />}
          title={isPl ? 'Wspólne kolekcje' : 'Shared collections'}
          desc={isPl ? 'Zapisane inspiracje i albumy' : 'Saved inspirations & albums'}
          onClick={() => navigateToPath('/profile?tab=collections')}
        />
      </div>
    </div>
  );
}

export function CreatorToolsSettingsPanel({
  isPl,
  v3,
  userSettings,
  updateV3,
  updateCore,
  navigateToPath,
}: CommonV3Props) {
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-[var(--vs-ink)] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--vs-accent-ink)]" />
            {isPl ? 'Narzędzia twórcy' : 'Creator Tools'}
          </h2>
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {isPl
              ? 'Tryb twórcy, statystyki, szkice, domyślne ustawienia publikowania, portfolio i kontakt biznesowy.'
              : 'Creator mode, analytics, drafts, publishing defaults, portfolio, and business contact.'}
          </p>
        </div>

        <div className="divide-y divide-[var(--vs-border)]">
          <div className="py-3.5">
            <Switch
              id="v3-creator-mode"
              checked={v3.creatorModeEnabled}
              onChange={(checked) => void updateV3({ creatorModeEnabled: checked })}
              label={isPl ? 'Tryb twórcy' : 'Creator mode'}
              description={
                isPl
                  ? 'Aktywuje skróty statystyk, panel twórcy i dodatkowe narzędzia publikacji.'
                  : 'Enables analytics shortcuts and creator publishing tools.'
              }
            />
          </div>
          <div className="py-3.5">
            <Switch
              id="v3-creator-collab"
              checked={v3.creatorAllowCollabRequests}
              onChange={(checked) => void updateV3({ creatorAllowCollabRequests: checked })}
              label={isPl ? 'Zapytania o współpracę' : 'Allow collaboration requests'}
              description={
                isPl
                  ? 'Pozwalaj markom i twórcom wysyłać propozycje współpracy.'
                  : 'Let brands and creators reach out for collaborations.'
              }
            />
          </div>
        </div>

        <Select
          id="v3-default-visibility"
          label={isPl ? 'Domyślna widoczność nowych publikacji' : 'Default post visibility'}
          value={userSettings?.defaultPostVisibility ?? 'space'}
          onChange={(e) =>
            void updateCore({
              defaultPostVisibility: e.target.value as VibeVisibility,
            })
          }
          options={[
            { value: 'space', label: isPl ? 'Publiczne (Przestrzeń)' : 'Public (Space)' },
            { value: 'followers', label: isPl ? 'Tylko obserwujący' : 'Followers only' },
            { value: 'draft', label: isPl ? 'Zapisz jako szkic' : 'Save as draft' },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ShortcutRow
          icon={<BarChart3 className="w-4 h-4" />}
          title={isPl ? 'Statystyki i analityka postów / VibeClips' : 'Post & Clip analytics'}
          desc={isPl ? 'Otwórz pełny panel Creator Hub' : 'Open full Creator Hub'}
          onClick={() => navigateToPath('/creator')}
        />
        <ShortcutRow
          icon={<Clapperboard className="w-4 h-4" />}
          title={isPl ? 'Szkice i publikacje' : 'Drafts & publishing'}
          desc={isPl ? 'Dokończ zapisane posty i rolki' : 'Finish saved drafts'}
          onClick={() => navigateToPath('/create')}
        />
        <ShortcutRow
          icon={<Sparkles className="w-4 h-4" />}
          title={isPl ? 'VibeClips Studio' : 'VibeClips Studio'}
          desc={isPl ? 'Montaż rolek i zaplanowane publikacje' : 'Edit clips & schedule posts'}
          onClick={() => navigateToPath('/studio')}
        />
        <ShortcutRow
          icon={<Palette className="w-4 h-4" />}
          title={isPl ? 'Portfolio i kontakt biznesowy' : 'Portfolio & business email'}
          desc={isPl ? 'Skonfiguruj w profilu twórcy' : 'Configure on your profile'}
          onClick={() => navigateToPath('/profile')}
        />
      </div>
    </div>
  );
}
