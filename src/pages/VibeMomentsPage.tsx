import React, { useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { MomentCard } from '../components/moments/MomentCard';
import { MomentComposerModal } from '../components/moments/MomentComposerModal';
import { MomentViewerModal } from '../components/moments/MomentViewerModal';
import { Button, IconButton } from '../components/ui/Button';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/FeedbackStates';
import { SegmentedControl } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { ReportModal } from '../components/vibe/ReportModal';
import { useLanguage } from '../context/LanguageContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { VibeMoment } from '../types/vibe';

type MomentScopeFilter = 'all' | 'circle' | 'mine' | 'timed' | 'permanent';

export function VibeMomentsPage() {
  const { t, format } = useLanguage();
  const {
    profile,
    moments,
    momentsLoading,
    momentsError,
    loadMoments,
    deleteMoment,
    blockUser,
    followingIds,
    hiddenAuthorIds,
    youthSafeMode,
  } = useWorkspace();

  const [scope, setScope] = useState<MomentScopeFilter>('all');
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [activeMomentId, setActiveMomentId] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<VibeMoment | null>(null);
  const [blockTarget, setBlockTarget] = useState<VibeMoment | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VibeMoment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredMoments = useMemo(() => {
    const nowMs = Date.now();
    return moments.filter((m) => {
      if (hiddenAuthorIds.has(m.authorId)) return false;
      if (m.moderationStatus === 'hidden') return false;
      if (youthSafeMode && m.moderationStatus === 'limited' && m.authorId !== profile?.uid) {
        return false;
      }
      if (m.expiresAt) {
        const expMs = new Date(m.expiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }

      if (scope === 'mine') {
        return m.authorId === profile?.uid;
      }
      if (scope === 'circle') {
        const isCircleTarget =
          m.visibility === 'selected' || m.visibility === 'followers';
        return (
          m.authorId === profile?.uid ||
          followingIds.has(m.authorId) ||
          isCircleTarget
        );
      }
      if (scope === 'timed') {
        return m.durationPreset !== 'none';
      }
      if (scope === 'permanent') {
        return m.durationPreset === 'none';
      }
      return true;
    });
  }, [followingIds, hiddenAuthorIds, moments, profile?.uid, scope, youthSafeMode]);

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    setIsBlocking(true);
    try {
      await blockUser(
        blockTarget.authorId,
        blockTarget.authorName,
        blockTarget.authorHandle
      );
      if (activeMomentId === blockTarget.id) {
        setActiveMomentId(null);
      }
      setBlockTarget(null);
    } catch {
      // Toast handled inside blockUser
    } finally {
      setIsBlocking(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteMoment(deleteTarget);
      if (activeMomentId === deleteTarget.id) {
        setActiveMomentId(null);
      }
      setDeleteTarget(null);
    } catch {
      // Error surfaced cleanly
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Zone */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vs-ink)]">
              {t.moments.pageTitle}
            </h1>
            {!momentsLoading && filteredMoments.length > 0 && (
              <span className="text-xs font-medium text-[var(--vs-ink-muted)] tabular-nums">
                · {format(t.moments.cardCountBadge, { count: filteredMoments.length })}
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--vs-ink-secondary)] max-w-2xl leading-relaxed">
            {t.moments.pageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <IconButton
            label={t.common.refresh}
            variant="secondary"
            onClick={() => void loadMoments()}
            disabled={momentsLoading}
          >
            <RefreshCw className={`w-4 h-4 ${momentsLoading ? 'animate-spin' : ''}`} />
          </IconButton>
          <Button
            leftIcon={<Sparkles className="w-4 h-4" />}
            onClick={() => setIsComposerOpen(true)}
          >
            {t.moments.createBtn}
          </Button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <SegmentedControl<MomentScopeFilter>
          ariaLabel={t.moments.filterScopeLabel}
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: t.moments.filterAll },
            { value: 'circle', label: t.moments.filterCircle },
            { value: 'mine', label: t.moments.filterMine },
            { value: 'timed', label: t.moments.filterTimed },
            { value: 'permanent', label: t.moments.filterPermanent },
          ]}
        />
      </div>

      {/* Content Grid / Loading / Error / Empty States */}
      {momentsLoading && moments.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] overflow-hidden p-4 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="aspect-[4/5] w-full rounded-xl" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          ))}
        </div>
      ) : momentsError && moments.length === 0 ? (
        <ErrorState
          title={t.moments.loadErrorTitle}
          message={momentsError}
          onRetry={() => void loadMoments()}
        />
      ) : filteredMoments.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" />}
          title={t.moments.emptyTitle}
          description={t.moments.emptyDesc}
          actionLabel={t.moments.emptyCta}
          onAction={() => setIsComposerOpen(true)}
        />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMoments.map((moment, idx) => (
            <MomentCard
              key={moment.id}
              moment={moment}
              featured={idx === 0 && filteredMoments.length >= 4}
              onOpen={(item) => setActiveMomentId(item.id)}
              onReport={(item) => setReportTarget(item)}
              onRequestBlock={(item) => setBlockTarget(item)}
              onRequestDelete={(item) => setDeleteTarget(item)}
            />
          ))}
        </section>
      )}

      {/* Composer Modal */}
      <MomentComposerModal
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
      />

      {/* Capsule Inspector Viewer Modal */}
      <MomentViewerModal
        moments={filteredMoments}
        activeMomentId={activeMomentId}
        onSelectMomentId={setActiveMomentId}
        onReport={(item) => setReportTarget(item)}
        onRequestBlock={(item) => setBlockTarget(item)}
        onRequestDelete={(item) => setDeleteTarget(item)}
      />

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="moment"
          targetId={reportTarget.id}
          targetLabel={reportTarget.text.slice(0, 60) || t.safety.reportsTargetLabels.moment}
          targetAuthorId={reportTarget.authorId}
          targetAuthorHandle={reportTarget.authorHandle}
          targetAuthorName={reportTarget.authorName}
          targetSnippet={reportTarget.text}
        />
      )}

      {/* Block Creator Confirmation */}
      <Modal
        isOpen={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        title={format(t.moments.viewerBlockConfirmTitle, {
          handle: blockTarget?.authorHandle || '',
        })}
        description={t.moments.viewerBlockConfirmDesc}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setBlockTarget(null)}
              disabled={isBlocking}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isBlocking}
              onClick={() => void handleConfirmBlock()}
            >
              {t.moments.viewerBlockBtn}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          @{blockTarget?.authorHandle}
        </p>
      </Modal>

      {/* Delete Moment Confirmation */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.moments.viewerDeleteConfirmTitle}
        description={t.moments.viewerDeleteConfirmDesc}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {t.moments.viewerDeleteBtn}
            </Button>
          </>
        }
      >
        {deleteTarget?.text && (
          <p className="text-sm text-[var(--vs-ink-secondary)] line-clamp-3">
            {deleteTarget.text}
          </p>
        )}
      </Modal>
    </div>
  );
}
