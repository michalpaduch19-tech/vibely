import React, { useEffect, useState } from 'react';
import { BarChart3, Briefcase, ExternalLink, ShieldCheck, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import {
  CREATOR_CATEGORIES,
  type CreatorAccountSettings,
  type CreatorAccountType,
} from '../../utils/creatorDashboard';
import { type CreatorViewsConfig } from '../../utils/creatorViewsConfig';
import { Button } from '../ui/Button';
import { Input, Select, Switch, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface CreatorAccountModalProps {
  isOpen: boolean;
  settings: CreatorAccountSettings;
  viewsConfig: CreatorViewsConfig;
  onClose: () => void;
  onSaveSettings: (next: CreatorAccountSettings) => void;
  onUpdateViewsConfig: (patch: Partial<CreatorViewsConfig>) => void;
}

export function CreatorAccountModal({
  isOpen,
  settings,
  viewsConfig,
  onClose,
  onSaveSettings,
  onUpdateViewsConfig,
}: CreatorAccountModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();

  const [draft, setDraft] = useState<CreatorAccountSettings>(settings);

  useEffect(() => {
    if (isOpen) setDraft(settings);
  }, [isOpen, settings]);

  const accountTypes: Array<{
    id: CreatorAccountType;
    label: string;
    desc: string;
  }> = isPl
    ? [
        {
          id: 'personal',
          label: 'Osobiste',
          desc: 'Standardowy profil do dzielenia się chwilami bez publicznych narzędzi twórcy.',
        },
        {
          id: 'creator',
          label: 'Twórca',
          desc: 'Dostęp do panelu statystyk, kalendarza i narzędzi Studio.',
        },
        {
          id: 'professional',
          label: 'Profesjonalne / Firmowe',
          desc: 'Dla marek i projektów z opcją danych kontaktowych i opisu działalności.',
        },
      ]
    : [
        {
          id: 'personal',
          label: 'Personal',
          desc: 'Standard profile focused on sharing without public creator tools.',
        },
        {
          id: 'creator',
          label: 'Creator',
          desc: 'Full access to analytics dashboard, calendar, and Studio tools.',
        },
        {
          id: 'professional',
          label: 'Professional / Business',
          desc: 'For brands and projects with public contact and business description.',
        },
      ];

  const handleSave = () => {
    onSaveSettings(draft);
    showToast({
      variant: 'success',
      title: isPl ? 'Zapisano ustawienia konta twórcy' : 'Creator settings saved',
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Ustawienia konta twórcy' : 'Creator account settings'}
      description={
        isPl
          ? 'Zmiana typu konta nigdy nie usuwa Twoich postów, obserwujących ani historii.'
          : 'Switching account types never removes your posts, followers, or history.'
      }
      maxWidthClass="md:max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
            onClick={() => {
              onClose();
              navigateToPath('/settings');
            }}
          >
            {isPl ? 'Ustawienia prywatności' : 'Privacy settings'}
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button onClick={handleSave}>
              {isPl ? 'Zapisz' : 'Save'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Account Type */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-2">
            <User className="w-4 h-4 text-[var(--vs-accent-ink)]" />
            <span>{isPl ? 'Typ konta' : 'Account type'}</span>
          </h3>
          <div className="grid grid-cols-1 gap-2">
            {accountTypes.map((opt) => {
              const selected = draft.accountType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDraft((prev) => ({ ...prev, accountType: opt.id }))}
                  className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)]/50'
                      : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/40 hover:border-[var(--vs-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--vs-ink)]">
                      {opt.label}
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        selected ? 'border-[var(--vs-accent)]' : 'border-[var(--vs-border-strong)]'
                      }`}
                    >
                      {selected && <span className="w-2 h-2 rounded-full bg-[var(--vs-accent)]" />}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category & Public Profile Info */}
        <div className="space-y-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/40 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
            <Briefcase className="w-4 h-4 text-[var(--vs-accent-ink)]" />
            <span>{isPl ? 'Profil twórcy' : 'Creator profile'}</span>
          </div>

          <Select
            id="creator-acc-category"
            label={isPl ? 'Kategoria profilu' : 'Profile category'}
            value={draft.category}
            onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
            options={CREATOR_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />

          <Textarea
            id="creator-acc-desc"
            label={isPl ? 'Opis działalności (opcjonalnie)' : 'Public activity description (optional)'}
            value={draft.publicDescription}
            onChange={(e) => setDraft((prev) => ({ ...prev, publicDescription: e.target.value }))}
            maxLength={280}
          />

          <Switch
            id="creator-acc-contact-toggle"
            checked={draft.publicContactEnabled}
            onChange={(v) => setDraft((prev) => ({ ...prev, publicContactEnabled: v }))}
            label={isPl ? 'Widoczność danych kontaktowych' : 'Show public contact info'}
            description={
              isPl
                ? 'Ułatwia kontakt w sprawach współprac bez ujawniania prywatnego adresu.'
                : 'Make collaboration inquiries easier without exposing private login email.'
            }
          />

          {draft.publicContactEnabled && (
            <Input
              id="creator-acc-email"
              type="email"
              label={isPl ? 'Kontaktowy e-mail (opcjonalnie)' : 'Contact email (optional)'}
              value={draft.publicContactEmail}
              onChange={(e) => setDraft((prev) => ({ ...prev, publicContactEmail: e.target.value }))}
              placeholder="kontakt@twojamarka.pl"
            />
          )}
        </div>

        {/* Analytics & Display Toggles */}
        <div className="space-y-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
            <BarChart3 className="w-4 h-4 text-[#38BDF8]" />
            <span>{isPl ? 'Pomiar statystyk i widoczność' : 'Analytics & visibility'}</span>
          </div>

          <Switch
            id="creator-acc-tools"
            checked={draft.showCreatorTools}
            onChange={(v) => setDraft((prev) => ({ ...prev, showCreatorTools: v }))}
            label={isPl ? 'Dostępność narzędzi twórcy' : 'Show creator shortcuts'}
            description={
              isPl
                ? 'Pokazuj skróty do Studio, kalendarza i statystyk na panelu.'
                : 'Display Studio, calendar, and analytics shortcuts on the hub.'
            }
          />

          <Switch
            id="creator-acc-stats"
            checked={draft.showProfileStats}
            onChange={(v) => setDraft((prev) => ({ ...prev, showProfileStats: v }))}
            label={isPl ? 'Statystyki profilu' : 'Profile statistics'}
            description={
              isPl
                ? 'Włącz widoczność podsumowań i wykresów w panelu twórcy.'
                : 'Enable profile summary metrics and charts in the dashboard.'
            }
          />

          <Switch
            id="creator-views-tracking-acc"
            checked={viewsConfig.trackingEnabled}
            onChange={(checked) => onUpdateViewsConfig({ trackingEnabled: checked })}
            label={isPl ? 'Zliczanie wyświetleń rolek' : 'Track reel views'}
            description={
              isPl
                ? 'Wyłącza lub włącza zbieranie zdarzeń wyświetleń dla Twoich materiałów.'
                : 'Enable or pause passive view counting on your content.'
            }
          />

          <Switch
            id="creator-views-ignore-own-acc"
            checked={viewsConfig.ignoreOwnViews}
            disabled={!viewsConfig.trackingEnabled}
            onChange={(checked) => onUpdateViewsConfig({ ignoreOwnViews: checked })}
            label={isPl ? 'Ignoruj własne wyświetlenia' : 'Ignore own views'}
            description={
              isPl
                ? 'Chroni statystyki przed sztucznym zawyżaniem przez autora.'
                : 'Prevents your own views from inflating play counts.'
            }
          />

          <Switch
            id="creator-views-chart-acc"
            checked={viewsConfig.showViewsOnChart}
            onChange={(checked) => onUpdateViewsConfig({ showViewsOnChart: checked })}
            label={isPl ? 'Pokazuj wyświetlenia na wykresach' : 'Show views on charts'}
          />
        </div>

        <div className="flex items-start gap-2 text-[11px] text-[var(--vs-ink-muted)]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#6EE7B7] mt-0.5" />
          <span>
            {isPl
              ? 'Zmiany typu konta i opisu są przechowywane dla Twojego profilu i nie wpływają na bezpieczeństwo ani widoczność istniejących postów.'
              : 'Account type and metadata changes never affect the security or visibility of your existing posts.'}
          </span>
        </div>
      </div>
    </Modal>
  );
}
