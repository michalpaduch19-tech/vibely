import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  MessageSquare,
  Repeat2,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { VibeItem } from '../../types/vibe';
import { isVideoMediaUrl } from '../../utils/media';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface PostShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  item: VibeItem | null;
  onCopyLink: (item: VibeItem) => Promise<void>;
  onShareLink: (item: VibeItem) => Promise<void>;
  onRepostWithComment: (item: VibeItem, commentary: string) => void;
  onSendDirectMessage: (item: VibeItem) => void;
  onShareToStory: (item: VibeItem) => void;
}

export function PostShareSheet({
  isOpen,
  onClose,
  item,
  onCopyLink,
  onShareLink,
  onRepostWithComment,
  onSendDirectMessage,
  onShareToStory,
}: PostShareSheetProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const [commentary, setCommentary] = useState('');
  const [copied, setCopied] = useState(false);

  if (!item) return null;

  const isPrivatePost = item.visibility !== 'space';
  const postUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/home?post=${encodeURIComponent(item.id)}`
      : `/home?post=${encodeURIComponent(item.id)}`;
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const thumbSrc =
    item.posterUrl || (!isVideoMediaUrl(item.mediaPreviewUrl) ? item.mediaPreviewUrl : undefined);

  const handleCopy = async () => {
    try {
      await onCopyLink(item);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Handled upstream with toast
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: item.title || `@${item.authorHandle}`,
        text: (item.content || item.title || '').slice(0, 180),
        url: postUrl,
      });
      await onShareLink(item);
      onClose();
    } catch {
      // Dismissed by user
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Udostępnij post' : 'Share post'}
      description={
        isPl
          ? 'Podziel się tym postem z innymi z zachowaniem ustawień prywatności autora.'
          : 'Share this post while respecting the author’s privacy settings.'
      }
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Post preview */}
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
          {thumbSrc && (
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#0E1526] shrink-0 border border-[var(--vs-border)]">
              <img
                src={thumbSrc}
                alt={item.title || item.authorName}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
              {item.authorName} · @{item.authorHandle}
            </p>
            <p className="text-xs text-[var(--vs-ink-secondary)] line-clamp-2">
              {item.title || item.content}
            </p>
          </div>
        </div>

        {/* Privacy Notice */}
        {isPrivatePost ? (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isPl
                ? 'Ten post ma ograniczoną widoczność (tylko obserwujący lub szkic). Publiczne udostępnienie na profilu jest zablokowane, aby chronić prywatność autora.'
                : 'This post has restricted visibility (followers-only or draft). Public reposting is disabled to protect the author’s privacy.'}
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={2}
              value={commentary}
              onChange={(e) => setCommentary(e.target.value)}
              maxLength={400}
              placeholder={
                isPl
                  ? 'Dodaj własny komentarz do udostępnienia (opcjonalnie)...'
                  : 'Add your thoughts before reposting (optional)...'
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)] resize-none"
            />
            <Button
              size="sm"
              className="w-full"
              leftIcon={<Repeat2 className="w-4 h-4" />}
              onClick={() => {
                onClose();
                onRepostWithComment(item, commentary.trim());
                setCommentary('');
              }}
            >
              {isPl ? 'Udostępnij na moim profilu' : 'Share to my profile'}
            </Button>
          </div>
        )}

        {/* Quick share grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[46px] px-3 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </span>
            <span className="text-xs font-semibold text-[var(--vs-ink)]">
              {copied
                ? isPl
                  ? 'Skopiowano link'
                  : 'Link copied'
                : isPl
                ? 'Kopiuj link'
                : 'Copy link'}
            </span>
          </button>

          {canNativeShare && !isPrivatePost && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="min-h-[46px] px-3 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
                <ExternalLink className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[var(--vs-ink)]">
                {isPl ? 'Udostępnij w systemie' : 'System share'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onSendDirectMessage(item);
            }}
            className="min-h-[46px] px-3 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-[var(--vs-ink)]">
              {isPl ? 'Wyślij w wiadomości' : 'Send via DM'}
            </span>
          </button>

          {!isPrivatePost && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onShareToStory(item);
              }}
              className="min-h-[46px] px-3 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-fuchsia-500/15 text-fuchsia-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[var(--vs-ink)]">
                {isPl ? 'Udostępnij w relacji' : 'Share to story'}
              </span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
