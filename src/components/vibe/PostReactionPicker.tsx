import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export type PostReactionId = 'like' | 'love' | 'haha' | 'wow' | 'sad' | 'care';

export interface PostReactionDef {
  id: PostReactionId;
  emoji: string;
  labelPl: string;
  labelEn: string;
  colorClass: string;
}

export const POST_REACTIONS: PostReactionDef[] = [
  { id: 'like', emoji: '👍', labelPl: 'Lubię to', labelEn: 'Like', colorClass: 'text-sky-400' },
  { id: 'love', emoji: '❤️', labelPl: 'Super', labelEn: 'Love', colorClass: 'text-rose-500' },
  { id: 'haha', emoji: '😂', labelPl: 'Haha', labelEn: 'Haha', colorClass: 'text-amber-400' },
  { id: 'wow', emoji: '😮', labelPl: 'Wow', labelEn: 'Wow', colorClass: 'text-amber-300' },
  { id: 'sad', emoji: '😢', labelPl: 'Przykro mi', labelEn: 'Sad', colorClass: 'text-sky-300' },
  { id: 'care', emoji: '🤗', labelPl: 'Wspieram', labelEn: 'Care', colorClass: 'text-fuchsia-400' },
];

export function getReactionMeta(id: PostReactionId | null | undefined): PostReactionDef | null {
  if (!id) return null;
  return POST_REACTIONS.find((r) => r.id === id) ?? null;
}

function getStorageKey(uid?: string): string {
  return `vs_post_reactions_${uid || 'anon'}`;
}

export function getStoredPostReaction(uid: string | undefined, postId: string): PostReactionId | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    const val = map[postId];
    return POST_REACTIONS.some((r) => r.id === val) ? (val as PostReactionId) : null;
  } catch {
    return null;
  }
}

export function saveStoredPostReaction(
  uid: string | undefined,
  postId: string,
  reaction: PostReactionId | null
): void {
  try {
    if (typeof window === 'undefined') return;
    const key = getStorageKey(uid);
    const raw = window.localStorage.getItem(key);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (reaction) {
      map[postId] = reaction;
    } else {
      delete map[postId];
    }
    const keys = Object.keys(map);
    if (keys.length > 500) {
      for (const oldKey of keys.slice(0, keys.length - 500)) {
        delete map[oldKey];
      }
    }
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

interface PostReactionButtonProps {
  userId?: string;
  postId: string;
  likedByMe: boolean;
  likesCountLabel: string;
  variant?: 'card' | 'stream';
  onToggleLike: () => void;
}

export function PostReactionButton({
  userId,
  postId,
  likedByMe,
  likesCountLabel,
  variant = 'card',
  onToggleLike,
}: PostReactionButtonProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';

  const [selectedReaction, setSelectedReaction] = useState<PostReactionId | null>(() =>
    likedByMe ? getStoredPostReaction(userId, postId) ?? 'love' : null
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    if (!likedByMe) {
      setSelectedReaction(null);
    } else {
      setSelectedReaction((prev) => prev ?? getStoredPostReaction(userId, postId) ?? 'love');
    }
  }, [likedByMe, postId, userId]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [pickerOpen]);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const activeMeta = likedByMe ? getReactionMeta(selectedReaction) : null;

  const handleChooseReaction = (reactionId: PostReactionId) => {
    setPickerOpen(false);
    const isSameActive = likedByMe && selectedReaction === reactionId;
    if (isSameActive) {
      setSelectedReaction(null);
      saveStoredPostReaction(userId, postId, null);
      onToggleLike();
      return;
    }
    setSelectedReaction(reactionId);
    saveStoredPostReaction(userId, postId, reactionId);
    if (!likedByMe) {
      onToggleLike();
    }
  };

  const handleQuickClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (likedByMe) {
      setSelectedReaction(null);
      saveStoredPostReaction(userId, postId, null);
    } else {
      const next: PostReactionId = 'love';
      setSelectedReaction(next);
      saveStoredPostReaction(userId, postId, next);
    }
    onToggleLike();
  };

  const handlePointerDown = () => {
    longPressFiredRef.current = false;
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setPickerOpen(true);
    }, 360);
  };

  const clearPress = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = window.setTimeout(() => setPickerOpen(true), 420);
      }}
      onMouseLeave={() => {
        if (hoverTimerRef.current !== null) {
          window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        setPickerOpen(false);
      }}
    >
      {pickerOpen && (
        <div
          role="menu"
          aria-label={isPl ? 'Wybierz reakcję' : 'Choose reaction'}
          onClick={(e) => e.stopPropagation()}
          className="vs-dropdown-in absolute left-0 bottom-[calc(100%+6px)] z-40 px-2 py-1.5 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border-strong)] shadow-2xl flex items-center gap-1"
        >
          {POST_REACTIONS.map((reaction) => {
            const isSelected = likedByMe && selectedReaction === reaction.id;
            return (
              <button
                key={reaction.id}
                type="button"
                role="menuitem"
                title={isPl ? reaction.labelPl : reaction.labelEn}
                aria-label={isPl ? reaction.labelPl : reaction.labelEn}
                onClick={() => handleChooseReaction(reaction.id)}
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xl transition-transform duration-150 hover:scale-125 active:scale-95 cursor-pointer ${
                  isSelected ? 'bg-[var(--vs-accent-soft)] ring-1 ring-[var(--vs-accent)]' : 'hover:bg-[var(--vs-surface-subtle)]'
                }`}
              >
                <span aria-hidden="true">{reaction.emoji}</span>
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        aria-label={
          likedByMe
            ? `${t.vibeCard.unlikeAria}${activeMeta ? ` (${isPl ? activeMeta.labelPl : activeMeta.labelEn})` : ''}`
            : t.vibeCard.likeAria
        }
        aria-pressed={likedByMe}
        onClick={handleQuickClick}
        onPointerDown={handlePointerDown}
        onPointerUp={clearPress}
        onPointerCancel={clearPress}
        onContextMenu={(e) => {
          e.preventDefault();
          setPickerOpen(true);
        }}
        className={`${
          variant === 'stream'
            ? 'min-h-[44px] pr-1 text-[13px]'
            : 'min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs hover:bg-[var(--vs-surface-subtle)]'
        } inline-flex items-center gap-1.5 font-semibold tabular-nums transition-transform active:scale-90 cursor-pointer select-none ${
          activeMeta
            ? activeMeta.colorClass
            : likedByMe
            ? 'text-rose-500 dark:text-rose-400'
            : 'text-[var(--vs-ink)] hover:opacity-80'
        }`}
      >
        {activeMeta && activeMeta.id !== 'love' ? (
          <span className="text-[18px] leading-none vs-heart-pop" aria-hidden="true">
            {activeMeta.emoji}
          </span>
        ) : (
          <Heart
            className={`${variant === 'stream' ? 'w-[22px] h-[22px]' : 'w-[21px] h-[21px]'} ${
              likedByMe ? 'vs-heart-pop' : ''
            }`}
            strokeWidth={likedByMe ? 2.2 : 1.9}
            fill={likedByMe ? 'currentColor' : 'none'}
          />
        )}
        <span>{likesCountLabel}</span>
      </button>
    </div>
  );
}
