import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Flag,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ReportReason, ReportTargetType } from '../../types/vibe';
import { Button } from '../ui/Button';
import { Select, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  targetAuthorId?: string;
  targetAuthorHandle?: string;
  targetAuthorName?: string;
  targetSnippet?: string;
  defaultReason?: ReportReason;
}

export function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel,
  targetAuthorId,
  targetAuthorHandle,
  targetAuthorName,
  targetSnippet,
  defaultReason,
}: ReportModalProps) {
  const { t, format } = useLanguage();
  const { navigateToPath } = useRouter();
  const {
    profile,
    blockedIdsSet,
    blockUser,
    reportContent,
  } = useWorkspace();

  const initialReason: ReportReason =
    defaultReason || (targetType === 'security' ? 'security_issue' : 'spam');

  const [reason, setReason] = useState<ReportReason>(initialReason);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [blockingAuthor, setBlockingAuthor] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    reportId: string;
    createdAt: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setReason(defaultReason || (targetType === 'security' ? 'security_issue' : 'spam'));
    setDetails('');
    setError(null);
    setSubmittedReceipt(null);
    setBlockingAuthor(false);
  }, [defaultReason, isOpen, targetId, targetType]);

  const reasonOptions = useMemo(
    () => [
      { value: 'spam', label: t.profile.reportReasons.spam },
      { value: 'harassment', label: t.profile.reportReasons.harassment },
      { value: 'inappropriate', label: t.profile.reportReasons.inappropriate },
      { value: 'youth_safety', label: t.profile.reportReasons.youth_safety },
      { value: 'self_harm', label: t.profile.reportReasons.self_harm },
      { value: 'scam_phishing', label: t.profile.reportReasons.scam_phishing },
      { value: 'hate_speech', label: t.profile.reportReasons.hate_speech },
      { value: 'copyright', label: t.profile.reportReasons.copyright },
      { value: 'security_issue', label: t.profile.reportReasons.security_issue },
      { value: 'other', label: t.profile.reportReasons.other },
    ],
    [t.profile.reportReasons]
  );

  const modalTitle =
    submittedReceipt
      ? t.reportModal.confirmationTitle
      : targetType === 'user'
      ? format(t.reportModal.titleUser, {
          target: targetLabel || '',
        }).trim()
      : targetType === 'post'
      ? t.reportModal.titlePost
      : targetType === 'clip'
      ? t.reportModal.titleClip
      : targetType === 'moment'
      ? t.reportModal.titleMoment
      : targetType === 'poll'
      ? t.reportModal.titlePoll
      : targetType === 'comment'
      ? t.reportModal.titleComment
      : targetType === 'security'
      ? t.reportModal.titleSecurity
      : t.reportModal.titleMessage;

  const canAlsoBlockAuthor =
    Boolean(targetAuthorId) &&
    targetAuthorId !== profile?.uid &&
    !blockedIdsSet.has(targetAuthorId || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId) return;
    setSubmitting(true);
    setError(null);
    try {
      const receipt = await reportContent({
        targetType,
        targetId,
        reason,
        details,
        targetAuthorId,
        targetLabel: targetLabel || targetAuthorHandle,
        targetSnippet,
      });
      setSubmittedReceipt(receipt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : targetType === 'user'
          ? t.errors.reportError
          : t.errors.reportContentError
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBlockAuthor = async () => {
    if (!targetAuthorId) return;
    setBlockingAuthor(true);
    try {
      await blockUser(
        targetAuthorId,
        targetAuthorName || targetAuthorHandle || targetLabel || 'User',
        targetAuthorHandle || targetLabel || 'user'
      );
    } catch {
      // Toast handled inside WorkspaceContext
    } finally {
      setBlockingAuthor(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      description={
        submittedReceipt
          ? t.reportModal.confirmationDesc
          : t.reportModal.description
      }
      footer={
        submittedReceipt ? (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                onClose();
                navigateToPath('/safety?tab=reports');
              }}
            >
              {t.reportModal.openSafetyCenterBtn}
            </Button>
            {canAlsoBlockAuthor && (
              <Button
                variant="secondary"
                leftIcon={<Ban className="w-3.5 h-3.5" />}
                isLoading={blockingAuthor}
                onClick={() => void handleBlockAuthor()}
              >
                {format(t.reportModal.alsoBlockAuthorBtn, {
                  handle: targetAuthorHandle || targetLabel || 'user',
                })}
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              {t.reportModal.doneBtn}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              form={`vs-report-form-${targetType}-${targetId}`}
              variant="danger"
              leftIcon={<Flag className="w-3.5 h-3.5" />}
              isLoading={submitting}
            >
              {t.profile.reportSubmitBtn}
            </Button>
          </>
        )
      }
    >
      {submittedReceipt ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-500/30 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.reportModal.confirmationTitle}
              </p>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
                {t.reportModal.referenceLabel}:{' '}
                <span className="font-mono font-semibold tabular-nums text-[#0C1224] dark:text-[#F1F5FB]">
                  {submittedReceipt.reportId}
                </span>
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex items-start gap-2.5 text-xs text-[#465473] dark:text-[#9FB0CF]">
            <Lock className="w-4 h-4 shrink-0 text-[var(--vs-accent-ink)] mt-0.5" />
            <span>{t.reportModal.privacyNotice}</span>
          </div>
        </div>
      ) : (
        <form
          id={`vs-report-form-${targetType}-${targetId}`}
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          {(targetLabel || targetSnippet) && (
            <div className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] space-y-1">
              {targetLabel && (
                <p className="text-xs font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {targetLabel}
                </p>
              )}
              {targetSnippet && (
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] line-clamp-2">
                  {targetSnippet}
                </p>
              )}
            </div>
          )}

          <Select
            id={`report-reason-select-${targetType}`}
            label={t.profile.reportReasonLabel}
            value={reason}
            onChange={(e) => setReason(e.target.value as ReportReason)}
            options={reasonOptions}
          />

          {(reason === 'self_harm' || reason === 'youth_safety') && (
            <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-2.5 text-xs text-[#465473] dark:text-[#C5D1EA]">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.youthCrisisTitle}
                </p>
                <p>{t.safety.composerCrisisDesc}</p>
              </div>
            </div>
          )}

          <Textarea
            id={`report-details-input-${targetType}`}
            label={t.profile.reportDetailsLabel}
            placeholder={t.profile.reportDetailsPlaceholder}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={1000}
            rightMeta={`${details.length}/1000`}
            hint={t.reportModal.characterHint}
          />

          <div className="flex items-start gap-2 text-[11px] text-[#687696] dark:text-[#8E9EBE]">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{t.reportModal.privacyNotice}</span>
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}
