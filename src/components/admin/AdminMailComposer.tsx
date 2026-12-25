import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Eye,
  Mail,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, Skeleton } from '../ui/FeedbackStates';
import { Input, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import {
  AdminApiError,
  deleteAdminMailRecord,
  fetchAdminMailOverview,
  processAdminMailQueue,
  sendAdminCustomEmail,
  type AdminMailOverview,
  type AdminMailRecord,
} from '../../services/admin/adminApi';

interface AdminMailComposerProps {
  language: string;
  projectId: string;
  databaseId: string;
  formatDateTime: (iso?: string) => string;
}

const FIRESTORE_CONSOLE_SAMPLE_JSON = `{
  "to": ["odbiorca@example.com"],
  "message": {
    "subject": "Wiadomość z Firebase Console",
    "text": "Dowolna treść wiadomości wysłanej z kolekcji mail."
  }
}`;

export function AdminMailComposer({
  language,
  projectId,
  databaseId,
  formatDateTime,
}: AdminMailComposerProps) {
  const { showToast } = useToast();
  const isPl = language === 'pl';

  const [overview, setOverview] = useState<AdminMailOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [toInput, setToInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const [bccInput, setBccInput] = useState('');
  const [replyToInput, setReplyToInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [bodyMode, setBodyMode] = useState<'branded' | 'html'>('branded');
  const [textInput, setTextInput] = useState('');
  const [htmlInput, setHtmlInput] = useState('');
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [showConsoleGuide, setShowConsoleGuide] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'collection' | 'json' | null>(null);

  const [sending, setSending] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedMail, setSelectedMail] = useState<AdminMailRecord | null>(null);

  const loadMail = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminMailOverview();
      setOverview(data);
    } catch (err) {
      setLoadError(
        err instanceof AdminApiError
          ? err.message
          : isPl
          ? 'Nie udało się wczytać kolekcji mail z Firestore.'
          : 'Failed to load mail collection from Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, [isPl]);

  useEffect(() => {
    void loadMail();
  }, [loadMail]);

  const handleCopy = useCallback(
    async (value: string, key: 'collection' | 'json') => {
      try {
        await navigator.clipboard.writeText(value);
        setCopiedKey(key);
        showToast({
          title: isPl ? 'Skopiowano do schowka.' : 'Copied to clipboard.',
          variant: 'success',
        });
        window.setTimeout(() => setCopiedKey(null), 1800);
      } catch {
        showToast({
          title: isPl ? 'Nie udało się skopiować tekstu.' : 'Could not copy text.',
          variant: 'error',
        });
      }
    },
    [isPl, showToast]
  );

  const handleSubmit = async (queueOnly: boolean) => {
    const cleanTo = toInput.trim();
    const cleanSubject = subjectInput.trim();
    const cleanText = textInput.trim();
    const cleanHtml = htmlInput.trim();

    if (!cleanTo) {
      showToast({
        title: isPl ? 'Podaj adres e-mail odbiorcy.' : 'Enter a recipient email address.',
        variant: 'error',
      });
      return;
    }
    if (!cleanSubject) {
      showToast({
        title: isPl ? 'Wpisz temat wiadomości.' : 'Enter an email subject.',
        variant: 'error',
      });
      return;
    }
    if (bodyMode === 'branded' && !cleanText) {
      showToast({
        title: isPl ? 'Wpisz treść wiadomości.' : 'Enter email message content.',
        variant: 'error',
      });
      return;
    }
    if (bodyMode === 'html' && !cleanHtml && !cleanText) {
      showToast({
        title: isPl ? 'Wpisz treść HTML lub tekstową.' : 'Enter HTML or text content.',
        variant: 'error',
      });
      return;
    }

    if (queueOnly) setQueuing(true);
    else setSending(true);

    try {
      const result = await sendAdminCustomEmail({
        to: cleanTo,
        cc: ccInput.trim() || undefined,
        bcc: bccInput.trim() || undefined,
        replyTo: replyToInput.trim() || undefined,
        subject: cleanSubject,
        text: cleanText,
        html: bodyMode === 'html' ? cleanHtml : undefined,
        useBrandedTemplate: bodyMode === 'branded',
        queueOnly,
      });

      if (result.status === 'sent') {
        showToast({
          title: isPl
            ? `Wiadomość wysłana (${result.provider.toUpperCase()}) do ${result.to.length} odbiorcy/ów.`
            : `Email sent (${result.provider.toUpperCase()}) to ${result.to.length} recipient(s).`,
          variant: 'success',
        });
        setToInput('');
        setCcInput('');
        setBccInput('');
        setSubjectInput('');
        setTextInput('');
        setHtmlInput('');
      } else if (result.status === 'queued') {
        showToast({
          title: isPl
            ? 'Zapisano wiadomość w kolekcji Firestore (mail) jako oczekującą.'
            : 'Saved email to Firestore (mail) queue.',
          variant: 'success',
        });
        setSubjectInput('');
        setTextInput('');
        setHtmlInput('');
      } else if (result.status === 'skipped_unconfigured') {
        showToast({
          title: isPl
            ? 'Zapisano w Firestore (mail), ale serwer nie ma jeszcze klucza Resend/SMTP.'
            : 'Saved in Firestore (mail), but Resend/SMTP is not configured on server yet.',
          variant: 'info',
        });
      } else {
        showToast({
          title:
            result.errorMessage ||
            (isPl ? 'Nie udało się wysłać e-maila.' : 'Failed to send email.'),
          variant: 'error',
        });
      }
      await loadMail();
    } catch (err) {
      showToast({
        title:
          err instanceof AdminApiError
            ? err.message
            : isPl
            ? 'Błąd podczas wysyłania e-maila.'
            : 'Error while sending email.',
        variant: 'error',
      });
    } finally {
      setSending(false);
      setQueuing(false);
    }
  };

  const handleProcessQueue = async () => {
    setProcessingQueue(true);
    try {
      const res = await processAdminMailQueue();
      showToast({
        title: isPl
          ? `Przetworzono kolejkę (${res.scanned}): wysłane ${res.sent}, błędy ${res.failed}, pominięte ${res.skipped}.`
          : `Processed queue (${res.scanned}): sent ${res.sent}, failed ${res.failed}, skipped ${res.skipped}.`,
        variant: res.sent > 0 ? 'success' : 'info',
      });
      await loadMail();
    } catch (err) {
      showToast({
        title:
          err instanceof AdminApiError
            ? err.message
            : isPl
            ? 'Nie udało się przetworzyć kolejki mail.'
            : 'Failed to process mail queue.',
        variant: 'error',
      });
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleDelete = async (mailId: string) => {
    setDeletingId(mailId);
    try {
      await deleteAdminMailRecord(mailId);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter((item) => item.id !== mailId),
              counts: {
                ...prev.counts,
                total: Math.max(0, prev.counts.total - 1),
              },
            }
          : prev
      );
      if (selectedMail?.id === mailId) setSelectedMail(null);
      showToast({
        title: isPl ? 'Usunięto wpis z kolekcji mail.' : 'Deleted mail record.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title:
          err instanceof AdminApiError
            ? err.message
            : isPl
            ? 'Nie udało się usunąć wpisu.'
            : 'Failed to delete mail record.',
        variant: 'error',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const statusBadge = (status: AdminMailRecord['status']) => {
    if (status === 'sent') {
      return {
        label: isPl ? 'Wysłany' : 'Sent',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      };
    }
    if (status === 'failed') {
      return {
        label: isPl ? 'Błąd' : 'Failed',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
      };
    }
    if (status === 'skipped_unconfigured') {
      return {
        label: isPl ? 'Brak SMTP/Resend' : 'Unconfigured',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
      };
    }
    return {
      label: isPl ? 'Oczekuje' : 'Queued',
      cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
    };
  };

  const providerConfigured = Boolean(overview?.providerStatus.configured);
  const pendingCount =
    (overview?.counts.queued ?? 0) + (overview?.counts.skipped ?? 0);

  return (
    <div className="space-y-5">
      {/* Gateway Status Banner */}
      <Card
        padding="md"
        className={`flex flex-wrap items-start justify-between gap-3 border ${
          providerConfigured
            ? 'border-emerald-500/30 bg-emerald-500/5'
            : 'border-amber-500/30 bg-amber-500/5'
        }`}
      >
        <div className="space-y-1 min-w-0 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
            {providerConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>
              {providerConfigured
                ? isPl
                  ? `Bramka e-mail aktywna (${overview?.providerStatus.provider.toUpperCase()})`
                  : `Email gateway active (${overview?.providerStatus.provider.toUpperCase()})`
                : isPl
                ? 'Brak skonfigurowanej bramki e-mail na serwerze'
                : 'No email provider configured on server yet'}
            </span>
          </div>
          <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
            {providerConfigured
              ? isPl
                ? `Nadawca domyślny: ${overview?.providerStatus.fromAddress}. Możesz wysyłać wiadomości bezpośrednio stąd albo przetwarzać dokumenty dodane ręcznie w Firebase Console (kolekcja mail).`
                : `Default sender: ${overview?.providerStatus.fromAddress}. You can send directly from here or process documents added manually in Firebase Console (mail collection).`
              : isPl
              ? 'Ustaw w zmiennych środowiskowych serwera (Settings → Secrets): RESEND_API_KEY lub SMTP_HOST, SMTP_USER, SMTP_PASS oraz EMAIL_FROM. Do tego czasu możesz zapisywać wiadomości w kolekcji mail w Firestore lub użyć rozszerzenia Trigger Email from Firestore.'
              : 'Configure server Secrets: RESEND_API_KEY or SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM. Until then you can still queue messages in Firestore mail or use the Trigger Email from Firestore extension.'}
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          onClick={() => void loadMail()}
          isLoading={loading}
        >
          {isPl ? 'Odśwież' : 'Refresh'}
        </Button>
      </Card>

      {/* Main Composer Card */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[var(--vs-accent)]" />
              {isPl
                ? 'Nowa wiadomość e-mail (dowolna treść)'
                : 'Compose Custom Email'}
            </h2>
            <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">
              {isPl
                ? 'Dostępne wyłącznie dla zweryfikowanego administratora. Każda wysyłka zapisuje się w kolekcji Firestore mail i dzienniku audytu.'
                : 'Restricted to verified administrators. Every message is recorded in the Firestore mail collection and admin audit log.'}
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setPreviewOpen(true)}
            disabled={!subjectInput.trim() && !textInput.trim() && !htmlInput.trim()}
          >
            {isPl ? 'Podgląd' : 'Preview'}
          </Button>
        </div>

        <div className="grid gap-3">
          <Input
            id="admin-mail-to"
            label={
              isPl
                ? 'Do (oddziel przecinkami dla wielu odbiorców)'
                : 'To (comma-separated for multiple)'
            }
            value={toInput}
            onChange={(e) => setToInput(e.target.value)}
            placeholder="odbiorca@example.com, drugi@example.com"
            autoComplete="off"
          />

          <button
            type="button"
            onClick={() => setShowAdvancedFields((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vs-accent-ink)] hover:underline w-fit cursor-pointer"
          >
            {showAdvancedFields ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            {isPl ? 'CC, BCC, Odpowiedź do (Reply-To)' : 'CC, BCC, Reply-To'}
          </button>

          {showAdvancedFields && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              <Input
                id="admin-mail-cc"
                label="CC"
                value={ccInput}
                onChange={(e) => setCcInput(e.target.value)}
                placeholder="kopia@example.com"
              />
              <Input
                id="admin-mail-bcc"
                label="BCC"
                value={bccInput}
                onChange={(e) => setBccInput(e.target.value)}
                placeholder="ukryta@example.com"
              />
              <Input
                id="admin-mail-reply-to"
                label="Reply-To"
                value={replyToInput}
                onChange={(e) => setReplyToInput(e.target.value)}
                placeholder="kontakt@twojadomena.pl"
              />
            </div>
          )}

          <Input
            id="admin-mail-subject"
            label={isPl ? 'Temat' : 'Subject'}
            value={subjectInput}
            onChange={(e) => setSubjectInput(e.target.value)}
            placeholder={
              isPl
                ? 'Np. Ważna wiadomość z Vibely'
                : 'e.g. Important update from Vibely'
            }
            maxLength={200}
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setBodyMode('branded')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                bodyMode === 'branded'
                  ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
              }`}
            >
              {isPl ? 'Treść tekstowa (szablon Vibely)' : 'Plain Text (Vibely Template)'}
            </button>
            <button
              type="button"
              onClick={() => setBodyMode('html')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                bodyMode === 'html'
                  ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
              }`}
            >
              {isPl ? 'Własny HTML' : 'Custom HTML'}
            </button>
          </div>

          {bodyMode === 'branded' ? (
            <Textarea
              id="admin-mail-text"
              label={isPl ? 'Treść wiadomości' : 'Message body'}
              rows={7}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                isPl
                  ? 'Wpisz dowolną treść wiadomości. Puste linie tworzą nowe akapity.'
                  : 'Write any email content. Blank lines create new paragraphs.'
              }
            />
          ) : (
            <div className="grid gap-3">
              <Textarea
                id="admin-mail-html"
                label={
                  isPl
                    ? 'Kod HTML wiadomości (skrypty i handlery są automatycznie usuwane)'
                    : 'HTML body (scripts & handlers stripped automatically)'
                }
                rows={8}
                value={htmlInput}
                onChange={(e) => setHtmlInput(e.target.value)}
                className="font-mono text-xs"
                placeholder="<h1>Cześć!</h1><p>To jest własna wiadomość HTML.</p>"
              />
              <Textarea
                id="admin-mail-html-fallback"
                label={
                  isPl
                    ? 'Wersja tekstowa (fallback, opcjonalnie)'
                    : 'Plain-text fallback (optional)'
                }
                rows={3}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={
                  isPl ? 'Krótki opis dla klientów bez HTML' : 'Short text fallback'
                }
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Button
              variant="primary"
              leftIcon={<Send className="w-4 h-4" />}
              isLoading={sending}
              disabled={queuing}
              onClick={() => void handleSubmit(false)}
            >
              {isPl ? 'Wyślij e-mail teraz' : 'Send Email Now'}
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Database className="w-4 h-4" />}
              isLoading={queuing}
              disabled={sending}
              onClick={() => void handleSubmit(true)}
            >
              {isPl ? 'Zapisz w kolejce Firestore (mail)' : 'Queue in Firestore (mail)'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Firebase Console Guide */}
      <Card padding="md" className="space-y-3">
        <button
          type="button"
          onClick={() => setShowConsoleGuide((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--vs-accent)]" />
            <span className="text-sm font-semibold text-[var(--vs-ink)]">
              {isPl
                ? 'Jak wysłać e-mail bezpośrednio z Firebase Console?'
                : 'How to send an email directly from Firebase Console'}
            </span>
          </div>
          {showConsoleGuide ? (
            <ChevronUp className="w-4 h-4 text-[var(--vs-ink-muted)]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--vs-ink-muted)]" />
          )}
        </button>

        {showConsoleGuide && (
          <div className="space-y-3 text-xs text-[var(--vs-ink-secondary)] leading-relaxed border-t border-[var(--vs-border)] pt-3">
            <ol className="list-decimal list-inside space-y-1.5">
              <li>
                {isPl ? 'Otwórz w Firebase Console bazę ' : 'Open database '}
                <span className="font-mono text-[var(--vs-ink)]">{databaseId}</span>
                {isPl ? ' w projekcie ' : ' in project '}
                <span className="font-mono text-[var(--vs-ink)]">{projectId}</span>.
              </li>
              <li className="flex flex-wrap items-center gap-1.5">
                <span>
                  {isPl ? 'Utwórz dokument w kolekcji:' : 'Create a document in collection:'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy('mail', 'collection')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] font-mono text-[var(--vs-ink)] cursor-pointer hover:border-[var(--vs-accent)]"
                >
                  mail
                  {copiedKey === 'collection' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </li>
              <li>
                {isPl
                  ? 'Wpisz pola według schematu poniżej (to standard oficjalnego rozszerzenia Firebase Trigger Email from Firestore):'
                  : 'Add fields using the schema below (compatible with the official Firebase Trigger Email from Firestore extension):'}
              </li>
            </ol>

            <div className="relative rounded-xl bg-black/40 border border-[var(--vs-border)] p-3 overflow-x-auto">
              <button
                type="button"
                onClick={() => void handleCopy(FIRESTORE_CONSOLE_SAMPLE_JSON, 'json')}
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[11px] font-medium text-[var(--vs-ink)] cursor-pointer hover:border-[var(--vs-accent)]"
              >
                {copiedKey === 'json' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    {isPl ? 'Skopiowano' : 'Copied'}
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    {isPl ? 'Kopiuj JSON' : 'Copy JSON'}
                  </>
                )}
              </button>
              <pre className="text-[11px] font-mono text-zinc-200 whitespace-pre">
                {FIRESTORE_CONSOLE_SAMPLE_JSON}
              </pre>
            </div>

            <p className="text-[11px] text-[var(--vs-ink-muted)]">
              {isPl
                ? 'Po dodaniu dokumentu w Firebase Console możesz kliknąć poniżej „Wyślij oczekujące z kolejki” (przez nasz serwer SMTP/Resend), albo zainstalować w Firebase Console rozszerzenie Trigger Email from Firestore (wymaga planu Blaze + własnego SMTP), które wysyła dokumenty z kolekcji mail automatycznie w tle.'
                : 'After adding a document in Firebase Console, click "Process Pending Queue" below (via server SMTP/Resend), or install the official Trigger Email from Firestore extension in Firebase Console (requires Blaze plan + SMTP) for automatic background delivery.'}
            </p>
          </div>
        )}
      </Card>

      {/* Queue & History List */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--vs-ink)]">
              {isPl ? 'Kolejka i historia kolekcji mail' : 'Firestore mail Queue & History'}
            </h3>
            {overview && (
              <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 font-mono-tabular">
                {isPl
                  ? `Łącznie: ${overview.counts.total} · wysłane: ${overview.counts.sent} · oczekujące: ${overview.counts.queued} · z Firebase Console: ${overview.counts.fromConsole}`
                  : `Total: ${overview.counts.total} · sent: ${overview.counts.sent} · queued: ${overview.counts.queued} · from Console: ${overview.counts.fromConsole}`}
              </p>
            )}
          </div>

          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Send className="w-3.5 h-3.5" />}
            isLoading={processingQueue}
            disabled={!providerConfigured || pendingCount === 0}
            onClick={() => void handleProcessQueue()}
          >
            {isPl
              ? `Wyślij oczekujące z kolejki (${pendingCount})`
              : `Process Pending Queue (${pendingCount})`}
          </Button>
        </div>

        {loading && !overview ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : loadError ? (
          <p className="text-xs text-rose-400">{loadError}</p>
        ) : !overview || overview.items.length === 0 ? (
          <EmptyState
            title={isPl ? 'Kolejka mail jest pusta' : 'Mail queue is empty'}
            description={
              isPl
                ? 'Wyślij pierwszą wiadomość powyżej lub utwórz dokument w kolekcji mail w Firebase Console.'
                : 'Send your first email above or add a document in the mail collection in Firebase Console.'
            }
            icon={<Mail className="w-6 h-6" />}
          />
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {overview.items.map((item) => {
              const badge = statusBadge(item.status);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex flex-wrap items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMail(item)}
                    className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs sm:text-sm font-semibold text-[var(--vs-ink)] truncate">
                        {item.subject}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--vs-surface)] text-[var(--vs-ink-muted)] border border-[var(--vs-border)]">
                        {item.source === 'console'
                          ? isPl
                            ? 'Firebase Console'
                            : 'Firebase Console'
                          : isPl
                          ? 'Panel Admina'
                          : 'Admin Panel'}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[var(--vs-ink-secondary)] truncate">
                      {isPl ? 'Do: ' : 'To: '}
                      {item.to.join(', ') || '—'}
                    </p>
                    <p className="text-[11px] text-[var(--vs-ink-muted)] flex items-center gap-1.5 font-mono-tabular">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(item.updatedAt || item.createdAt)} · {item.provider}
                    </p>
                    {item.errorMessage && (
                      <p className="text-[11px] text-amber-500 truncate">
                        {item.errorMessage}
                      </p>
                    )}
                  </button>

                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={isPl ? 'Usuń wpis' : 'Delete entry'}
                    isLoading={deletingId === item.id}
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Safe Preview Modal (no dangerouslySetInnerHTML) */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={isPl ? 'Podgląd wiadomości' : 'Email Preview'}
      >
        <div className="space-y-3 text-sm">
          <div className="space-y-1 text-xs text-[var(--vs-ink-muted)] border-b border-[var(--vs-border)] pb-2.5">
            <p>
              <strong className="text-[var(--vs-ink)]">{isPl ? 'Do:' : 'To:'}</strong>{' '}
              {toInput || '—'}
            </p>
            <p>
              <strong className="text-[var(--vs-ink)]">{isPl ? 'Temat:' : 'Subject:'}</strong>{' '}
              {subjectInput || '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-[#0D0E14] border border-violet-500/30 p-5 space-y-3">
            <div className="text-[10px] font-bold tracking-[0.18em] text-violet-300 uppercase">
              VIBELY
            </div>
            <h4 className="text-lg font-bold text-white">
              {subjectInput || (isPl ? '(brak tematu)' : '(no subject)')}
            </h4>
            <p className="text-sm text-zinc-200 whitespace-pre-line leading-relaxed">
              {bodyMode === 'html'
                ? htmlInput || textInput || '—'
                : textInput || '—'}
            </p>
          </div>
        </div>
      </Modal>

      {/* Existing Mail Detail Modal */}
      <Modal
        isOpen={Boolean(selectedMail)}
        onClose={() => setSelectedMail(null)}
        title={selectedMail?.subject || (isPl ? 'Szczegóły wiadomości' : 'Email Details')}
      >
        {selectedMail && (
          <div className="space-y-3 text-xs">
            <div className="space-y-1 text-[var(--vs-ink-secondary)]">
              <p>
                <strong className="text-[var(--vs-ink)]">ID:</strong>{' '}
                <span className="font-mono">{selectedMail.id}</span>
              </p>
              <p>
                <strong className="text-[var(--vs-ink)]">{isPl ? 'Do:' : 'To:'}</strong>{' '}
                <span className="font-mono">{selectedMail.to.join(', ') || '—'}</span>
              </p>
              {selectedMail.cc.length > 0 && (
                <p>
                  <strong className="text-[var(--vs-ink)]">CC:</strong>{' '}
                  <span className="font-mono">{selectedMail.cc.join(', ')}</span>
                </p>
              )}
              {selectedMail.replyTo && (
                <p>
                  <strong className="text-[var(--vs-ink)]">Reply-To:</strong>{' '}
                  <span className="font-mono">{selectedMail.replyTo}</span>
                </p>
              )}
              <p>
                <strong className="text-[var(--vs-ink)]">{isPl ? 'Status:' : 'Status:'}</strong>{' '}
                {statusBadge(selectedMail.status).label} ({selectedMail.provider})
              </p>
            </div>
            {selectedMail.errorMessage && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300">
                {selectedMail.errorMessage}
              </div>
            )}
            <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] whitespace-pre-wrap text-[var(--vs-ink)] max-h-64 overflow-y-auto">
              {selectedMail.text || (isPl ? '(brak treści tekstowej)' : '(no plain text)')}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
