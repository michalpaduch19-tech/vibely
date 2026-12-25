import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  EyeOff,
  Globe,
  Hash,
  ImagePlus,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormControls';
import { useToast } from '../../context/ToastContext';
import { circleApi } from '../../services/circles/circleApi';
import { compressImageToDataUrl } from '../../utils/imageCompression';
import { MemberLimitInput } from './MemberLimitInput';
import { VC_DEFAULT_COMMUNITY_COVER } from './CircleAuroraPrimitives';
import {
  CIRCLE_ACCENT_STYLES,
  CIRCLE_CATEGORIES,
  getCircleCategoryLabel,
  getCirclePrivacyLabel,
  type CircleAccentColor,
  type CircleCategory,
  type CirclePrivacy,
  type CircleThemeStyle,
} from '../../types/circles';

interface CircleCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPl: boolean;
  onCreated: (circleId: string) => void;
}

const PRESET_CHANNELS: Array<{ key: string; pl: string; en: string; descPl: string }> = [
  { key: 'ogolne', pl: '#ogólne', en: '#general', descPl: 'Codzienne rozmowy społeczności' },
  { key: 'ogloszenia', pl: '#ogłoszenia', en: '#announcements', descPl: 'Ważne informacje od zespołu' },
  { key: 'dyskusje', pl: '#dyskusje', en: '#discussions', descPl: 'Dłuższe wątki i opinie' },
  { key: 'powitania', pl: '#powitania', en: '#introductions', descPl: 'Przedstaw się nowym osobom' },
  { key: 'multimedia', pl: '#multimedia', en: '#media', descPl: 'Zdjęcia, wideo i projekty' },
  { key: 'pytania', pl: '#pytania', en: '#questions', descPl: 'Pomoc i Q&A' },
  { key: 'wydarzenia', pl: '#wydarzenia', en: '#events', descPl: 'Spotkania i terminy' },
  { key: 'ankiety', pl: '#ankiety', en: '#polls', descPl: 'Głosowania społeczności' },
];

const THEME_OPTIONS: Array<{ id: CircleThemeStyle; pl: string; en: string }> = [
  { id: 'glass', pl: 'Glass', en: 'Glass' },
  { id: 'minimal', pl: 'Minimal', en: 'Minimal' },
  { id: 'gradient', pl: 'Gradient', en: 'Gradient' },
  { id: 'classic', pl: 'Klasyczny', en: 'Classic' },
];

export function CircleCreateModal({
  isOpen,
  onClose,
  isPl,
  onCreated,
}: CircleCreateModalProps) {
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Basics
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CircleCategory>('technology');
  const [hashtagsRaw, setHashtagsRaw] = useState('');

  // Step 2: Visuals
  const [accentColor, setAccentColor] = useState<CircleAccentColor>('violet');
  const [themeStyle, setThemeStyle] = useState<CircleThemeStyle>('glass');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');

  // Step 3: Privacy & Rules
  const [privacy, setPrivacy] = useState<CirclePrivacy>('public');
  const [requireApproval, setRequireApproval] = useState(false);
  const [rules, setRules] = useState('');
  const [memberLimit, setMemberLimit] = useState('500');
  const [showOnMemberProfiles, setShowOnMemberProfiles] = useState(true);

  // Step 4: Channels & Defaults
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    'ogolne',
    'ogloszenia',
    'dyskusje',
    'powitania',
    'multimedia',
  ]);
  const [defaultRole, setDefaultRole] = useState<'member' | 'guest'>('member');
  const [welcomeMessageEnabled, setWelcomeMessageEnabled] = useState(true);
  const [welcomeMessageText, setWelcomeMessageText] = useState('');
  const [notifyNewMember, setNotifyNewMember] = useState(true);
  const [autoPinAnnouncements, setAutoPinAnnouncements] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const handleImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDimension: kind === 'banner' ? 960 : 440,
        maxDataUrlLength: kind === 'banner' ? 220_000 : 120_000,
        initialQuality: 0.78,
      });
      if (kind === 'avatar') setAvatarUrl(dataUrl);
      else setBannerUrl(dataUrl);
    } catch {
      showToast({
        title: isPl ? 'Nie udało się wczytać obrazu' : 'Could not load image',
        variant: 'error',
      });
    }
  };

  const toggleChannel = (key: string) => {
    setSelectedChannels((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const nextStep = () => {
    if (step === 1 && name.trim().length < 2) {
      showToast({
        title: isPl ? 'Podaj nazwę społeczności (min. 2 znaki)' : 'Enter a community name (min. 2 chars)',
        variant: 'warning',
      });
      return;
    }
    if (step < 5) setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const resetAll = () => {
    setStep(1);
    setName('');
    setUsername('');
    setDescription('');
    setHashtagsRaw('');
    setAvatarUrl('');
    setBannerUrl('');
    setRules('');
    setWelcomeMessageText('');
  };

  const handleSubmit = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setStep(1);
      showToast({
        title: isPl ? 'Podaj nazwę społeczności (min. 2 znaki)' : 'Enter a name (min. 2 chars)',
        variant: 'warning',
      });
      return;
    }
    setSubmitting(true);
    try {
      const hashtags = hashtagsRaw
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean)
        .slice(0, 8);

      const result = await circleApi.createCircle({
        name: cleanName,
        username: username.trim() || undefined,
        description: description.trim(),
        category,
        hashtags,
        privacy,
        accentColor,
        themeStyle,
        requireApproval,
        rules: rules.trim(),
        selectedChannels: selectedChannels.length > 0 ? selectedChannels : ['ogolne', 'ogloszenia'],
        defaultRole,
        welcomeMessageEnabled,
        welcomeMessageText: welcomeMessageText.trim(),
        notifyNewMember,
        autoPinAnnouncements,
        memberLimit: Math.min(5000, Math.max(2, Math.round(Number(memberLimit) || 500))),
        showOnMemberProfiles,
        avatarUrl: avatarUrl || undefined,
        bannerUrl: bannerUrl || undefined,
      });
      showToast({
        title: isPl ? 'Utworzono społeczność VibeCircle' : 'VibeCircle community created',
        description: isPl
          ? 'Skonfigurowano wybrane kanały, reguły i ustawienia.'
          : 'Channels, rules, and settings are ready.',
        variant: 'success',
      });
      resetAll();
      onCreated(result.circleId);
      onClose();
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się utworzyć społeczności' : 'Failed to create community',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const accent = CIRCLE_ACCENT_STYLES[accentColor];
  const stepTitles = isPl
    ? ['Podstawy', 'Wygląd', 'Prywatność', 'Kanały', 'Podgląd']
    : ['Basics', 'Look', 'Privacy', 'Channels', 'Preview'];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Kreator nowej społeczności VibeCircle' : 'Create VibeCircle community'}
      description={`${isPl ? 'Krok' : 'Step'} ${step}/5 · ${stepTitles[step - 1]}`}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-2.5 w-full">
          <Button
            variant="ghost"
            leftIcon={step > 1 ? <ArrowLeft className="w-4 h-4" /> : undefined}
            onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5) : onClose())}
            disabled={submitting}
          >
            {step > 1 ? (isPl ? 'Wstecz' : 'Back') : isPl ? 'Anuluj' : 'Cancel'}
          </Button>
          {step < 5 ? (
            <Button
              variant="primary"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={nextStep}
            >
              {isPl ? 'Dalej' : 'Next'}
            </Button>
          ) : (
            <Button
              variant="primary"
              isLoading={submitting}
              leftIcon={<Sparkles className="w-4 h-4" />}
              onClick={() => void handleSubmit()}
            >
              {isPl ? 'Utwórz społeczność' : 'Create community'}
            </Button>
          )}
        </div>
      }
    >
      {/* Stepper bar */}
      <div className="mb-5 grid grid-cols-5 gap-2">
        {stepTitles.map((label, idx) => {
          const n = (idx + 1) as 1 | 2 | 3 | 4 | 5;
          const active = n === step;
          const done = n < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => (n <= step || name.trim().length >= 2) && setStep(n)}
              className="flex flex-col items-start gap-1.5 text-left cursor-pointer"
            >
              <div
                className={`h-1.5 w-full rounded-full transition-all ${
                  done || active
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#648BFF]'
                    : 'bg-[var(--vc-surface-secondary)]'
                }`}
              />
              <span
                className={`text-[11px] truncate w-full tabular-nums ${
                  active ? 'font-semibold text-[var(--vc-text)]' : done ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'
                }`}
              >
                {n}. {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Step 1 */}
      {step === 1 && (
        <div className="space-y-4">
          <Input
            id="circle-create-name"
            label={isPl ? 'Nazwa społeczności' : 'Community name'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isPl ? 'np. Nocna Fotografia PL' : 'e.g. Night Photography'}
            maxLength={80}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="circle-create-username"
              label={isPl ? 'Adres / identyfikator (opcjonalnie)' : 'Handle (optional)'}
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase())}
              placeholder="nocna-fotografia"
              maxLength={40}
            />
            <Select
              id="circle-create-category"
              label={isPl ? 'Kategoria' : 'Category'}
              value={category}
              onChange={(e) => setCategory(e.target.value as CircleCategory)}
              options={CIRCLE_CATEGORIES.map((c) => ({
                value: c.id,
                label: isPl ? c.labelPl : c.labelEn,
              }))}
            />
          </div>
          <Textarea
            id="circle-create-description"
            label={isPl ? 'Opis społeczności' : 'Description'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isPl ? 'Opisz cel społeczności i dla kogo jest przeznaczona…' : 'Describe the purpose of your community…'}
            maxLength={600}
            rows={3}
          />
          <Input
            id="circle-create-hashtags"
            label={isPl ? 'Hashtagi (oddzielone spacją lub przecinkiem)' : 'Hashtags'}
            value={hashtagsRaw}
            onChange={(e) => setHashtagsRaw(e.target.value)}
            placeholder="#foto #noc #sprzet"
          />
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && (
        <div className="space-y-4">
          <div className={`relative h-36 rounded-2xl overflow-hidden bg-gradient-to-br ${accent.gradient} border border-[var(--vc-border)]`}>
            <img
              src={bannerUrl || VC_DEFAULT_COMMUNITY_COVER}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14]/85 via-[#0B0D14]/25 to-transparent" />
            <div className="absolute bottom-3 left-3 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#0B0D14]/60 border border-white/25 flex items-center justify-center text-white font-semibold text-lg shrink-0 backdrop-blur-sm">
                {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : (name.trim()[0] || 'V').toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{name.trim() || (isPl ? 'Nazwa społeczności' : 'Community name')}</p>
                <p className="text-xs text-white/80">{getCircleCategoryLabel(category, isPl)}</p>
              </div>
            </div>
            <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B0D14]/60 hover:bg-[#0B0D14]/80 border border-white/15 text-white text-xs font-medium backdrop-blur-sm transition">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{isPl ? 'Baner' : 'Banner'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImagePick(e, 'banner')} />
              </label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B0D14]/60 hover:bg-[#0B0D14]/80 border border-white/15 text-white text-xs font-medium backdrop-blur-sm transition">
                <span>{isPl ? 'Avatar' : 'Avatar'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImagePick(e, 'avatar')} />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-[var(--vc-text)]">{isPl ? 'Kolor akcentu' : 'Accent color'}</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CIRCLE_ACCENT_STYLES) as CircleAccentColor[]).map((key) => {
                const item = CIRCLE_ACCENT_STYLES[key];
                const active = accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentColor(key)}
                    aria-label={isPl ? item.labelPl : item.labelEn}
                    className={`w-10 h-10 rounded-xl transition cursor-pointer flex items-center justify-center border ${
                      active ? 'border-white ring-2 ring-[var(--vc-violet)] scale-[1.04]' : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: item.swatch }}
                  >
                    {active && <Check className="w-4 h-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-[var(--vc-text)]">{isPl ? 'Styl wizualny' : 'Theme style'}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeStyle(t.id)}
                  className={`h-10 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    themeStyle === t.id
                      ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                      : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {isPl ? t.pl : t.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'public', icon: Globe, title: isPl ? 'Publiczna' : 'Public', sub: isPl ? 'Widoczna dla wszystkich' : 'Visible to all' },
                { id: 'private', icon: Lock, title: isPl ? 'Prywatna' : 'Private', sub: isPl ? 'Wymaga akceptacji' : 'Approval required' },
                { id: 'hidden', icon: EyeOff, title: isPl ? 'Ukryta' : 'Hidden', sub: isPl ? 'Tylko zaproszenie / kod' : 'Invite code only' },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = privacy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPrivacy(opt.id)}
                  className={`min-h-[60px] text-left p-3 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vc-text)]'
                      : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  <div className={`flex items-center gap-2 text-xs font-semibold ${active ? 'text-[var(--vs-accent-ink)]' : ''}`}>
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.title}</span>
                  </div>
                  <p className="text-[11px] text-[var(--vc-text-secondary)] mt-0.5">{opt.sub}</p>
                </button>
              );
            })}
          </div>

          <MemberLimitInput
            id="circle-create-limit"
            label={isPl ? 'Limit członków (+10 / -5 strzałkami)' : 'Member limit (+10 / -5)'}
            value={memberLimit}
            onChange={setMemberLimit}
            isPl={isPl}
          />

          <Textarea
            id="circle-create-rules"
            label={isPl ? 'Regulamin społeczności (opcjonalnie)' : 'Community rules (optional)'}
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            placeholder={isPl ? '1. Szanuj innych.\n2. Nie spamuj.\n3. Trzymaj się tematu.' : '1. Be respectful.\n2. No spam.'}
            rows={3}
            maxLength={2000}
          />

          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vs-accent)]" />
              <span>{isPl ? 'Wymagaj zatwierdzenia nowych członków przez administrację' : 'Require admin approval for new members'}</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={showOnMemberProfiles} onChange={(e) => setShowOnMemberProfiles(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vs-accent)]" />
              <span>{isPl ? 'Wyświetlaj społeczność na profilach członków (publiczne)' : 'Show on member profiles (public only)'}</span>
            </label>
          </div>
        </div>
      )}

      {/* Step 4 */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-[var(--vc-text)]">{isPl ? 'Startowe kanały' : 'Starter channels'}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESET_CHANNELS.map((ch) => {
                const checked = selectedChannels.includes(ch.key);
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => toggleChannel(ch.key)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
                      checked
                        ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vc-text)]'
                        : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <Hash className={`w-4 h-4 mt-0.5 shrink-0 ${checked ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{isPl ? ch.pl : ch.en}</p>
                      <p className="text-[11px] text-[var(--vc-text-secondary)] truncate">{ch.descPl}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <Select
            id="circle-default-role"
            label={isPl ? 'Domyślna rola nowych członków' : 'Default role for new members'}
            value={defaultRole}
            onChange={(e) => setDefaultRole(e.target.value as 'member' | 'guest')}
            options={[
              { value: 'member', label: isPl ? 'Członek (pełny udział)' : 'Member' },
              { value: 'guest', label: isPl ? 'Gość (ograniczone uprawnienia)' : 'Guest' },
            ]}
          />

          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={welcomeMessageEnabled} onChange={(e) => setWelcomeMessageEnabled(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vs-accent)]" />
              <span>{isPl ? 'Wysyłaj automatyczną wiadomość powitalną' : 'Send automatic welcome message'}</span>
            </label>
            {welcomeMessageEnabled && (
              <Input
                id="circle-welcome-msg"
                label=""
                value={welcomeMessageText}
                onChange={(e) => setWelcomeMessageText(e.target.value)}
                placeholder={isPl ? 'Witaj w społeczności! Przedstaw się na kanale #powitania.' : 'Welcome to the community!'}
              />
            )}
            <label className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={notifyNewMember} onChange={(e) => setNotifyNewMember(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vs-accent)]" />
              <span>{isPl ? 'Powiadamiaj administrację o nowych członkach' : 'Notify staff on new members'}</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
              <input type="checkbox" checked={autoPinAnnouncements} onChange={(e) => setAutoPinAnnouncements(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vs-accent)]" />
              <span>{isPl ? 'Automatycznie przypinaj ogłoszenia' : 'Auto-pin announcements'}</span>
            </label>
          </div>
        </div>
      )}

      {/* Step 5: Preview */}
      {step === 5 && (
        <div className="space-y-4">
          <div className="vc-card overflow-hidden">
            <div className={`h-28 bg-gradient-to-br ${accent.gradient} relative`}>
              <img
                src={bannerUrl || VC_DEFAULT_COMMUNITY_COVER}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14]/80 via-[#0B0D14]/20 to-transparent" />
            </div>
            <div className="p-4 pt-3 space-y-2.5">
              <div className="flex items-end gap-3 -mt-9 relative">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[3px] border-[var(--vc-card)] bg-[var(--vc-surface-secondary)] font-bold text-lg text-[var(--vc-text)] overflow-hidden shadow-sm">
                  {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : (name.trim()[0] || 'V').toUpperCase()}
                </div>
                <div className="min-w-0 pb-0.5">
                  <h3 className="text-base font-semibold text-[var(--vc-text)] truncate">{name.trim()}</h3>
                  <p className="text-xs text-[var(--vc-text-secondary)] truncate">
                    {username ? `@${username} · ` : ''}
                    {getCircleCategoryLabel(category, isPl)} · {getCirclePrivacyLabel(privacy, isPl)}
                  </p>
                </div>
              </div>
              {description && <p className="text-[13px] leading-relaxed text-[var(--vs-ink-secondary)]">{description}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-[var(--vc-border)] text-xs tabular-nums text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Limit' : 'Limit'}: {memberLimit || 500}</span>
                <span>·</span>
                <span>{isPl ? 'Kanały' : 'Channels'}: {selectedChannels.length}</span>
                <span>·</span>
                <span>{isPl ? 'Styl' : 'Theme'}: {themeStyle}</span>
                <span>·</span>
                <span>{isPl ? 'Domyślna rola' : 'Default role'}: {defaultRole}</span>
              </div>
              {hashtagsRaw && (
                <p className="text-xs font-medium text-[var(--vs-accent-ink)]">{hashtagsRaw}</p>
              )}
            </div>
          </div>
          <p className="text-xs text-[var(--vc-text-secondary)]">
            {isPl
              ? 'Po utworzeniu społeczności możesz od razu wygenerować kod zaproszenia oraz kod QR w panelu zarządzania.'
              : 'After creation, you can generate invite codes and QR codes from community settings.'}
          </p>
        </div>
      )}
    </Modal>
  );
}
