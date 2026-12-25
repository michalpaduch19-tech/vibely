import React, { useEffect, useState } from 'react';
import { Palette, Shield, SlidersHorizontal, UserCog } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { profile2Api } from '../../services/profile/profile2Api';
import type { ProfileFieldPrivacy, UserProfileExtended } from '../../types/profile2';

interface ProfileSettings2ModalProps {
  isOpen: boolean;
  onClose: () => void;
  ext: UserProfileExtended;
  onSaved: (next: UserProfileExtended) => void;
  onOpenFullSettings: () => void;
  onOpenCustomizer: () => void;
}

const PRIVACY_ROWS: Array<{
  key: keyof UserProfileExtended['privacy'];
  pl: string;
  en: string;
  hintPl?: string;
}> = [
  { key: 'location', pl: 'Lokalizacja', en: 'Location' },
  { key: 'website', pl: 'Strona internetowa', en: 'Website' },
  { key: 'socialLinks', pl: 'Linki społecznościowe', en: 'Social links' },
  { key: 'interests', pl: 'Zainteresowania', en: 'Interests' },
  { key: 'languages', pl: 'Języki', en: 'Languages' },
  { key: 'circles', pl: 'Grupy VibeCircle', en: 'VibeCircle groups' },
  { key: 'collections', pl: 'Kolekcje', en: 'Collections' },
  { key: 'followers', pl: 'Lista obserwujących i obserwowanych', en: 'Followers list' },
  { key: 'creatorStats', pl: 'Statystyki twórcy', en: 'Creator stats' },
  { key: 'businessEmail', pl: 'E-mail biznesowy', en: 'Business email' },
  {
    key: 'activity',
    pl: 'Aktywność i status online',
    en: 'Activity & online status',
    hintPl: 'Decyduje, kto widzi Twój status dostępności i ostatnią aktywność.',
  },
];

export function ProfileSettings2Modal({
  isOpen,
  onClose,
  ext,
  onSaved,
  onOpenFullSettings,
  onOpenCustomizer,
}: ProfileSettings2ModalProps) {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isPl = language === 'pl';
  const [privacy, setPrivacy] = useState(ext.privacy);
  const [showAvailability, setShowAvailability] = useState(ext.showAvailability);
  const [saving, setSaving] = useState(false);

  const hasChanges =
    showAvailability !== ext.showAvailability ||
    PRIVACY_ROWS.some((row) => privacy[row.key] !== ext.privacy[row.key]);

  useEffect(() => {
    if (!isOpen) return;
    setPrivacy(ext.privacy);
    setShowAvailability(ext.showAvailability);
  }, [isOpen, ext]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await profile2Api.saveCustomization({
        ...ext,
        privacy,
        showAvailability,
      });
      onSaved(res.profile);
      showToast({
        title: isPl ? 'Zapisano ustawienia prywatności profilu' : 'Profile privacy saved',
        variant: 'success',
      });
      onClose();
    } catch (err) {
      showToast({
        title: isPl ? 'Błąd zapisu' : 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Ustawienia profilu 2.0' : 'Profile 2.0 Settings'}
      description={
        isPl
          ? 'Kontroluj widoczność każdego pola profilu osobno (Publiczne / Obserwujący / Tylko ja).'
          : 'Control privacy per profile field (Public / Followers / Only me).'
      }
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onOpenFullSettings}>
            <SlidersHorizontal className="w-4 h-4 mr-1.5" />
            {isPl ? 'Settings 3.0' : 'Full settings'}
          </Button>
          <div className="flex items-center gap-2">
            {hasChanges && (
              <span className="hidden sm:inline text-xs font-medium text-amber-500">
                {isPl ? 'Niezapisane zmiany' : 'Unsaved changes'}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? '...' : isPl ? 'Zapisz' : 'Save'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCustomizer();
            }}
            className="flex items-center gap-2 p-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-border-strong)] text-xs font-semibold text-[var(--vs-text-primary)] cursor-pointer"
          >
            <Palette className="w-4 h-4 text-[var(--vs-accent)]" />
            {isPl ? 'Personalizuj wygląd' : 'Customize look'}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSettings();
            }}
            className="flex items-center gap-2 p-3 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-border-strong)] text-xs font-semibold text-[var(--vs-text-primary)] cursor-pointer"
          >
            <UserCog className="w-4 h-4 text-[var(--vs-accent)]" />
            {isPl ? 'Pełne ustawienia konta' : 'Account & privacy'}
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-[var(--vs-text-secondary)] inline-flex items-center gap-1.5 mb-1">
            <Shield className="w-3.5 h-3.5" />
            {isPl ? 'Widoczność poszczególnych pól' : 'Per-field privacy'}
          </p>
          {PRIVACY_ROWS.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--vs-border)]/70 last:border-b-0"
            >
              <div className="min-w-0">
                <span className="block text-sm text-[var(--vs-text-primary)]">
                  {isPl ? row.pl : row.en}
                </span>
                {isPl && row.hintPl && (
                  <span className="block text-[11px] text-[var(--vs-text-muted)]">
                    {row.hintPl}
                  </span>
                )}
              </div>
              <select
                value={privacy[row.key] || 'public'}
                onChange={(e) =>
                  setPrivacy((prev) => ({
                    ...prev,
                    [row.key]: e.target.value as ProfileFieldPrivacy,
                  }))
                }
                className="shrink-0 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--vs-text-primary)]"
              >
                <option value="public">{isPl ? 'Publiczne' : 'Public'}</option>
                <option value="followers">{isPl ? 'Obserwujący' : 'Followers'}</option>
                <option value="private">{isPl ? 'Tylko ja' : 'Only me'}</option>
              </select>
            </div>
          ))}
        </div>

        <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--vs-border)] text-xs text-[var(--vs-text-secondary)] cursor-pointer">
          <span>
            {isPl
              ? 'Pokazuj wskaźnik dostępności na awatarze'
              : 'Show availability indicator on avatar'}
          </span>
          <input
            type="checkbox"
            checked={showAvailability}
            onChange={(e) => setShowAvailability(e.target.checked)}
            className="w-4 h-4 accent-violet-600"
          />
        </label>
      </div>
    </Modal>
  );
}
