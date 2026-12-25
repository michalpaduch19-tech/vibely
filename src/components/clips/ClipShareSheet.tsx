import React, { useState } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  Share2,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { VibeItem } from '../../types/vibe';
import { isVideoMediaUrl } from '../../utils/media';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface ClipShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  clip: VibeItem | null;
  onCopyOrShareLink: (clip: VibeItem) => Promise<void>;
  onSendDirectMessage: (clip: VibeItem) => void;
  onShareToMoment: (clip: VibeItem) => void;
}

export function ClipShareSheet({
  isOpen,
  onClose,
  clip,
  onCopyOrShareLink,
  onSendDirectMessage,
  onShareToMoment,
}: ClipShareSheetProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!clip) return null;

  const clipUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/clips?id=${encodeURIComponent(clip.id)}`
      : `/clips?id=${encodeURIComponent(clip.id)}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const thumbSrc =
    clip.posterUrl || (!isVideoMediaUrl(clip.mediaPreviewUrl) ? clip.mediaPreviewUrl : undefined);

  const handleCopyLink = async () => {
    setBusy(true);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clipUrl);
      }
      setCopied(true);
      await onCopyOrShareLink(clip);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      await onCopyOrShareLink(clip);
    } finally {
      setBusy(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopyLink();
      return;
    }
    setBusy(true);
    try {
      await navigator.share({
        title: clip.title || `@${clip.authorHandle}`,
        text: (clip.content || clip.title || '').slice(0, 180),
        url: clipUrl,
      });
      await onCopyOrShareLink(clip);
      onClose();
    } catch {
      // User dismissed native share sheet
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Udostępnij rolkę' : 'Share reel'}
      description={
        isPl
          ? 'Wyślij link znajomym, w wiadomości prywatnej lub jako Moment.'
          : 'Send this reel link to friends, via direct message, or as a Moment.'
      }
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t.common.close}
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Mini Reel Preview */}
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
          <div className="w-11 h-16 rounded-lg overflow-hidden bg-[#0E1526] shrink-0 border border-[var(--vs-border)]">
            {thumbSrc ? (
              <img
                src={thumbSrc}
                alt={clip.title || clip.authorName}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--vs-ink-muted)]">
                <Share2 className="w-4 h-4" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
              {clip.title || `@${clip.authorHandle}`}
            </p>
            <p className="text-xs text-[var(--vs-ink-secondary)] line-clamp-2">
              {clip.content || `@${clip.authorHandle}`}
            </p>
          </div>
        </div>

        {/* Share Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCopyLink()}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-3 text-left transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="w-9 h-9 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--vs-ink)]">
                {copied
                  ? isPl
                    ? 'Skopiowano link'
                    : 'Link copied'
                  : isPl
                  ? 'Kopiuj link'
                  : 'Copy link'}
              </span>
              <span className="block text-[11px] text-[var(--vs-ink-muted)] truncate">
                {isPl ? 'Do wklejenia gdziekolwiek' : 'Paste anywhere'}
              </span>
            </span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleNativeShare()}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-3 text-left transition-colors cursor-pointer disabled:opacity-60"
            >
              <span className="w-9 h-9 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
                <ExternalLink className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--vs-ink)]">
                  {isPl ? 'Udostępnij w aplikacji' : 'System share'}
                </span>
                <span className="block text-[11px] text-[var(--vs-ink-muted)] truncate">
                  {isPl ? 'SMS, WhatsApp i inne' : 'Apps & contacts'}
                </span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onSendDirectMessage(clip);
            }}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-3 text-left transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--vs-ink)]">
                {isPl ? 'Wyślij w wiadomości' : 'Send via DM'}
              </span>
              <span className="block text-[11px] text-[var(--vs-ink-muted)] truncate">
                {isPl ? 'Otwórz czat prywatny' : 'Open direct messages'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onShareToMoment(clip);
            }}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)] flex items-center gap-3 text-left transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-lg bg-fuchsia-500/15 text-fuchsia-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--vs-ink)]">
                {isPl ? 'Udostępnij w Momencie' : 'Share to Moment'}
              </span>
              <span className="block text-[11px] text-[var(--vs-ink-muted)] truncate">
                {isPl ? 'Nowa relacja ze wzmianką' : 'Create a linked Moment'}
              </span>
            </span>
          </button>
        </div>

        {/* Read-only share URL */}
        <div className="px-3 py-2 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] flex items-center gap-2">
          <span className="text-[11px] text-[var(--vs-ink-muted)] truncate flex-1 select-all">
            {clipUrl}
          </span>
        </div>
      </div>
    </Modal>
  );
}
