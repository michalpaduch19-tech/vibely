import React from 'react';
import { EyeOff, ThumbsDown, UserX } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getPrimaryTopicTokenForItem } from '../../services/recommendations/recommendationEngine';
import type { VibeItem } from '../../types/vibe';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { VibeCard } from '../vibe/VibeCard';

interface ExploreDetailModalProps {
  item: VibeItem | null;
  onClose: () => void;
  onHashtagClick: (tag: string) => void;
  onFeedbackApplied?: () => void;
}

export function ExploreDetailModal({
  item,
  onClose,
  onHashtagClick,
  onFeedbackApplied,
}: ExploreDetailModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigate } = useRouter();
  const { showToast } = useToast();
  const {
    firebaseUser,
    recommendationPreferences,
    markItemNotInterested,
    hideTopicPreference,
    updateRecommendationPreferences,
  } = useWorkspace();

  if (!item) return null;

  const isOwnItem = Boolean(firebaseUser?.uid && item.authorId === firebaseUser.uid);
  const primaryTopic = getPrimaryTopicTokenForItem(item);

  const handleNotInterested = async () => {
    await markItemNotInterested(item.id);
    onFeedbackApplied?.();
    onClose();
  };

  const handleShowLessTopic = async () => {
    if (primaryTopic) {
      await hideTopicPreference(primaryTopic);
    } else {
      await markItemNotInterested(item.id);
    }
    showToast({
      variant: 'info',
      title: isPl
        ? 'Będziemy pokazywać mniej podobnych treści'
        : 'We will show less content like this',
    });
    onFeedbackApplied?.();
    onClose();
  };

  const handleMuteCreator = async () => {
    if (!item.authorId || isOwnItem) return;
    const nextMuted = Array.from(
      new Set([...recommendationPreferences.mutedCreatorIds, item.authorId])
    );
    await updateRecommendationPreferences({ mutedCreatorIds: nextMuted });
    showToast({
      variant: 'info',
      title: isPl
        ? 'Nie będziemy polecać tego profilu'
        : 'This profile will no longer be recommended',
    });
    onFeedbackApplied?.();
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item.title?.trim() || (isPl ? 'Podgląd publikacji' : 'Post preview')}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-4">
        <VibeCard
          item={item}
          onOpenClips={() => {
            onClose();
            navigate('clips');
          }}
          onHashtagClick={(tag) => {
            onClose();
            onHashtagClick(tag);
          }}
        />

        {!isOwnItem && (
          <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/60 p-3 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ThumbsDown className="w-3.5 h-3.5" />}
              onClick={() => void handleShowLessTopic()}
            >
              {isPl ? 'Pokaż mniej takich treści' : 'Show less like this'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<EyeOff className="w-3.5 h-3.5" />}
              onClick={() => void handleNotInterested()}
            >
              {isPl ? 'Nie interesuje mnie to' : 'Not interested'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<UserX className="w-3.5 h-3.5" />}
              onClick={() => void handleMuteCreator()}
            >
              {isPl ? 'Nie polecaj tego profilu' : "Don't recommend profile"}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
