import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Camera,
  Crown,
  Download,
  Film,
  FolderOpen,
  Home,
  LayoutGrid,
  Music2,
  Plus,
  Settings,
  Upload,
  User,
  X,
} from 'lucide-react';

export type StudioNavTabId = 'studio' | 'templates' | 'music' | 'projects' | 'profile';

interface StudioTierBadgeProps {
  tier: 'free' | 'pro';
  compact?: boolean;
  className?: string;
}

export function StudioTierBadge({ tier, compact = false, className = '' }: StudioTierBadgeProps) {
  if (tier === 'pro') {
    if (compact) {
      return (
        <span
          title="Premium"
          aria-label="Premium"
          className={`inline-flex items-center justify-center text-[#F5C451] shrink-0 ${className}`}
        >
          <Crown className="w-3.5 h-3.5 shrink-0" />
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-semibold text-[#F5C451] leading-none whitespace-nowrap shrink-0 ${className}`}
      >
        <Crown className="w-3 h-3 shrink-0" />
        <span>Premium</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center text-[9px] font-medium text-[#9AA2B2] leading-none whitespace-nowrap shrink-0 ${className}`}
    >
      FREE
    </span>
  );
}

interface StudioNavMenuProps {
  open: boolean;
  onClose: () => void;
  language: 'pl' | 'en';
  activeNavTab: StudioNavTabId;
  viewMode: 'hub' | 'editor';
  isPremium: boolean;
  onSelectNavTab: (tab: StudioNavTabId) => void;
  onCreateProject: () => void;
  onRecordVideo: () => void;
  onImportMedia: () => void;
  onOpenExport?: () => void;
  onOpenPremium: () => void;
  onComparePlans?: () => void;
  onOpenSettings: () => void;
  onBackToApp: () => void;
}

export function StudioNavMenu({
  open,
  onClose,
  language,
  activeNavTab,
  viewMode,
  isPremium,
  onSelectNavTab,
  onCreateProject,
  onRecordVideo,
  onImportMedia,
  onOpenExport,
  onOpenPremium,
  onComparePlans,
  onOpenSettings,
  onBackToApp,
}: StudioNavMenuProps) {
  const isPl = language === 'pl';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const navItems: Array<{ id: StudioNavTabId; label: string; icon: React.ReactNode }> = [
    { id: 'studio', label: 'Studio', icon: <Home className="w-4 h-4" /> },
    { id: 'templates', label: isPl ? 'Szablony' : 'Templates', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'music', label: isPl ? 'Muzyka' : 'Music', icon: <Music2 className="w-4 h-4" /> },
    { id: 'projects', label: isPl ? 'Projekty' : 'Projects', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'profile', label: isPl ? 'Profil' : 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={isPl ? 'Menu nawigacji Studio' : 'Studio navigation menu'}>
      {/* Scrim */}
      <button
        type="button"
        aria-label={isPl ? 'Zamknij menu' : 'Close menu'}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Slide-over drawer */}
      <aside className="relative w-full max-w-[300px] h-full bg-[#111318] border-l border-[#262A36] flex flex-col justify-between p-4 shadow-2xl studio-panel-enter">
        <div className="space-y-5 overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#262A36]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#8B5CF6] flex items-center justify-center shrink-0">
                <Film className="w-4 h-4 text-white" />
              </div>
              <span className="font-display text-sm font-bold text-[#F4F5F8] truncate">
                Vibely Studio
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isPl ? 'Zamknij' : 'Close'}
              className="w-9 h-9 rounded-[10px] bg-[#1B1E26] border border-[#262A36] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary 5 Studio Tabs */}
          <div className="space-y-1">
            <p className="px-2 pb-1 text-[11px] font-medium text-[#6B7280]">
              {isPl ? 'Nawigacja Studio' : 'Studio navigation'}
            </p>
            {navItems.map((item) => {
              const active = viewMode === 'hub' && activeNavTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectNavTab(item.id);
                    onClose();
                  }}
                  className={`w-full min-h-[44px] px-3 rounded-[12px] flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#8B5CF6]/15 text-[#F4F5F8] border border-[#8B5CF6]/45'
                      : 'text-[#9AA2B2] hover:text-[#F4F5F8] hover:bg-[#1B1E26] border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-[#A78BFA]' : ''}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div className="space-y-1 pt-3 border-t border-[#262A36]">
            <p className="px-2 pb-1 text-[11px] font-medium text-[#6B7280]">
              {isPl ? 'Szybkie akcje' : 'Quick actions'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateProject();
              }}
              className="w-full min-h-[44px] px-3 rounded-[12px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{isPl ? 'Utwórz projekt' : 'Create project'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRecordVideo();
              }}
              className="w-full min-h-[42px] px-3 rounded-[12px] text-[#E4E7EE] hover:bg-[#1B1E26] text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Camera className="w-4 h-4 text-[#9AA2B2]" />
              <span>{isPl ? 'Nagraj film' : 'Record video'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportMedia();
              }}
              className="w-full min-h-[42px] px-3 rounded-[12px] text-[#E4E7EE] hover:bg-[#1B1E26] text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-[#9AA2B2]" />
              <span>{isPl ? 'Importuj materiał' : 'Import media'}</span>
            </button>
            {viewMode === 'editor' && onOpenExport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenExport();
                }}
                className="w-full min-h-[42px] px-3 rounded-[12px] text-[#E4E7EE] hover:bg-[#1B1E26] text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#9AA2B2]" />
                <span>{isPl ? 'Eksportuj wideo' : 'Export video'}</span>
              </button>
            )}
          </div>

          {/* Plan status card */}
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onComparePlans) {
                onComparePlans();
              } else {
                onOpenPremium();
              }
            }}
            className="w-full p-3.5 rounded-[14px] bg-[#18171E] border border-[#F5C451]/30 hover:border-[#F5C451]/55 text-left space-y-1 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#F5C451] text-xs font-semibold">
                <Crown className="w-4 h-4" />
                <span>{isPremium ? 'Studio PREMIUM' : 'FREE vs PREMIUM'}</span>
              </span>
              <StudioTierBadge tier={isPremium ? 'pro' : 'free'} compact />
            </div>
            <p className="text-[11px] text-[#9AA2B2] leading-snug">
              {isPremium
                ? isPl
                  ? 'Wszystkie narzędzia AI, kolor Pro, 50 języków i eksport 4K są aktywne.'
                  : 'All AI tools, Pro color, 50 languages, and 4K export are active.'
                : isPl
                ? 'Podstawowy montaż i 1080p zostają darmowe. Sprawdź podgląd funkcji PREMIUM.'
                : 'Core editing and 1080p stay free. Preview PREMIUM features anytime.'}
            </p>
          </button>
        </div>

        {/* Footer links */}
        <div className="pt-3 border-t border-[#262A36] space-y-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="w-full min-h-[42px] px-3 rounded-[12px] text-[#9AA2B2] hover:text-white hover:bg-[#1B1E26] text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>{isPl ? 'Ustawienia' : 'Settings'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onBackToApp();
            }}
            className="w-full min-h-[42px] px-3 rounded-[12px] text-[#9AA2B2] hover:text-white hover:bg-[#1B1E26] text-sm font-medium flex items-center gap-3 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isPl ? 'Wróć do Vibely' : 'Back to Vibely'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
