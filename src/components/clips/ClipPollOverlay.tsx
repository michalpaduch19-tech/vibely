import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Flag, Lock, ShieldAlert, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  AccentColorId,
  ClipPoll,
  StudioPollConfig,
  StudioPollOptionId,
  StudioPollStyle,
} from '../../types/vibe';
import { hexToRgba } from '../../utils/studio';
import { VibeLoader } from '../ui/FeedbackStates';

interface ClipPollOverlayProps {
  // Live mode (published VibeClip)
  pollId?: string;
  clipAuthorId?: string;
  currentTime: number;
  onReportPoll?: (poll: ClipPoll) => void;
  // Preview mode (inside VibeClips Studio)
  previewConfig?: StudioPollConfig;
  forceVisible?: boolean;
  draggable?: boolean;
  onDragPosition?: (posX: number, posY: number) => void;
}

const ACCENT_HEX: Record<AccentColorId, string> = {
  violet: '#6D4AFF',
  blue: '#3B82F6',
  mint: '#10B981',
  lavender: '#9B87FF',
};

function getCardStyleClasses(styleVariant: StudioPollStyle): string {
  switch (styleVariant) {
    case 'solid':
      return 'bg-[#0F172A] border border-white/15 shadow-xl text-white';
    case 'neon-border':
      return 'bg-[#080C17]/88 backdrop-blur-md border-2 shadow-xl text-white';
    case 'minimal':
      return 'bg-[#070B16]/55 backdrop-blur-sm border border-white/15 text-white';
    case 'glass':
    default:
      return 'bg-[#0C1224]/75 backdrop-blur-md border border-white/20 shadow-xl text-white';
  }
}

export function ClipPollOverlay({
  pollId,
  clipAuthorId,
  currentTime,
  onReportPoll,
  previewConfig,
  forceVisible = false,
  draggable = false,
  onDragPosition,
}: ClipPollOverlayProps) {
  const { t, format } = useLanguage();
  const { firebaseUser, youthSafeMode, fetchClipPoll, voteOnClipPoll } = useWorkspace();

  const [livePoll, setLivePoll] = useState<ClipPoll | null>(null);
  const [myVotedOptionId, setMyVotedOptionId] = useState<StudioPollOptionId | null>(null);
  const [loading, setLoading] = useState(false);
  const [votingOptionId, setVotingOptionId] = useState<StudioPollOptionId | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [previewSelectedOption, setPreviewSelectedOption] =
    useState<StudioPollOptionId | null>(null);

  useEffect(() => {
    if (!pollId || previewConfig) {
      setLivePoll(null);
      setMyVotedOptionId(null);
      return;
    }
    let active = true;
    setLoading(true);
    setVoteError(null);
    setCollapsed(false);
    void fetchClipPoll(pollId)
      .then((res) => {
        if (!active) return;
        setLivePoll(res.poll);
        setMyVotedOptionId(res.myVotedOptionId);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pollId, previewConfig, fetchClipPoll]);

  // Determine source data (Preview vs Live)
  const isPreview = Boolean(previewConfig);
  const activePoll: ClipPoll | null = isPreview && previewConfig
    ? previewConfig.enabled
      ? {
          id: 'preview-poll',
          clipId: 'preview-clip',
          authorId: firebaseUser?.uid || 'preview-owner',
          question: previewConfig.question.trim() || t.studio.pollQuestionPlaceholder,
          options: previewConfig.options.filter((o) => o.label.trim().length > 0),
          counts: previewConfig.options.reduce<Partial<Record<StudioPollOptionId, number>>>(
            (acc, opt, idx) => {
              acc[opt.id] =
                previewSelectedOption === opt.id ? 1 : idx === 0 ? 4 : idx === 1 ? 2 : 1;
              return acc;
            },
            {}
          ),
          totalVotes: previewConfig.options.length > 0 ? 7 + (previewSelectedOption ? 1 : 0) : 0,
          styleVariant: previewConfig.styleVariant,
          accentColor: previewConfig.accentColor,
          customBgHex: previewConfig.customBgHex,
          customAccentHex: previewConfig.customAccentHex,
          customTextHex: previewConfig.customTextHex,
          cardOpacity: previewConfig.cardOpacity,
          cardRadius: previewConfig.cardRadius,
          showResultsAlways: previewConfig.showResultsAlways,
          posX: previewConfig.posX,
          posY: previewConfig.posY,
          startTime: previewConfig.startTime,
          endTime: previewConfig.endTime,
          createdAt: '',
          updatedAt: '',
        }
      : null
    : livePoll;

  if (!isPreview && loading && pollId) {
    return (
      <div className="pointer-events-none absolute left-3 right-[68px] sm:right-[78px] top-[62px] bottom-[152px] z-30 flex items-center justify-center">
        <div
          data-no-swipe="true"
          className="pointer-events-auto px-3.5 py-2 rounded-2xl bg-[#070B16]/80 backdrop-blur-md border border-white/15 flex items-center gap-2 text-xs text-white"
        >
          <VibeLoader size="sm" />
          <span>{t.studio.pollLoading}</span>
        </div>
      </div>
    );
  }

  if (!activePoll || activePoll.options.length < 2) {
    return null;
  }

  const isCreator =
    !isPreview && Boolean(firebaseUser?.uid && (firebaseUser.uid === activePoll.authorId || firebaseUser.uid === clipAuthorId));

  if (!isPreview && activePoll.moderationStatus === 'hidden' && !isCreator) {
    return (
      <div className="pointer-events-none absolute left-3 right-[68px] sm:right-[78px] top-[62px] bottom-[152px] z-30">
        <div
          data-no-swipe="true"
          style={{
            left: `${Math.min(58, Math.max(42, activePoll.posX))}%`,
            top: `${Math.min(72, Math.max(24, activePoll.posY))}%`,
          }}
          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-full max-w-[260px] p-3 rounded-2xl bg-[#080C17]/88 backdrop-blur-md border border-white/15 text-xs text-[#C5D1EA] flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t.studio.pollHiddenNotice}</span>
        </div>
      </div>
    );
  }

  if (!isPreview && activePoll.moderationStatus === 'limited' && youthSafeMode && !isCreator) {
    return (
      <div className="pointer-events-none absolute left-3 right-[68px] sm:right-[78px] top-[62px] bottom-[152px] z-30">
        <div
          data-no-swipe="true"
          style={{
            left: `${Math.min(58, Math.max(42, activePoll.posX))}%`,
            top: `${Math.min(72, Math.max(24, activePoll.posY))}%`,
          }}
          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-full max-w-[260px] p-3 rounded-2xl bg-[#080C17]/88 backdrop-blur-md border border-white/15 text-xs text-[#C5D1EA] flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t.studio.pollLimitedNotice}</span>
        </div>
      </div>
    );
  }

  const inTimeWindow =
    forceVisible ||
    (currentTime >= activePoll.startTime && currentTime <= activePoll.endTime);

  // If viewer already collapsed it or outside time window, show subtle pill to reopen poll anytime
  if (collapsed || !inTimeWindow) {
    if (isPreview && !forceVisible) return null;
    return (
      <button
        type="button"
        data-no-swipe="true"
        onClick={(e) => {
          e.stopPropagation();
          setCollapsed(false);
        }}
        className="absolute right-14 top-[max(14px,env(safe-area-inset-top))] z-30 min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0C1224]/82 hover:bg-[#0C1224] backdrop-blur-md border border-[#B8A9FF]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
      >
        <BarChart3 className="w-3.5 h-3.5 text-[#B8A9FF]" />
        <span className="tabular-nums">
          {format(t.studio.pollShowOverlayBtn, { count: activePoll.totalVotes })}
        </span>
      </button>
    );
  }

  const accentColor = activePoll.customAccentHex || ACCENT_HEX[activePoll.accentColor] || ACCENT_HEX.violet;
  const hasVoted = isPreview ? Boolean(previewSelectedOption) : Boolean(myVotedOptionId);
  const showResults = isPreview || isCreator || hasVoted || Boolean(activePoll.showResultsAlways);
  const cardRadiusClass =
    activePoll.cardRadius === 'sharp'
      ? 'rounded-lg'
      : activePoll.cardRadius === 'pill'
        ? 'rounded-3xl'
        : 'rounded-2xl';
  const customCardBg = activePoll.customBgHex
    ? hexToRgba(activePoll.customBgHex, activePoll.cardOpacity ?? 0.84)
    : undefined;
  const customTextStyle = activePoll.customTextHex ? { color: activePoll.customTextHex } : undefined;

  const handleVoteClick = async (optionId: StudioPollOptionId) => {
    if (isPreview) {
      setPreviewSelectedOption(optionId);
      return;
    }
    if (isCreator || hasVoted || votingOptionId) return;

    setVotingOptionId(optionId);
    setVoteError(null);
    try {
      const updated = await voteOnClipPoll(activePoll, optionId);
      setLivePoll(updated.poll);
      setMyVotedOptionId(updated.myVotedOptionId);
    } catch (err) {
      setVoteError(
        err instanceof Error ? err.message : t.errors.clipVoteError
      );
    } finally {
      setVotingOptionId(null);
    }
  };

  const pollCard = (
    <div
      data-no-swipe="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if (!draggable || !onDragPosition) return;
        const target = e.target as HTMLElement;
        if (target.closest('button')) return;
        const container = e.currentTarget.parentElement;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const moveHandler = (moveEvt: PointerEvent) => {
          const nextX = Math.min(82, Math.max(18, ((moveEvt.clientX - rect.left) / rect.width) * 100));
          const nextY = Math.min(72, Math.max(22, ((moveEvt.clientY - rect.top) / rect.height) * 100));
          onDragPosition(Math.round(nextX), Math.round(nextY));
        };
        const upHandler = () => {
          window.removeEventListener('pointermove', moveHandler);
          window.removeEventListener('pointerup', upHandler);
        };
        window.addEventListener('pointermove', moveHandler);
        window.addEventListener('pointerup', upHandler);
      }}
      style={{
        left: isPreview
          ? `${Math.min(72, Math.max(22, activePoll.posX))}%`
          : `${Math.min(58, Math.max(42, activePoll.posX))}%`,
        top: isPreview
          ? `${Math.min(68, Math.max(24, activePoll.posY))}%`
          : `${Math.min(72, Math.max(24, activePoll.posY))}%`,
        backgroundColor: customCardBg,
        color: activePoll.customTextHex || undefined,
        borderColor:
          activePoll.styleVariant === 'neon-border' ? accentColor : undefined,
      }}
      className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 z-30 ${
        isPreview ? 'w-[calc(100%-92px)] max-w-[268px]' : 'w-full max-w-[260px]'
      } ${cardRadiusClass} p-3.5 space-y-2.5 ${
        customCardBg
          ? 'backdrop-blur-md border border-white/20 shadow-xl'
          : getCardStyleClasses(activePoll.styleVariant)
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BarChart3 className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
          <p className="text-xs sm:text-[13px] font-semibold leading-snug break-words">
            {activePoll.question}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isPreview && !isCreator && onReportPoll && (
            <button
              type="button"
              onClick={() => onReportPoll(activePoll)}
              aria-label={t.studio.pollReportBtn}
              title={t.studio.pollReportBtn}
              className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-white/65 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Flag className="w-3 h-3" />
            </button>
          )}
          {!isPreview && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label={t.common.close}
              className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        {activePoll.options.map((opt) => {
          const count = Number(activePoll.counts[opt.id] || 0);
          const pct =
            activePoll.totalVotes > 0
              ? Math.round((count / activePoll.totalVotes) * 100)
              : 0;
          const isSelected =
            (isPreview ? previewSelectedOption : myVotedOptionId) === opt.id;
          const isDisabled = !isPreview && (isCreator || hasVoted || Boolean(votingOptionId));

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isDisabled}
              aria-disabled={isDisabled}
              onClick={() => void handleVoteClick(opt.id)}
              className={`relative w-full min-h-[36px] px-3 py-1.5 rounded-xl border text-left overflow-hidden transition-all ${
                isSelected
                  ? 'border-white/65 bg-white/15'
                  : 'border-white/20 bg-white/8 hover:bg-white/14'
              } ${isDisabled && !isPreview ? 'cursor-default' : 'cursor-pointer'}`}
            >
              {showResults && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: accentColor,
                    opacity: isSelected ? 0.48 : 0.25,
                  }}
                />
              )}
              <span
                style={customTextStyle}
                className={`relative z-10 flex items-center justify-between gap-2 text-xs font-medium ${
                  activePoll.customTextHex ? '' : 'text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#6EE7B7]" />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {showResults && (
                  <span
                    style={customTextStyle}
                    className={`font-mono-tabular text-[11px] shrink-0 ${
                      activePoll.customTextHex ? 'opacity-90' : 'text-white/90'
                    }`}
                  >
                    {pct}%
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div
        style={customTextStyle}
        className={`flex flex-wrap items-center justify-between gap-2 text-[10px] pt-0.5 ${
          activePoll.customTextHex ? 'opacity-80' : 'text-white/75'
        }`}
      >
        <span className="font-mono-tabular">
          {format(t.studio.pollVotesCount, { count: activePoll.totalVotes })}
        </span>
        {isCreator ? (
          <span className="inline-flex items-center gap-1 text-[#B8A9FF]">
            <Lock className="w-2.5 h-2.5" />
            <span>{t.studio.pollCreatorLockedError}</span>
          </span>
        ) : (
          <span>
            {isPreview ? t.studio.pollPreviewBadge : t.studio.pollSingleVoteHint}
          </span>
        )}
      </div>

      {voteError && (
        <p className="text-[11px] text-rose-300 leading-snug" role="alert">
          {voteError}
        </p>
      )}
    </div>
  );

  if (isPreview) {
    return pollCard;
  }

  return (
    <div className="pointer-events-none absolute left-3 right-[68px] sm:right-[78px] top-[62px] bottom-[152px] z-30">
      {pollCard}
    </div>
  );
}
