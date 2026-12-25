import { ChatThemeId } from '../types/vibe';

export interface ChatThemeMeta {
  id: ChatThemeId;
  swatchClass: string;
  outgoingBubbleClass: string;
  incomingBubbleClass: string;
  primaryButtonClass: string;
  accentTextClass: string;
  seenCheckClass: string;
  voicePlayMineClass: string;
  voicePlayPartnerClass: string;
  voiceIconPartnerClass: string;
  voiceBarPartnerClass: string;
  typingDotClass: string;
  headerTintClass: string;
}

export const CHAT_THEME_PRESETS: readonly ChatThemeMeta[] = [
  {
    id: 'default',
    swatchClass: 'bg-gradient-to-br from-[#5B37EB] to-[#6D4AFF]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#5B37EB] to-[#6D4AFF] text-white border border-[#5B37EB]/40 shadow-[0_3px_14px_rgba(91,55,235,0.22)]',
    incomingBubbleClass:
      'bg-[var(--vs-surface)]/95 backdrop-blur-sm text-[var(--vs-ink)] border border-[var(--vs-border)]/90 shadow-[0_1px_4px_rgba(15,23,42,0.06)] dark:shadow-[0_1px_6px_rgba(0,0,0,0.3)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#5B37EB] to-[#6D4AFF] shadow-[0_6px_16px_rgba(91,55,235,0.28)]',
    accentTextClass: 'text-[#5B37EB] dark:text-[#A78BFA]',
    seenCheckClass: 'text-[#93E6FF]',
    voicePlayMineClass: 'bg-white text-[#5B37EB] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#5B37EB] hover:bg-[#4F2FD8] text-white',
    voiceIconPartnerClass: 'text-[#5B37EB] dark:text-[#A78BFA]',
    voiceBarPartnerClass: 'bg-[#5B37EB] dark:bg-[#A78BFA]',
    typingDotClass: 'bg-[#5B37EB] dark:bg-[#A78BFA]',
    headerTintClass: 'bg-[var(--vs-surface)]/95',
  },
  {
    id: 'ocean',
    swatchClass: 'bg-gradient-to-br from-[#0284C7] to-[#2563EB]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#0284C7] to-[#2563EB] text-white border border-[#0284C7]/40 shadow-[0_3px_14px_rgba(37,99,235,0.22)]',
    incomingBubbleClass:
      'bg-sky-50/95 dark:bg-slate-900/95 backdrop-blur-sm text-[var(--vs-ink)] border border-sky-200/80 dark:border-sky-800/45 shadow-[0_1px_4px_rgba(2,132,199,0.08)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#0284C7] to-[#2563EB] shadow-[0_6px_16px_rgba(37,99,235,0.28)]',
    accentTextClass: 'text-sky-600 dark:text-sky-400',
    seenCheckClass: 'text-[#BAE6FD]',
    voicePlayMineClass: 'bg-white text-[#0284C7] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#0284C7] hover:bg-[#0369A1] text-white',
    voiceIconPartnerClass: 'text-sky-600 dark:text-sky-400',
    voiceBarPartnerClass: 'bg-sky-600 dark:bg-sky-400',
    typingDotClass: 'bg-sky-600 dark:bg-sky-400',
    headerTintClass: 'bg-sky-50/60 dark:bg-[#091526]/95',
  },
  {
    id: 'emerald',
    swatchClass: 'bg-gradient-to-br from-[#059669] to-[#0D9488]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#059669] to-[#0D9488] text-white border border-emerald-600/40 shadow-[0_3px_14px_rgba(5,150,105,0.22)]',
    incomingBubbleClass:
      'bg-emerald-50/95 dark:bg-slate-900/95 backdrop-blur-sm text-[var(--vs-ink)] border border-emerald-200/80 dark:border-emerald-800/45 shadow-[0_1px_4px_rgba(5,150,105,0.08)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#059669] to-[#0D9488] shadow-[0_6px_16px_rgba(5,150,105,0.28)]',
    accentTextClass: 'text-emerald-600 dark:text-emerald-400',
    seenCheckClass: 'text-[#A7F3D0]',
    voicePlayMineClass: 'bg-white text-[#059669] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#059669] hover:bg-[#047857] text-white',
    voiceIconPartnerClass: 'text-emerald-600 dark:text-emerald-400',
    voiceBarPartnerClass: 'bg-emerald-600 dark:bg-emerald-400',
    typingDotClass: 'bg-emerald-600 dark:bg-emerald-400',
    headerTintClass: 'bg-emerald-50/60 dark:bg-[#081A16]/95',
  },
  {
    id: 'sunset',
    swatchClass: 'bg-gradient-to-br from-[#E11D48] to-[#EA580C]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#E11D48] to-[#EA580C] text-white border border-rose-600/40 shadow-[0_3px_14px_rgba(225,29,72,0.22)]',
    incomingBubbleClass:
      'bg-rose-50/90 dark:bg-slate-900/95 backdrop-blur-sm text-[var(--vs-ink)] border border-rose-200/80 dark:border-rose-800/45 shadow-[0_1px_4px_rgba(225,29,72,0.08)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#E11D48] to-[#EA580C] shadow-[0_6px_16px_rgba(225,29,72,0.28)]',
    accentTextClass: 'text-rose-600 dark:text-rose-400',
    seenCheckClass: 'text-[#FDE68A]',
    voicePlayMineClass: 'bg-white text-[#E11D48] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#E11D48] hover:bg-[#BE123C] text-white',
    voiceIconPartnerClass: 'text-rose-600 dark:text-rose-400',
    voiceBarPartnerClass: 'bg-rose-600 dark:bg-rose-400',
    typingDotClass: 'bg-rose-600 dark:bg-rose-400',
    headerTintClass: 'bg-rose-50/60 dark:bg-[#1B0D14]/95',
  },
  {
    id: 'berry',
    swatchClass: 'bg-gradient-to-br from-[#9333EA] to-[#DB2777]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#9333EA] to-[#DB2777] text-white border border-fuchsia-600/40 shadow-[0_3px_14px_rgba(147,51,234,0.22)]',
    incomingBubbleClass:
      'bg-fuchsia-50/90 dark:bg-slate-900/95 backdrop-blur-sm text-[var(--vs-ink)] border border-fuchsia-200/80 dark:border-fuchsia-800/45 shadow-[0_1px_4px_rgba(147,51,234,0.08)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#9333EA] to-[#DB2777] shadow-[0_6px_16px_rgba(147,51,234,0.28)]',
    accentTextClass: 'text-fuchsia-600 dark:text-fuchsia-400',
    seenCheckClass: 'text-[#F5D0FE]',
    voicePlayMineClass: 'bg-white text-[#9333EA] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#9333EA] hover:bg-[#7E22CE] text-white',
    voiceIconPartnerClass: 'text-fuchsia-600 dark:text-fuchsia-400',
    voiceBarPartnerClass: 'bg-fuchsia-600 dark:bg-fuchsia-400',
    typingDotClass: 'bg-fuchsia-600 dark:bg-fuchsia-400',
    headerTintClass: 'bg-fuchsia-50/60 dark:bg-[#1A0E24]/95',
  },
  {
    id: 'graphite',
    swatchClass: 'bg-gradient-to-br from-[#334155] to-[#1E293B]',
    outgoingBubbleClass:
      'bg-gradient-to-br from-[#334155] to-[#1E293B] text-white border border-slate-600/50 shadow-[0_3px_14px_rgba(15,23,42,0.22)]',
    incomingBubbleClass:
      'bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-sm text-[var(--vs-ink)] border border-slate-300/80 dark:border-slate-700/70 shadow-[0_1px_4px_rgba(15,23,42,0.06)]',
    primaryButtonClass:
      'bg-gradient-to-br from-[#334155] to-[#1E293B] shadow-[0_6px_16px_rgba(15,23,42,0.26)]',
    accentTextClass: 'text-slate-700 dark:text-slate-300',
    seenCheckClass: 'text-[#93C5FD]',
    voicePlayMineClass: 'bg-white text-[#1E293B] hover:bg-white/90',
    voicePlayPartnerClass: 'bg-[#334155] hover:bg-[#1E293B] text-white',
    voiceIconPartnerClass: 'text-slate-700 dark:text-slate-300',
    voiceBarPartnerClass: 'bg-slate-700 dark:bg-slate-300',
    typingDotClass: 'bg-slate-600 dark:bg-slate-300',
    headerTintClass: 'bg-slate-50/80 dark:bg-[#0F172A]/95',
  },
] as const;

const THEME_META_MAP: Record<ChatThemeId, ChatThemeMeta> = CHAT_THEME_PRESETS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChatThemeId, ChatThemeMeta>
);

export function getChatThemeMeta(theme?: ChatThemeId | null): ChatThemeMeta {
  if (theme && theme in THEME_META_MAP) {
    return THEME_META_MAP[theme];
  }
  return THEME_META_MAP.default;
}

export function getConversationDisplayName(
  conv: {
    customNames?: Record<string, string>;
    partnerProfile?: { displayName?: string } | null;
  },
  currentUid: string,
  fallbackName: string
): string {
  const custom = conv.customNames?.[currentUid]?.trim();
  if (custom) return custom;
  return conv.partnerProfile?.displayName || fallbackName;
}
