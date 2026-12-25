import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crown,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormControls';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { isPremiumActive } from '../../utils/premium';
import type { UserProfile } from '../../types/vibe';

async function compressCoverFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image load failed'));
    el.src = dataUrl;
  });
  const scale = Math.min(1, 1440 / Math.max(1, img.width), 720 / Math.max(1, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.78);
}
import {
  getProfileThemeMeta,
  PROFILE_THEMES,
  type ProfileButtonStyle,
  type ProfileCardStyle,
  type ProfileFieldPrivacy,
  type ProfileFontStyle,
  type ProfileOverviewSectionId,
  type ProfileSocialLink,
  type ProfileWidgetConfig,
  type ProfileWidgetType,
  type UserProfileExtended,
} from '../../types/profile2';
import { profile2Api } from '../../services/profile/profile2Api';
import { WIDGET_CATALOG } from './ProfileWidgetsSection';

type CustomizerSection = 'appearance' | 'identity' | 'widgets' | 'creator' | 'layout';

const SECTION_LABELS: Record<ProfileOverviewSectionId, { pl: string; en: string }> = {
  pinned: { pl: 'Przypięte treści', en: 'Pinned content' },
  widgets: { pl: 'Widżety profilu', en: 'Profile widgets' },
  posts: { pl: 'Ostatnie posty', en: 'Latest posts' },
  clips: { pl: 'Rolki VibeClips', en: 'VibeClips' },
  moments: { pl: 'Wyróżnione momenty', en: 'VibeMoments' },
  collections: { pl: 'Kolekcje', en: 'Collections' },
  circles: { pl: 'Społeczności VibeCircle', en: 'VibeCircle groups' },
  about: { pl: 'O mnie', en: 'About' },
};

interface ProfileCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  displayProfile: UserProfile;
  ext: UserProfileExtended;
  onSaved: (next: UserProfileExtended) => void;
}

export function ProfileCustomizerModal({
  isOpen,
  onClose,
  displayProfile,
  ext,
  onSaved,
}: ProfileCustomizerModalProps) {
  const { language } = useLanguage();
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();
  const isPl = language === 'pl';
  const isPremium = isPremiumActive(displayProfile);

  const [tab, setTab] = useState<CustomizerSection>('appearance');
  const [draft, setDraft] = useState<UserProfileExtended>(ext);
  const [interestsText, setInterestsText] = useState(ext.interests.join(', '));
  const [languagesText, setLanguagesText] = useState(ext.languages.join(', '));
  const [gamesText, setGamesText] = useState(ext.favoriteGames.join(', '));
  const [useCustomAccent, setUseCustomAccent] = useState(false);
  const [clearCover, setClearCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newWidgetType, setNewWidgetType] = useState<ProfileWidgetType>('favorite_music');

  useEffect(() => {
    if (!isOpen) return;
    setDraft(ext);
    setInterestsText(ext.interests.join(', '));
    setLanguagesText(ext.languages.join(', '));
    setGamesText(ext.favoriteGames.join(', '));
    setUseCustomAccent(
      Boolean(ext.customAccentHex && ext.customAccentHex.toLowerCase() !== '#7c5cff')
    );
    setClearCover(false);
  }, [isOpen, ext]);

  const previewTheme = getProfileThemeMeta(draft.activeThemeId);
  const previewAccent = useCustomAccent ? draft.customAccentHex : previewTheme.accentHex;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressCoverFile(file);
      setDraft((prev) => ({ ...prev, coverUrl: dataUrl }));
      setClearCover(false);
    } catch {
      showToast({
        title: isPl ? 'Nie udało się wczytać okładki' : 'Could not load cover image',
        variant: 'error',
      });
    }
  };

  const addSocialLink = () => {
    if (draft.socialLinks.length >= 8) return;
    const item: ProfileSocialLink = {
      id: `sl_${Date.now()}`,
      platform: 'website',
      label: '',
      url: '',
    };
    setDraft((prev) => ({ ...prev, socialLinks: [...prev.socialLinks, item] }));
  };

  const addWidget = () => {
    if (draft.widgets.length >= 11) return;
    const meta = WIDGET_CATALOG.find((c) => c.type === newWidgetType);
    const next: ProfileWidgetConfig = {
      id: `w_${newWidgetType}_${Date.now().toString(36)}`,
      type: newWidgetType,
      title: isPl ? meta?.labelPl || newWidgetType : meta?.labelEn || newWidgetType,
      content: '',
      styleVariant: 'default',
      visible: true,
      privacy: 'public',
      order: draft.widgets.length,
    };
    setDraft((prev) => ({ ...prev, widgets: [...prev.widgets, next] }));
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    return copy;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...draft,
        interests: interestsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        languages: languagesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        favoriteGames: gamesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        widgets: draft.widgets.map((w, idx) => ({ ...w, order: idx })),
        useCustomAccent,
        clearCover,
      };
      const res = await profile2Api.saveCustomization(payload);
      onSaved(res.profile);
      showToast({
        title: isPl ? 'Profil został zaktualizowany' : 'Profile customization saved',
        variant: 'success',
      });
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      showToast({
        title: isPl ? 'Nie udało się zapisać zmian' : 'Failed to save changes',
        description: message,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: CustomizerSection; label: string }> = [
    { id: 'appearance', label: isPl ? 'Wygląd' : 'Appearance' },
    { id: 'identity', label: isPl ? 'O mnie' : 'Identity' },
    { id: 'widgets', label: isPl ? 'Widżety' : 'Widgets' },
    { id: 'creator', label: isPl ? 'Twórca' : 'Creator' },
    { id: 'layout', label: isPl ? 'Układ' : 'Layout' },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Personalizacja profilu 2.0' : 'Profile 2.0 Customization'}
      description={
        isPl
          ? 'Podgląd na żywo, motywy, okładka, widżety i tryb twórcy.'
          : 'Live preview, themes, cover framing, widgets, and creator mode.'
      }
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {isPl ? 'Anuluj' : 'Cancel'}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? (isPl ? 'Zapisywanie...' : 'Saving...') : isPl ? 'Zapisz zmiany' : 'Save changes'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
        {/* Live Mini Preview */}
        <div className="relative h-28 rounded-2xl overflow-hidden border border-[var(--vs-border)] bg-gradient-to-br">
          <div className={`absolute inset-0 bg-gradient-to-br ${previewTheme.headerGradient}`} />
          {draft.coverUrl && !clearCover && (
            <img
              src={draft.coverUrl}
              alt="Preview"
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                objectPosition: `center ${draft.coverOffsetY}%`,
                transform: `scale(${draft.coverZoom})`,
              }}
            />
          )}
          <div
            className={`absolute inset-0 ${
              draft.animatedCover && isPremium ? 'motion-safe:animate-pulse' : ''
            }`}
            style={{
              background: `linear-gradient(to top, rgba(8,12,23,0.85), ${previewAccent}26)`,
            }}
          />
          <div className="relative z-10 h-full px-4 pb-3 flex items-end justify-between">
            <div>
              <p className="text-white font-bold text-base leading-tight">
                {displayProfile.displayName}
              </p>
              <p className="text-white/75 text-xs">
                @{displayProfile.handle}
                {draft.pronouns ? ` · ${draft.pronouns}` : ''}
              </p>
            </div>
            <span
              className="px-2.5 py-1 text-[11px] font-semibold text-white rounded-lg"
              style={{ backgroundColor: previewAccent }}
            >
              {previewTheme.namePl}
            </span>
          </div>
        </div>

        {/* Sub Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--vs-accent)] text-white'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-text-secondary)] hover:text-[var(--vs-text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB: APPEARANCE */}
        {tab === 'appearance' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-[var(--vs-text-secondary)] mb-2">
                {isPl ? 'Motyw profilu (8 motywów)' : 'Profile theme (8 themes)'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PROFILE_THEMES.map((theme) => {
                  const locked = theme.premiumOnly && !isPremium;
                  const active = draft.activeThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          navigateToPath('/premium');
                          onClose();
                          return;
                        }
                        setDraft((prev) => ({
                          ...prev,
                          activeThemeId: theme.id,
                          customAccentHex: useCustomAccent ? prev.customAccentHex : theme.accentHex,
                        }));
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--vs-accent)] ring-2 ring-[var(--vs-accent)]/30 bg-[var(--vs-surface-subtle)]'
                          : 'border-[var(--vs-border)] hover:border-[var(--vs-border-strong)]'
                      }`}
                    >
                      <div
                        className="h-9 rounded-lg mb-2"
                        style={{ background: theme.swatchGradient }}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[var(--vs-text-primary)]">
                          {isPl ? theme.namePl : theme.nameEn}
                        </span>
                        {theme.premiumOnly && (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cover Upload + Framing */}
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--vs-text-primary)]">
                  {isPl ? 'Okładka profilu' : 'Profile cover'}
                </p>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs font-medium cursor-pointer hover:border-[var(--vs-border-strong)]">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {isPl ? 'Wgraj obraz' : 'Upload image'}
                    <input type="file" accept="image/*" className="sr-only" onChange={handleCoverUpload} />
                  </label>
                  {draft.coverUrl && !clearCover && (
                    <button
                      type="button"
                      onClick={() => setClearCover(true)}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      {isPl ? 'Usuń' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-[var(--vs-text-muted)]">
                  <span>
                    {isPl ? 'Pozycja pionowa' : 'Vertical position'}: {draft.coverOffsetY}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={draft.coverOffsetY}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, coverOffsetY: Number(e.target.value) }))
                    }
                    className="w-full accent-[var(--vs-accent)]"
                  />
                </label>
                <label className="space-y-1 text-xs text-[var(--vs-text-muted)]">
                  <span>
                    {isPl ? 'Przybliżenie' : 'Zoom'}: {draft.coverZoom.toFixed(2)}×
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={1.6}
                    step={0.05}
                    value={draft.coverZoom}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, coverZoom: Number(e.target.value) }))
                    }
                    className="w-full accent-[var(--vs-accent)]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isPremium}
                    checked={draft.animatedCover}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, animatedCover: e.target.checked }))
                    }
                  />
                  <span>{isPl ? 'Animowana okładka' : 'Animated cover'}</span>
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!isPremium}
                    checked={useCustomAccent}
                    onChange={(e) => setUseCustomAccent(e.target.checked)}
                  />
                  <span>{isPl ? 'Własny kolor HEX' : 'Custom HEX accent'}</span>
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                </label>
                {useCustomAccent && isPremium && (
                  <input
                    type="color"
                    value={draft.customAccentHex}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, customAccentHex: e.target.value }))
                    }
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                )}
              </div>
            </div>

            {/* Style Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                id="p2-card-style"
                label={isPl ? 'Styl kart' : 'Card style'}
                value={draft.cardStyle}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, cardStyle: e.target.value as ProfileCardStyle }))
                }
                options={[
                  { value: 'glass', label: 'Glassmorphism' },
                  { value: 'solid', label: 'Solid' },
                  { value: 'outline', label: 'Outline' },
                  { value: 'minimal', label: 'Minimal' },
                ]}
              />
              <Select
                id="p2-btn-style"
                label={isPl ? 'Styl przycisków' : 'Button style'}
                value={draft.buttonStyle}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    buttonStyle: e.target.value as ProfileButtonStyle,
                  }))
                }
                options={[
                  { value: 'rounded', label: 'Rounded' },
                  { value: 'pill', label: 'Pill' },
                  { value: 'sharp', label: 'Sharp' },
                ]}
              />
              <Select
                id="p2-font-style"
                label={isPl ? 'Styl czcionki' : 'Font style'}
                value={draft.fontStyle}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, fontStyle: e.target.value as ProfileFontStyle }))
                }
                options={[
                  { value: 'sans', label: 'Sans (Default)' },
                  { value: 'display', label: 'Display' },
                  { value: 'serif', label: 'Serif' },
                  { value: 'mono', label: 'Mono' },
                ]}
              />
            </div>
          </div>
        )}

        {/* TAB: IDENTITY */}
        {tab === 'identity' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                id="p2-pronouns"
                label={isPl ? 'Zaimki (opcjonalnie)' : 'Pronouns (optional)'}
                value={draft.pronouns}
                placeholder="on/jego · ona/jej · they/them"
                onChange={(e) => setDraft((prev) => ({ ...prev, pronouns: e.target.value }))}
              />
              <Input
                id="p2-website"
                label={isPl ? 'Strona internetowa' : 'Website'}
                value={draft.website}
                placeholder="https://twojastrona.pl"
                onChange={(e) => setDraft((prev) => ({ ...prev, website: e.target.value }))}
              />
            </div>
            <Input
              id="p2-interests"
              label={isPl ? 'Zainteresowania (po przecinku)' : 'Interests (comma separated)'}
              value={interestsText}
              placeholder="fotografia, design, muzyka, podróże"
              onChange={(e) => setInterestsText(e.target.value)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                id="p2-languages"
                label={isPl ? 'Języki (po przecinku)' : 'Languages (comma separated)'}
                value={languagesText}
                placeholder="Polski, English"
                onChange={(e) => setLanguagesText(e.target.value)}
              />
              <Input
                id="p2-games"
                label={isPl ? 'Ulubione gry (po przecinku)' : 'Favorite games (comma separated)'}
                value={gamesText}
                placeholder="Valorant, Minecraft"
                onChange={(e) => setGamesText(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                id="p2-music"
                label={isPl ? 'Ulubiona muzyka' : 'Favorite music'}
                value={draft.favoriteMusic}
                placeholder="Synthwave / Indie Pop"
                onChange={(e) => setDraft((prev) => ({ ...prev, favoriteMusic: e.target.value }))}
              />
              <Input
                id="p2-playing"
                label={isPl ? 'Teraz słucham (ręcznie)' : 'Currently playing (manual)'}
                value={draft.currentlyPlaying}
                placeholder="Artysta – Tytuł"
                disabled={!draft.currentlyPlayingOptIn}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, currentlyPlaying: e.target.value }))
                }
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.currentlyPlayingOptIn}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, currentlyPlayingOptIn: e.target.checked }))
                }
              />
              {isPl
                ? 'Pokaż ręcznie ustawiony status „Teraz słucham” (bez fałszywej synchronizacji na żywo)'
                : 'Show manual "Currently playing" status (no fake live sync)'}
            </label>
            <Textarea
              id="p2-quote"
              label={isPl ? 'Cytat dnia' : 'Daily quote'}
              value={draft.dailyQuote}
              rows={2}
              onChange={(e) => setDraft((prev) => ({ ...prev, dailyQuote: e.target.value }))}
            />

            {/* Social Links */}
            <div className="space-y-2 pt-2 border-t border-[var(--vs-border)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--vs-text-primary)]">
                  {isPl ? 'Linki społecznościowe (maks. 8)' : 'Social links (max 8)'}
                </p>
                <Button variant="secondary" size="sm" onClick={addSocialLink}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  {isPl ? 'Dodaj' : 'Add'}
                </Button>
              </div>
              {draft.socialLinks.map((link, idx) => (
                <div key={link.id} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={link.platform}
                    onChange={(e) => {
                      const next = [...draft.socialLinks];
                      next[idx] = {
                        ...next[idx],
                        platform: e.target.value as ProfileSocialLink['platform'],
                      };
                      setDraft((prev) => ({ ...prev, socialLinks: next }));
                    }}
                    className="col-span-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2 py-2 text-xs text-[var(--vs-text-primary)]"
                  >
                    <option value="website">WWW</option>
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                    <option value="tiktok">TikTok</option>
                    <option value="github">GitHub</option>
                    <option value="x">X</option>
                    <option value="discord">Discord</option>
                    <option value="other">Inne</option>
                  </select>
                  <input
                    value={link.label}
                    placeholder={isPl ? 'Etykieta' : 'Label'}
                    onChange={(e) => {
                      const next = [...draft.socialLinks];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setDraft((prev) => ({ ...prev, socialLinks: next }));
                    }}
                    className="col-span-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2.5 py-2 text-xs text-[var(--vs-text-primary)]"
                  />
                  <input
                    value={link.url}
                    placeholder="https://..."
                    onChange={(e) => {
                      const next = [...draft.socialLinks];
                      next[idx] = { ...next[idx], url: e.target.value };
                      setDraft((prev) => ({ ...prev, socialLinks: next }));
                    }}
                    className="col-span-5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2.5 py-2 text-xs text-[var(--vs-text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        socialLinks: prev.socialLinks.filter((_, i) => i !== idx),
                      }))
                    }
                    className="col-span-1 flex justify-center text-rose-400 hover:opacity-75 cursor-pointer"
                    aria-label="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: WIDGETS */}
        {tab === 'widgets' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[200px]">
                <Select
                  id="p2-add-widget"
                  label={isPl ? 'Dodaj widżet' : 'Add widget'}
                  value={newWidgetType}
                  onChange={(e) => setNewWidgetType(e.target.value as ProfileWidgetType)}
                  options={WIDGET_CATALOG.map((w) => ({
                    value: w.type,
                    label: isPl ? w.labelPl : w.labelEn,
                  }))}
                />
              </div>
              <Button size="sm" onClick={addWidget}>
                <Plus className="w-4 h-4 mr-1" />
                {isPl ? 'Dodaj' : 'Add'}
              </Button>
            </div>
            {draft.widgets.length === 0 ? (
              <p className="text-xs text-[var(--vs-text-muted)] py-4 text-center">
                {isPl ? 'Brak aktywnych widżetów. Dodaj pierwszy powyżej.' : 'No widgets yet.'}
              </p>
            ) : (
              draft.widgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <input
                      value={w.title}
                      onChange={(e) => {
                        const next = [...draft.widgets];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setDraft((prev) => ({ ...prev, widgets: next }));
                      }}
                      className="bg-transparent text-xs font-semibold text-[var(--vs-text-primary)] w-full focus:outline-none"
                    />
                    <select
                      value={w.privacy}
                      onChange={(e) => {
                        const next = [...draft.widgets];
                        next[idx] = {
                          ...next[idx],
                          privacy: e.target.value as ProfileFieldPrivacy,
                        };
                        setDraft((prev) => ({ ...prev, widgets: next }));
                      }}
                      className="mt-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] px-2 py-1 text-[11px] text-[var(--vs-text-secondary)]"
                    >
                      <option value="public">{isPl ? 'Publiczny' : 'Public'}</option>
                      <option value="followers">{isPl ? 'Obserwujący' : 'Followers'}</option>
                      <option value="private">{isPl ? 'Tylko ja' : 'Only me'}</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          widgets: moveItem(prev.widgets, idx, -1),
                        }))
                      }
                      className="p-1.5 rounded-lg hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          widgets: moveItem(prev.widgets, idx, 1),
                        }))
                      }
                      className="p-1.5 rounded-lg hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...draft.widgets];
                        next[idx] = { ...next[idx], visible: !next[idx].visible };
                        setDraft((prev) => ({ ...prev, widgets: next }));
                      }}
                      className="p-1.5 rounded-lg hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      {w.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          widgets: prev.widgets.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB: CREATOR MODE */}
        {tab === 'creator' && (
          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[var(--vs-text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.creatorMode.enabled}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    creatorMode: { ...prev.creatorMode, enabled: e.target.checked },
                  }))
                }
              />
              {isPl ? 'Włącz tryb twórcy (Creator Profile Mode)' : 'Enable Creator Profile Mode'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                id="p2-creator-cat"
                label={isPl ? 'Kategoria twórcy' : 'Creator category'}
                value={draft.creatorMode.category}
                placeholder="Fotograf / Twórca wideo / Muzyk"
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    creatorMode: { ...prev.creatorMode, category: e.target.value },
                  }))
                }
              />
              <Input
                id="p2-creator-email"
                label={isPl ? 'E-mail biznesowy' : 'Business email'}
                value={draft.creatorMode.businessEmail}
                placeholder="kontakt@twojadomena.pl"
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    creatorMode: { ...prev.creatorMode, businessEmail: e.target.value },
                  }))
                }
              />
            </div>
            <Input
              id="p2-creator-tagline"
              label={isPl ? 'Krótki nagłówek' : 'Tagline'}
              value={draft.creatorMode.tagline}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  creatorMode: { ...prev.creatorMode, tagline: e.target.value },
                }))
              }
            />
            <Input
              id="p2-creator-portfolio"
              label={isPl ? 'Link do portfolio' : 'Portfolio URL'}
              value={draft.creatorMode.portfolioUrl}
              placeholder="https://portfolio.example.com"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  creatorMode: { ...prev.creatorMode, portfolioUrl: e.target.value },
                }))
              }
            />
            <Textarea
              id="p2-creator-collab"
              label={isPl ? 'Notatka o współpracy' : 'Collaborations note'}
              value={draft.creatorMode.collaborationsNote}
              rows={2}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  creatorMode: { ...prev.creatorMode, collaborationsNote: e.target.value },
                }))
              }
            />
            <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.creatorMode.showPublicStats}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    creatorMode: { ...prev.creatorMode, showPublicStats: e.target.checked },
                  }))
                }
              />
              {isPl
                ? 'Udostępniaj publiczne podsumowanie statystyk w widżecie twórcy'
                : 'Show public creator summary stats in widget'}
            </label>
          </div>
        )}

        {/* TAB: LAYOUT */}
        {tab === 'layout' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--vs-text-muted)]">
              {isPl
                ? 'Ustal kolejność sekcji na zakładce Przegląd.'
                : 'Arrange section order on the Overview tab.'}
            </p>
            <div className="space-y-2">
              {draft.sectionOrder.map((sec, idx) => (
                <div
                  key={sec}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]"
                >
                  <span className="text-sm font-medium text-[var(--vs-text-primary)]">
                    {isPl ? SECTION_LABELS[sec].pl : SECTION_LABELS[sec].en}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          sectionOrder: moveItem(prev.sectionOrder, idx, -1),
                        }))
                      }
                      className="p-1.5 rounded-lg hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          sectionOrder: moveItem(prev.sectionOrder, idx, 1),
                        }))
                      }
                      className="p-1.5 rounded-lg hover:bg-[var(--vs-surface)] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showAvailability}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showAvailability: e.target.checked }))
                  }
                />
                {isPl ? 'Wskaźnik dostępności na awatarze' : 'Show availability indicator'}
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--vs-text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showCircleCount}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showCircleCount: e.target.checked }))
                  }
                />
                {isPl ? 'Liczba społeczności VibeCircle' : 'Show VibeCircle count'}
              </label>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
