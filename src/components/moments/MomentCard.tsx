import React, { useState } from 'react';
import {
  Clock,
  Film,
  Flag,
  Globe,
  Infinity as InfinityIcon,
  Lock,
  MoreHorizontal,
  ShieldAlert,
  Trash2,
  UserX,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { VibeMoment } from '../../types/vibe';
import { formatRelativeTime } from '../../utils/formatters';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { DropdownMenu, DropdownMenuItem } from '../ui/Dropdown';
import { MomentArtwork } from './MomentArtwork';
import { formatMomentExpiry } from './momentUtils';

interface MomentCardProps {
  moment: VibeMoment;
  featured?: boolean;
  onOpen: (moment: VibeMoment) => void;
  onReport: (moment: VibeMoment) => void;
  onRequestBlock: (moment: VibeMoment) => void;
  onRequestDelete: (moment: VibeMoment) => void;
}

export const MomentCard = React.memo(function MomentCard({
  moment,
  featured = false,
  onOpen,
  onReport,
  onRequestBlock,
  onRequestDelete,
}: MomentCardProps) {
  const { t, format, language } = useLanguage();
  const { navigate, navigateToPath } = useRouter();
  const { profile, staffRole, youthSafeMode } = useWorkspace();
  const [revealLimited, setRevealLimited] = useState(false);

  const isOwner = Boolean(profile?.uid && profile.uid === moment.authorId);
  const canDelete = isOwner || staffRole.canModerate;
  const isLimited = moment.moderationStatus === 'limited';
  const showSensitiveGate = isLimited && !revealLimited;

  const menuItems: DropdownMenuItem[] = [];
  if (!isOwner) {
    menuItems.push(
      {
        id: 'report',
        label: t.moments.viewerReportBtn,
        icon: <Flag className="w-4 h-4" />,
        onSelect: () => onReport(moment),
      },
      {
        id: 'block',
        label: t.moments.viewerBlockBtn,
        icon: <UserX className="w-4 h-4" />,
        tone: 'danger',
        onSelect: () => onRequestBlock(moment),
      }
    );
  }
  if (canDelete) {
    menuItems.push({
      id: 'delete',
      label: t.moments.viewerDeleteBtn,
      icon: <Trash2 className="w-4 h-4" />,
      tone: 'danger',
      dividerBefore: menuItems.length > 0,
      onSelect: () => onRequestDelete(moment),
    });
  }

  const expiryText = formatMomentExpiry(moment, t);
  const relativeCreated = formatRelativeTime(moment.createdAt, language);
  const audienceLabel = t.moments.viewerAudienceChip[moment.visibility];

  const handleOpenAuthorProfile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOwner) {
      navigate('profile');
    } else {
      navigateToPath(`/profile?uid=${encodeURIComponent(moment.authorId)}`);
    }
  };

  if (isLimited && youthSafeMode && !isOwner) {
    return null;
  }

  return (
    <article
      style={{ boxShadow: 'var(--vs-shadow-card)' }}
      className={`group flex flex-col rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] overflow-hidden transition-colors duration-150 hover:border-[var(--vs-border-strong)] ${
        featured ? 'sm:col-span-2 lg:col-span-1' : ''
      }`}
    >
      {/* Creator Header */}
      <div className="px-4 py-3 flex items-center justify-between gap-2.5 border-b border-[var(--vs-border)]">
        <button
          type="button"
          onClick={handleOpenAuthorProfile}
          className="flex items-center gap-2.5 min-w-0 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer"
        >
          <Avatar
            name={moment.authorName}
            src={moment.authorAvatarUrl}
            preset={moment.authorAvatarPreset}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate leading-tight">
              {moment.authorName}
            </p>
            <p className="text-xs text-[var(--vs-ink-muted)] truncate mt-0.5 tabular-nums">
              @{moment.authorHandle} · {relativeCreated}
            </p>
          </div>
        </button>

        {menuItems.length > 0 && (
          <DropdownMenu
            align="right"
            items={menuItems}
            trigger={({ isOpen, toggle, triggerRef, menuId }) => (
              <IconButton
                ref={triggerRef}
                label={t.vibeCard.moreAria}
                size="sm"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
                onClick={toggle}
              >
                <MoreHorizontal className="w-4 h-4" />
              </IconButton>
            )}
          />
        )}
      </div>

      {/* Capsule Stage */}
      <div className="relative aspect-[4/5] w-full bg-[var(--vs-navy)]">
        {showSensitiveGate ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[var(--vs-surface-subtle)]">
            <ShieldAlert className="w-8 h-8 text-amber-500 mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--vs-ink)] max-w-xs">
              {t.moments.limitedWarning}
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-4"
              onClick={() => setRevealLimited(true)}
            >
              {t.moments.limitedRevealBtn}
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpen(moment)}
            aria-label={moment.authorName}
            className="block h-full w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vs-accent)]"
          >
            <MomentArtwork
              mediaKind={moment.mediaKind}
              mediaUrl={moment.mediaUrl}
              posterUrl={moment.posterUrl}
              creativeBg={moment.creativeBg}
              text={moment.text}
              textColor={moment.textColor}
              stickers={moment.stickers}
              compact
              className="h-full w-full transition-transform duration-300 group-hover:scale-[1.015]"
            />

            {moment.mediaKind === 'video' && (
              <span
                aria-hidden="true"
                className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-lg bg-[#070B16]/75 px-2 py-1 text-[11px] font-medium text-[#F8FAFC] border border-white/15"
              >
                <Film className="w-3.5 h-3.5 text-[#8CC8FF]" />
              </span>
            )}
          </button>
        )}
      </div>

      {/* Editorial Footer Metadata (zero candy pills; crisp separator dots) */}
      <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs text-[var(--vs-ink-secondary)] border-t border-[var(--vs-border)] bg-[var(--vs-surface)]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <span className="inline-flex items-center gap-1 tabular-nums text-[var(--vs-ink-muted)]">
            {moment.durationPreset === 'none' ? (
              <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-[var(--vs-accent-ink)]" aria-hidden="true" />
            )}
            {expiryText}
          </span>
          <span aria-hidden="true" className="text-[var(--vs-ink-muted)]">·</span>
          <span className="inline-flex items-center gap-1 text-[var(--vs-ink-muted)]">
            {moment.visibility === 'space' ? (
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            ) : moment.visibility === 'followers' ? (
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
            )}
            {audienceLabel}
          </span>
        </div>

        {moment.linkedPostId && (
          <span className="text-[11px] font-medium text-[var(--vs-accent-ink)] shrink-0">
            {t.moments.linkedPostTag}
          </span>
        )}
      </div>
    </article>
  );
});
