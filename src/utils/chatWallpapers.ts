import { ChatWallpaperId } from '../types/vibe';

export interface ChatWallpaperPresetMeta {
  id: Exclude<ChatWallpaperId, 'custom'>;
  cssClass: string;
}

export const CHAT_WALLPAPER_PRESETS: readonly ChatWallpaperPresetMeta[] = [
  { id: 'default', cssClass: 'vs-chat-wallpaper' },
  { id: 'aurora', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-aurora' },
  { id: 'midnight', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-midnight' },
  { id: 'mint', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-mint' },
  { id: 'sunset', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-sunset' },
  { id: 'geometric', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-geometric' },
  { id: 'minimal', cssClass: 'vs-chat-wallpaper vs-chat-wallpaper-minimal' },
] as const;

export function getChatWallpaperClass(wallpaper?: ChatWallpaperId | null): string {
  switch (wallpaper) {
    case 'aurora':
      return 'vs-chat-wallpaper vs-chat-wallpaper-aurora';
    case 'midnight':
      return 'vs-chat-wallpaper vs-chat-wallpaper-midnight';
    case 'mint':
      return 'vs-chat-wallpaper vs-chat-wallpaper-mint';
    case 'sunset':
      return 'vs-chat-wallpaper vs-chat-wallpaper-sunset';
    case 'geometric':
      return 'vs-chat-wallpaper vs-chat-wallpaper-geometric';
    case 'minimal':
      return 'vs-chat-wallpaper vs-chat-wallpaper-minimal';
    case 'custom':
      return 'vs-chat-wallpaper vs-chat-wallpaper-minimal';
    case 'default':
    default:
      return 'vs-chat-wallpaper';
  }
}
