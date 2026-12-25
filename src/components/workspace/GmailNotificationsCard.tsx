import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchRecentGmailMessages,
  GmailMessageSummary,
  sendPremiumEmailViaGmail,
  WorkspaceAuthExpiredError,
} from '../../services/googleWorkspace/workspaceApi';
import {
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  subscribeWorkspaceToken,
} from '../../services/googleWorkspace/workspaceAuth';
import { Button } from '../ui/Button';
import { EmailConfirmModal, EmailConfirmRequest } from './EmailConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GmailNotificationsCardProps {
  recipientEmail?: string | null;
  recipientName?: string | null;
  planId?: 'monthly' | 'quarterly' | 'yearly';
  trialEndsAt?: string;
  expiresAt?: string;
  variant?: 'dark-gold' | 'standard';
}

export function GmailNotificationsCard({
  recipientEmail,
  recipientName,
  planId = 'monthly',
  trialEndsAt,
  expiresAt,
  variant = 'standard',
}: GmailNotificationsCardProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();

  const [connected, setConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const [confirmReq, setConfirmReq] = useState<EmailConfirmRequest | null>(null);
  const [pendingEventType, setPendingEventType] = useState<
    'purchase_confirmed' | 'trial_started' | 'test_notification'
  >('purchase_confirmed');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    return subscribeWorkspaceToken((state) => {
      setConnected(state.connected);
      setConnectedEmail(state.email);
      if (!state.connected) setMessages([]);
    });
  }, []);

  const loadRecent = useCallback(async () => {
    setLoadingMsgs(true);
    setError(null);
    setNeedsReauth(false);
    try {
      const list = await fetchRecentGmailMessages('Vibely', 5);
      setMessages(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) {
        setNeedsReauth(true);
      }
      setError(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się pobrać wiadomości z Gmail.'
          : 'Could not load Gmail messages.'
      );
    } finally {
      setLoadingMsgs(false);
    }
  }, [isPl]);

  useEffect(() => {
    if (connected) {
      void loadRecent();
    }
  }, [connected, loadRecent]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    setNeedsReauth(false);
    try {
      await connectGoogleWorkspace();
      showToast({
        variant: 'success',
        title: isPl ? 'Połączono konto Gmail i Kontakty Google.' : 'Connected Gmail and Contacts.',
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Połączenie z Google zostało przerwane.'
          : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const targetEmail = recipientEmail || connectedEmail || '';

  const openConfirmSend = (
    eventType: 'purchase_confirmed' | 'trial_started' | 'test_notification'
  ) => {
    if (!targetEmail) {
      showToast({
        variant: 'error',
        title: isPl ? 'Brak adresu e-mail odbiorcy.' : 'No recipient email available.',
      });
      return;
    }
    setPendingEventType(eventType);
    const subjectMap = {
      purchase_confirmed: isPl
        ? 'Vibely Premium — Potwierdzenie zakupu'
        : 'Vibely Premium — Purchase Confirmation',
      trial_started: isPl
        ? 'Vibely Premium — Aktywowano 7-dniowy okres próbny'
        : 'Vibely Premium — 7-Day Free Trial Started',
      test_notification: isPl
        ? 'Vibely Premium — Test powiadomienia Gmail'
        : 'Vibely Premium — Test Gmail Notification',
    };
    const previewMap = {
      purchase_confirmed: isPl
        ? `Wiadomość HTML z potwierdzeniem zakupu planu (${planId}) zostanie wysłana przez Twoje połączone konto Gmail na adres ${targetEmail}.`
        : `Purchase confirmation email (${planId}) will be sent through your connected Gmail account to ${targetEmail}.`,
      trial_started: isPl
        ? `Potwierdzenie rozpoczęcia 7-dniowego okresu próbnego Vibely Premium dla konta ${targetEmail}.`
        : `7-day free trial confirmation email for ${targetEmail}.`,
      test_notification: isPl
        ? `Testowa wiadomość potwierdzająca, że wysyłka przez Gmail API działa poprawnie.`
        : `Test email confirming that Gmail API delivery works.`,
    };

    setConfirmReq({
      to: targetEmail,
      subject: subjectMap[eventType],
      previewText: previewMap[eventType],
      actionLabel: isPl ? 'Wyślij przez Gmail' : 'Send via Gmail',
    });
  };

  const handleConfirmSend = async () => {
    if (!confirmReq) return;
    setSending(true);
    try {
      await sendPremiumEmailViaGmail({
        toEmail: confirmReq.to,
        recipientName: recipientName || undefined,
        eventType: pendingEventType,
        planId,
        trialEndsAt,
        expiresAt,
        language,
      });
      showToast({
        variant: 'success',
        title: isPl
          ? 'Wysłano wiadomość przez Gmail!'
          : 'Email sent via Gmail!',
      });
      setConfirmReq(null);
      void loadRecent();
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) {
        setNeedsReauth(true);
      }
      showToast({
        variant: 'error',
        title:
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się wysłać wiadomości przez Gmail.'
            : 'Failed to send email via Gmail.',
      });
    } finally {
      setSending(false);
    }
  };

  const containerClass =
    variant === 'dark-gold'
      ? 'rounded-2xl border border-[#D4AF37]/30 bg-[#111015] p-4 space-y-3 text-white'
      : 'rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-3 text-[var(--vs-ink)]';

  const mutedClass = variant === 'dark-gold' ? 'text-white/65' : 'text-[var(--vs-ink-muted)]';

  return (
    <div className={containerClass}>
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-[#EA4335]" />
            <span>{isPl ? 'Wysyłka przez Google Gmail' : 'Send via Google Gmail'}</span>
          </p>
          <p className={`text-[11px] leading-relaxed ${mutedClass}`}>
            {connected
              ? isPl
                ? `Połączono z Gmail (${connectedEmail || 'Google'}). Automatyczne webhooki Stripe w tle nadal wymagają RESEND_API_KEY lub SMTP na serwerze.`
                : `Connected to Gmail (${connectedEmail || 'Google'}). Automated offline Stripe webhook emails still require server RESEND_API_KEY or SMTP.`
              : isPl
              ? 'Połącz Gmail, aby wysyłać potwierdzenia zakupu i powiadomienia testowe bezpośrednio ze swojego konta Google (zawsze za Twoim potwierdzeniem).'
              : 'Connect Gmail to send purchase confirmations and test notices directly from your Google account (always with your confirmation).'}
          </p>
        </div>

        {connected ? (
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isPl ? 'Połączono' : 'Connected'}
            </span>
            <button
              type="button"
              onClick={() => clearWorkspaceAccessToken()}
              className={`text-[11px] hover:underline cursor-pointer ${mutedClass}`}
            >
              {isPl ? 'Rozłącz' : 'Disconnect'}
            </button>
          </div>
        ) : (
          <GoogleSignInButton
            label={isPl ? 'Połącz Gmail' : 'Connect Gmail'}
            isLoading={connecting}
            onClick={() => void handleConnect()}
          />
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-300">
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {needsReauth && (
            <GoogleSignInButton
              label={isPl ? 'Połącz ponownie' : 'Reconnect'}
              isLoading={connecting}
              onClick={() => void handleConnect()}
            />
          )}
        </div>
      )}

      {connected && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              leftIcon={<Send className="w-3.5 h-3.5" />}
              onClick={() => openConfirmSend('purchase_confirmed')}
            >
              {isPl ? 'Wyślij potwierdzenie zakupu' : 'Send purchase confirmation'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Mail className="w-3.5 h-3.5" />}
              onClick={() => openConfirmSend('test_notification')}
            >
              {isPl ? 'Test przez Gmail' : 'Test via Gmail'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={loadingMsgs}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loadingMsgs ? 'animate-spin' : ''}`} />}
              onClick={() => void loadRecent()}
            >
              {isPl ? 'Odśwież skrzynkę' : 'Refresh'}
            </Button>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${mutedClass}`}>
              {isPl ? 'Ostatnie wiadomości Vibely w Gmail' : 'Recent Vibely Gmail messages'}
            </p>
            {messages.length === 0 ? (
              <p className={`text-[11px] ${mutedClass}`}>
                {loadingMsgs
                  ? isPl
                    ? 'Ładowanie wiadomości z Gmail...'
                    : 'Loading Gmail messages...'
                  : isPl
                  ? 'Brak jeszcze wiadomości Vibely w tym koncie Gmail.'
                  : 'No Vibely messages found in this Gmail account yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3 py-2 border text-xs ${
                      variant === 'dark-gold'
                        ? 'bg-black/35 border-white/10'
                        : 'bg-[var(--vs-surface)] border-[var(--vs-border)]'
                    }`}
                  >
                    <p className="font-semibold truncate">{msg.subject}</p>
                    <p className={`text-[11px] truncate ${mutedClass}`}>
                      {msg.to || msg.from} · {msg.snippet}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <EmailConfirmModal
        request={confirmReq}
        sending={sending}
        isPl={isPl}
        onCancel={() => setConfirmReq(null)}
        onConfirm={() => void handleConfirmSend()}
      />
    </div>
  );
}
