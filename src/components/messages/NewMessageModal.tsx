import React, { useEffect, useState } from 'react';
import { Lock, MessageCircle, Search, UserPlus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ChatPresenceRecord, UserProfile } from '../../types/vibe';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { VibeLoader } from '../ui/FeedbackStates';
import { Modal } from '../ui/Modal';

interface NewMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  suggestedUsers: UserProfile[];
  recentContacts?: UserProfile[];
  presenceMap: Record<string, ChatPresenceRecord | null>;
  openingPartnerUid: string | null;
  onSelectUser: (uid: string) => void;
  isUserOnline: (uid: string) => boolean;
}

export function NewMessageModal({
  isOpen,
  onClose,
  suggestedUsers,
  recentContacts = [],
  openingPartnerUid,
  onSelectUser,
  isUserOnline,
}: NewMessageModalProps) {
  const { language, t } = useLanguage();
  const {
    firebaseUser,
    discoverCreators,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    toggleFollow,
  } = useWorkspace();
  const [queryText, setQueryText] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQueryText('');
      setSearchResults([]);
      setSearching(false);
      setFollowBusyUid(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = queryText.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const myUid = firebaseUser?.uid;
    const norm = trimmed.toLowerCase().replace(/^@+/, '');
    const poolMap = new Map<string, UserProfile>();
    [...recentContacts, ...suggestedUsers].forEach((u) => {
      if (u.uid !== myUid) poolMap.set(u.uid, u);
    });
    const localMatches = Array.from(poolMap.values()).filter(
      (u) =>
        u.uid !== myUid &&
        u.acceptsMessages !== false &&
        !hiddenAuthorIds.has(u.uid) &&
        (u.displayName.toLowerCase().includes(norm) ||
          u.handle.toLowerCase().includes(norm))
    );
    if (localMatches.length > 0) {
      setSearchResults(localMatches);
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void discoverCreators(trimmed)
        .then((remote) => {
          if (cancelled) return;
          const merged = new Map<string, UserProfile>();
          localMatches.forEach((u) => merged.set(u.uid, u));
          remote.forEach((u) => {
            if (
              u.uid !== myUid &&
              u.acceptsMessages !== false &&
              !hiddenAuthorIds.has(u.uid)
            ) {
              merged.set(u.uid, u);
            }
          });
          setSearchResults(Array.from(merged.values()));
        })
        .catch(() => {
          if (!cancelled) setSearchResults(localMatches);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    discoverCreators,
    firebaseUser?.uid,
    hiddenAuthorIds,
    isOpen,
    queryText,
    recentContacts,
    suggestedUsers,
  ]);

  const visibleRecent = recentContacts.filter(
    (u) =>
      u.uid !== firebaseUser?.uid &&
      u.acceptsMessages !== false &&
      !hiddenAuthorIds.has(u.uid) &&
      followingIds.has(u.uid)
  );

  const followedSuggestions = suggestedUsers.filter(
    (u) =>
      followingIds.has(u.uid) &&
      u.acceptsMessages !== false &&
      !hiddenAuthorIds.has(u.uid)
  );
  const listToRender = queryText.trim() ? searchResults : followedSuggestions;

  const handleFollowUser = async (person: UserProfile) => {
    if (followBusyUid === person.uid) return;
    setFollowBusyUid(person.uid);
    try {
      await toggleFollow(person.uid, person.handle);
    } finally {
      setFollowBusyUid((prev) => (prev === person.uid ? null : prev));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.messages.newMessageModalTitle}
      description={t.messages.newMessageModalDesc}
      maxWidthClass="md:max-w-md"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--vs-ink-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t.messages.searchPlaceholder}
            className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-2xl text-sm bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] border border-[var(--vs-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
          />
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-[var(--vs-ink-muted)] px-1">
          <Lock className="w-3 h-3 shrink-0 text-[var(--vs-accent)]" />
          <span>
            {language === 'pl'
              ? 'Ze względów prywatności pisać możesz do osób, które obserwujesz i które akceptują wiadomości.'
              : 'For privacy, you can message people you follow who accept direct messages.'}
          </span>
        </p>

        {!queryText.trim() && visibleRecent.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)] px-1">
              {language === 'pl' ? 'Ostatnio kontaktowane' : 'Recent contacts'}
            </p>
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {visibleRecent.slice(0, 10).map((person) => {
                const online = isUserOnline(person.uid);
                return (
                  <button
                    key={person.uid}
                    type="button"
                    onClick={() => {
                      onSelectUser(person.uid);
                      onClose();
                    }}
                    className="flex flex-col items-center gap-1 w-[64px] shrink-0 group cursor-pointer"
                  >
                    <div className="relative">
                      <Avatar
                        name={person.displayName}
                        src={person.avatarUrl}
                        preset={person.avatarPreset}
                        size="md"
                      />
                      {online && (
                        <span
                          aria-label={t.messages.onlineStatus}
                          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
                        />
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-[var(--vs-ink)] truncate w-full text-center group-hover:text-[var(--vs-accent)] transition-colors">
                      {person.displayName.split(' ')[0] || person.handle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          {!queryText.trim() && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)] px-1">
              {language === 'pl' ? 'Sugerowane' : 'Suggested'}
            </p>
          )}
          <div className="max-h-[320px] overflow-y-auto divide-y divide-[var(--vs-border)] rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)]">
            {searching && listToRender.length === 0 ? (
              <div className="py-8 flex justify-center">
                <VibeLoader size="sm" />
              </div>
            ) : listToRender.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-[var(--vs-ink-muted)]">
                {queryText.trim() ? t.messages.noSearchResults : t.messages.followToMessageEmpty}
              </div>
            ) : (
              listToRender.map((person) => {
                const online = isUserOnline(person.uid);
                const isFollowing = followingIds.has(person.uid);
                const isPendingFollow = pendingFollowIds.has(person.uid);
                return (
                  <div
                    key={person.uid}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--vs-surface-subtle)]/75 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isFollowing) {
                          onSelectUser(person.uid);
                          onClose();
                        } else {
                          void handleFollowUser(person);
                        }
                      }}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <div className="relative shrink-0">
                        <Avatar
                          name={person.displayName}
                          src={person.avatarUrl}
                          preset={person.avatarPreset}
                          size="md"
                        />
                        {online && (
                          <span
                            aria-label={t.messages.onlineStatus}
                            className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                          {person.displayName}
                        </p>
                        <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                          @{person.handle}
                          {online ? ` · ${t.messages.onlineStatus}` : ''}
                        </p>
                      </div>
                    </button>

                    {isFollowing ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={openingPartnerUid === person.uid}
                        leftIcon={<MessageCircle className="w-3.5 h-3.5" />}
                        onClick={() => {
                          onSelectUser(person.uid);
                          onClose();
                        }}
                        className="!rounded-xl shrink-0"
                      >
                        {t.messages.sendMessageBtn}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant={isPendingFollow ? 'secondary' : 'primary'}
                        isLoading={followBusyUid === person.uid}
                        leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                        onClick={() => void handleFollowUser(person)}
                        className="!rounded-xl shrink-0"
                      >
                        {isPendingFollow ? t.profile.requestedBtn : t.messages.followToMessageBtn}
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
