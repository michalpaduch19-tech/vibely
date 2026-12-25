import React, { useEffect, useState } from 'react';
import {
  Clock,
  EyeOff,
  Hash,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserMinus,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  isCuratedTopicKey,
  normalizeTopicToken,
  RECOMMENDATION_TOPICS,
} from '../../services/recommendations/recommendationEngine';
import { getUserPublicProfile } from '../../services/repositories/firebaseRepository';
import {
  RecommendationFeedMode,
  UserProfile,
} from '../../types/vibe';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Input, SegmentedControl, Switch } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface RecommendationPreferencesPanelProps {
  compact?: boolean;
}

export function RecommendationPreferencesPanel({
  compact = false,
}: RecommendationPreferencesPanelProps) {
  const { t, format } = useLanguage();
  const {
    recommendationPreferences,
    updateRecommendationPreferences,
    resetRecommendationPreferences,
    unhideTopicPreference,
    unmuteCreatorRecommendations,
  } = useWorkspace();

  const [customTopic, setCustomTopic] = useState('');
  const [mutedProfiles, setMutedProfiles] = useState<Record<string, UserProfile | null>>({});

  useEffect(() => {
    const missing = recommendationPreferences.mutedCreatorIds.filter(
      (uid) => !(uid in mutedProfiles)
    );
    if (missing.length === 0) return;

    let active = true;
    void Promise.all(
      missing.map(async (uid) => {
        try {
          const prof = await getUserPublicProfile(uid);
          return [uid, prof] as const;
        } catch {
          return [uid, null] as const;
        }
      })
    ).then((entries) => {
      if (!active) return;
      setMutedProfiles((prev) => {
        const next = { ...prev };
        entries.forEach(([uid, prof]) => {
          next[uid] = prof;
        });
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [mutedProfiles, recommendationPreferences.mutedCreatorIds]);

  const formatTopicDisplay = (token: string) => {
    if (isCuratedTopicKey(token)) {
      return t.recommendations.topicLabels[token];
    }
    return `#${token}`;
  };

  const togglePreferredTopic = (topicKey: string) => {
    const clean = normalizeTopicToken(topicKey);
    const exists = recommendationPreferences.preferredTopics.some(
      (item) => normalizeTopicToken(item) === clean
    );
    const nextPreferred = exists
      ? recommendationPreferences.preferredTopics.filter(
          (item) => normalizeTopicToken(item) !== clean
        )
      : [...recommendationPreferences.preferredTopics, topicKey].slice(0, 16);

    const nextHidden = recommendationPreferences.hiddenTopics.filter(
      (item) => normalizeTopicToken(item) !== clean
    );

    void updateRecommendationPreferences({
      preferredTopics: nextPreferred,
      hiddenTopics: nextHidden,
    });
  };

  const handleAddCustomTopic = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = normalizeTopicToken(customTopic);
    if (!clean) return;
    const exists = recommendationPreferences.preferredTopics.some(
      (item) => normalizeTopicToken(item) === clean
    );
    if (!exists) {
      const nextPreferred = [...recommendationPreferences.preferredTopics, clean].slice(0, 16);
      const nextHidden = recommendationPreferences.hiddenTopics.filter(
        (item) => normalizeTopicToken(item) !== clean
      );
      void updateRecommendationPreferences({
        preferredTopics: nextPreferred,
        hiddenTopics: nextHidden,
      });
    }
    setCustomTopic('');
  };

  const customPreferredTags = recommendationPreferences.preferredTopics.filter(
    (token) => !isCuratedTopicKey(token)
  );

  return (
    <div className={compact ? 'space-y-5' : 'space-y-6'}>
      {/* Feed Ordering Mode */}
      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-[var(--vs-ink)]">
          {t.recommendations.feedModeLabel}
        </label>
        <SegmentedControl<RecommendationFeedMode>
          ariaLabel={t.recommendations.feedModeLabel}
          value={
            !recommendationPreferences.personalizedEnabled
              ? 'chronological'
              : recommendationPreferences.mode
          }
          onChange={(nextMode) => {
            void updateRecommendationPreferences({
              mode: nextMode,
              ...(nextMode === 'recommended' ? { personalizedEnabled: true } : {}),
            });
          }}
          options={[
            {
              value: 'recommended',
              label: t.recommendations.feedModeRecommended,
              icon: <Sparkles className="w-3.5 h-3.5" />,
            },
            {
              value: 'chronological',
              label: t.recommendations.feedModeChronological,
              icon: <Clock className="w-3.5 h-3.5" />,
            },
          ]}
        />
        <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
          {recommendationPreferences.mode === 'chronological' ||
          !recommendationPreferences.personalizedEnabled
            ? t.recommendations.feedModeChronologicalDesc
            : t.recommendations.feedModeRecommendedDesc}
        </p>
      </div>

      {/* Privacy & Anti-Spam Controls */}
      <div className="p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
          <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#6EE7B7]" />
          <span>{t.recommendations.privacySectionTitle}</span>
        </div>

        <Switch
          id="rec-personalization-toggle"
          checked={recommendationPreferences.personalizedEnabled}
          onChange={(checked) =>
            void updateRecommendationPreferences({
              personalizedEnabled: checked,
              ...(checked ? {} : { mode: 'chronological' }),
            })
          }
          label={t.recommendations.personalizationToggleLabel}
          description={t.recommendations.personalizationToggleDesc}
        />

        <Switch
          id="rec-antispam-toggle"
          checked={recommendationPreferences.hideSpamAndLowQuality}
          onChange={(checked) =>
            void updateRecommendationPreferences({ hideSpamAndLowQuality: checked })
          }
          label={t.recommendations.antiSpamToggleLabel}
          description={t.recommendations.antiSpamToggleDesc}
        />
      </div>

      {/* Selected Topics & Interests */}
      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-[var(--vs-ink)]">
            {t.recommendations.topicsTitle}
          </h4>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">
            {t.recommendations.topicsDesc}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {RECOMMENDATION_TOPICS.map((topic) => {
            const active = recommendationPreferences.preferredTopics.includes(topic.key);
            return (
              <button
                key={topic.key}
                type="button"
                aria-pressed={active}
                onClick={() => togglePreferredTopic(topic.key)}
                className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--vs-accent)] text-white border-transparent'
                    : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {t.recommendations.topicLabels[topic.key]}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddCustomTopic} className="flex items-center gap-2">
          <div className="flex-1">
            <Input
              id="rec-custom-topic-input"
              label=""
              aria-label={t.recommendations.customTopicPlaceholder}
              placeholder={t.recommendations.customTopicPlaceholder}
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              leftIcon={<Hash className="w-3.5 h-3.5" />}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            {t.recommendations.addTopicBtn}
          </Button>
        </form>

        {customPreferredTags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {customPreferredTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => togglePreferredTopic(tag)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-[var(--vs-accent-soft)] border border-[var(--vs-accent)]/30 text-xs font-medium text-[var(--vs-accent-ink)] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              >
                <span>#{tag}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hidden Topics & Hashtags */}
      <div className="space-y-2 pt-3 border-t border-[var(--vs-border)]">
        <div>
          <h4 className="text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-1.5">
            <EyeOff className="w-4 h-4 text-[var(--vs-ink-muted)]" />
            <span>{t.recommendations.hiddenTopicsTitle}</span>
          </h4>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">
            {t.recommendations.hiddenTopicsDesc}
          </p>
        </div>

        {recommendationPreferences.hiddenTopics.length === 0 ? (
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {t.recommendations.hiddenTopicsEmpty}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {recommendationPreferences.hiddenTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                aria-label={format(t.recommendations.unhideTopicAria, {
                  topic: formatTopicDisplay(topic),
                })}
                onClick={() => void unhideTopicPreference(topic)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-medium text-rose-600 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer hover:bg-rose-500/15"
              >
                <span>{formatTopicDisplay(topic)}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Muted Creators ("Don't recommend this profile") */}
      <div className="space-y-2.5 pt-3 border-t border-[var(--vs-border)]">
        <div>
          <h4 className="text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-1.5">
            <UserMinus className="w-4 h-4 text-[var(--vs-ink-muted)]" />
            <span>{t.recommendations.mutedCreatorsTitle}</span>
          </h4>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">
            {t.recommendations.mutedCreatorsDesc}
          </p>
        </div>

        {recommendationPreferences.mutedCreatorIds.length === 0 ? (
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {t.recommendations.mutedCreatorsEmpty}
          </p>
        ) : (
          <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
            {recommendationPreferences.mutedCreatorIds.map((uid) => {
              const prof = mutedProfiles[uid];
              return (
                <div
                  key={uid}
                  className="p-3 bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      name={prof?.displayName || uid.slice(0, 6)}
                      src={prof?.avatarUrl}
                      preset={prof?.avatarPreset}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                        {prof?.displayName || `@${uid.slice(0, 10)}`}
                      </p>
                      {prof?.handle && (
                        <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                          @{prof.handle}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void unmuteCreatorRecommendations(uid)}
                  >
                    {t.recommendations.unmuteCreatorBtn}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Not Interested Summary & Reset All */}
      <div className="pt-3 border-t border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-[var(--vs-ink-secondary)] font-mono-tabular">
            {format(t.recommendations.notInterestedCount, {
              count: recommendationPreferences.notInterestedIds.length,
            })}
          </span>
          {recommendationPreferences.notInterestedIds.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                void updateRecommendationPreferences({ notInterestedIds: [] })
              }
            >
              {t.recommendations.clearNotInterestedBtn}
            </Button>
          )}
        </div>

        <Button
          size="sm"
          variant="secondary"
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClick={() => void resetRecommendationPreferences()}
        >
          {t.recommendations.resetAllBtn}
        </Button>
      </div>
    </div>
  );
}

interface RecommendationPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RecommendationPreferencesModal({
  isOpen,
  onClose,
}: RecommendationPreferencesModalProps) {
  const { t } = useLanguage();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.recommendations.modalTitle}
      description={t.recommendations.modalDesc}
      maxWidthClass="md:max-w-2xl"
      footer={<Button onClick={onClose}>{t.common.close}</Button>}
    >
      <RecommendationPreferencesPanel compact />
    </Modal>
  );
}
