import React, { useState } from 'react';
import { EyeOff, Info, SlidersHorizontal, ThumbsDown, UserMinus, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { isCuratedTopicKey } from '../../services/recommendations/recommendationEngine';
import { RecommendationReason } from '../../types/vibe';

interface RecommendationReasonNoticeProps {
  reasons: RecommendationReason[];
  primaryTopic?: string | null;
  authorHandle?: string;
  onNotInterested?: () => void;
  onHideTopic?: (topic: string) => void;
  onMuteCreator?: () => void;
  onOpenPreferences?: () => void;
  compact?: boolean;
}

export function RecommendationReasonNotice({
  reasons,
  primaryTopic,
  authorHandle,
  onNotInterested,
  onHideTopic,
  onMuteCreator,
  onOpenPreferences,
  compact = false,
}: RecommendationReasonNoticeProps) {
  const { t, format } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  if (!reasons || reasons.length === 0) return null;

  const formatReasonText = (reason: RecommendationReason): string => {
    const rawDetail = reason.detail || '';
    switch (reason.type) {
      case 'chronological':
        return t.recommendations.reasons.chronological;
      case 'following':
        return format(t.recommendations.reasons.following, { detail: rawDetail });
      case 'mood':
      case 'profile_mood':
        return t.recommendations.reasons.recent;
      case 'topic': {
        const topicLabel = isCuratedTopicKey(rawDetail)
          ? t.recommendations.topicLabels[rawDetail]
          : `#${rawDetail}`;
        return format(t.recommendations.reasons.topic, { detail: topicLabel });
      }
      case 'hashtag':
        return format(t.recommendations.reasons.hashtag, { detail: rawDetail });
      case 'recent':
      default:
        return t.recommendations.reasons.recent;
    }
  };

  const primaryLabel = formatReasonText(reasons[0]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--vs-ink-muted)]">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 text-left hover:text-[var(--vs-ink)] transition-colors cursor-pointer min-w-0"
        >
          <Info className="w-3.5 h-3.5 shrink-0 text-[var(--vs-accent-ink)]" />
          <span className={compact ? 'truncate' : 'truncate'}>
            {primaryLabel}
          </span>
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline shrink-0 cursor-pointer"
          >
            {t.recommendations.whyBtnLabel}
          </button>
        )}
      </div>

      {expanded && (
        <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--vs-ink)]">
              {t.recommendations.whyTitle}
            </span>
            <button
              type="button"
              aria-label={t.recommendations.whyCloseAria}
              onClick={() => setExpanded(false)}
              className="p-1 rounded-lg text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <ul className="space-y-1 text-[var(--vs-ink-secondary)]">
            {reasons.map((reason, idx) => (
              <li key={`${reason.type}-${idx}`} className="flex items-start gap-1.5">
                <span aria-hidden="true" className="text-[var(--vs-accent-ink)]">
                  ·
                </span>
                <span>{formatReasonText(reason)}</span>
              </li>
            ))}
          </ul>

          {(onNotInterested || onHideTopic || onMuteCreator || onOpenPreferences) && (
            <div className="pt-2 border-t border-[var(--vs-border)] flex flex-wrap gap-1.5">
              {onNotInterested && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onNotInterested();
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ThumbsDown className="w-3 h-3" />
                  <span>{t.recommendations.quickActions.notInterested}</span>
                </button>
              )}
              {onHideTopic && primaryTopic && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onHideTopic(primaryTopic);
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <EyeOff className="w-3 h-3" />
                  <span>
                    {isCuratedTopicKey(primaryTopic)
                      ? t.recommendations.quickActions.hideTopic
                      : format(t.recommendations.quickActions.hideNamedTopic, {
                          topic: primaryTopic,
                        })}
                  </span>
                </button>
              )}
              {onMuteCreator && authorHandle && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onMuteCreator();
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserMinus className="w-3 h-3" />
                  <span>
                    {format(t.recommendations.quickActions.muteCreator, {
                      handle: authorHandle,
                    })}
                  </span>
                </button>
              )}
              {onOpenPreferences && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenPreferences();
                  }}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{t.recommendations.openPreferencesBtn}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
