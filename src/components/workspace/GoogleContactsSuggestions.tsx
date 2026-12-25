import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Mail,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import {
  ContactProfileMatch,
  fetchGoogleContacts,
  matchContactsToProfiles,
  sendEmailViaGmail,
  WorkspaceAuthExpiredError,
  WorkspaceContact,
} from '../../services/googleWorkspace/workspaceApi';
import {
  connectGoogleWorkspace,
  subscribeWorkspaceToken,
} from '../../services/googleWorkspace/workspaceAuth';
import { UserProfile } from '../../types/vibe';
import { formatDisplayNameOnly } from '../../utils/formatters';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/FeedbackStates';
import { EmailConfirmModal, EmailConfirmRequest } from './EmailConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleContactsSuggestionsProps {
  currentUid?: string;
  currentUserName?: string;
  knownProfiles: UserProfile[];
  followingIds: Set<string>;
  pendingFollowIds: Set<string>;
  followBusyUid: string | null;
  onToggleFollow: (uid: string) => void;
  onOpenProfile: (uid: string) => void;
}

export function GoogleContactsSuggestions({
  currentUid,
  currentUserName,
  knownProfiles,
  followingIds,
  pendingFollowIds,
  followBusyUid,
  onToggleFollow,
  onOpenProfile,
}: GoogleContactsSuggestionsProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();

  const [connected, setConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [matches, setMatches] = useState<ContactProfileMatch[]>([]);
  const [unmatched, setUnmatched] = useState<WorkspaceContact[]>([]);
  const [totalContacts, setTotalContacts] = useState(0);

  const [inviteContact, setInviteContact] = useState<WorkspaceContact | null>(null);
  const [confirmReq, setConfirmReq] = useState<EmailConfirmRequest | null>(null);
  const [sendingInvite, setSendingInvite] = useState(false);

  useEffect(() => {
    return subscribeWorkspaceToken((state) => {
      setConnected(state.connected);
      setConnectedEmail(state.email);
      if (!state.connected) {
        setMatches([]);
        setUnmatched([]);
        setTotalContacts(0);
      }
    });
  }, []);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsReauth(false);
    try {
      const contacts = await fetchGoogleContacts();
      setTotalContacts(contacts.length);
      const res = matchContactsToProfiles(contacts, knownProfiles, currentUid);
      setMatches(res.matches);
      setUnmatched(res.unmatchedWithEmail.slice(0, 6));
    } catch (err) {
      if (err instanceof WorkspaceAuthExpiredError) {
        setNeedsReauth(true);
        setError(err.message);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się pobrać Kontaktów Google.'
            : 'Could not load Google Contacts.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [knownProfiles, currentUid, isPl]);

  useEffect(() => {
    if (connected) {
      void loadMatches();
    }
  }, [connected, loadMatches]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    setNeedsReauth(false);
    try {
      await connectGoogleWorkspace();
      showToast({
        variant: 'success',
        title: isPl ? 'Połączono Gmail i Kontakty Google.' : 'Connected Gmail and Google Contacts.',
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

  const openInviteModal = (contact: WorkspaceContact) => {
    const email = contact.emails[0];
    if (!email) return;
    const inviter = currentUserName || 'Twój znajomy';
    setInviteContact(contact);
    setConfirmReq({
      to: email,
      subject: isPl
        ? `${inviter} zaprasza Cię do Vibely`
        : `${inviter} invited you to Vibely`,
      previewText: isPl
        ? `Cześć ${contact.displayName}!\n\nDołącz do Vibely, aby oglądać moje rolki i posty.\n${window.location.origin}`
        : `Hi ${contact.displayName}!\n\nJoin Vibely to see my clips and vibes.\n${window.location.origin}`,
      actionLabel: isPl ? 'Wyślij zaproszenie' : 'Send invite',
    });
  };

  const handleConfirmInvite = async () => {
    if (!confirmReq || !inviteContact) return;
    setSendingInvite(true);
    try {
      await sendEmailViaGmail({
        to: confirmReq.to,
        subject: confirmReq.subject,
        text: confirmReq.previewText,
      });
      showToast({
        variant: 'success',
        title: isPl
          ? `Wysłano zaproszenie do ${inviteContact.displayName}.`
          : `Sent invitation to ${inviteContact.displayName}.`,
      });
      setConfirmReq(null);
      setInviteContact(null);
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
            ? 'Nie udało się wysłać zaproszenia.'
            : 'Could not send invitation.',
      });
    } finally {
      setSendingInvite(false);
    }
  };

  return (
    <Card padding="md" className="space-y-3 border-[#8B5CF6]/25">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B5CF6]/20 to-[#20D6C7]/20 border border-[#8B5CF6]/35 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-[#20D6C7]" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-[var(--vs-ink)]">
              {isPl ? 'Znajomi z Kontaktów Google' : 'Friends from Google Contacts'}
            </h3>
            <p className="text-[11px] text-[var(--vs-ink-muted)] leading-relaxed">
              {connected
                ? isPl
                  ? `Połączono (${connectedEmail || 'Google'}) · sprawdzono ${totalContacts} kontaktów po nazwie i nazwie z e-maila.`
                  : `Connected (${connectedEmail || 'Google'}) · checked ${totalContacts} contacts against public profiles.`
                : isPl
                ? 'Połącz Kontakty Google, aby wyszukać pasujące profile Vibely i zaprosić znajomych przez Gmail.'
                : 'Connect Google Contacts to find matching public Vibely profiles and invite friends via Gmail.'}
            </p>
          </div>
        </div>

        {connected ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadMatches()}
          >
            {isPl ? 'Odśwież' : 'Refresh'}
          </Button>
        ) : (
          <GoogleSignInButton
            label={isPl ? 'Połącz z Google' : 'Sign in with Google'}
            isLoading={connecting}
            onClick={() => void handleConnect()}
          />
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-300">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {needsReauth && (
            <GoogleSignInButton
              label={isPl ? 'Połącz ponownie' : 'Reconnect Google'}
              isLoading={connecting}
              onClick={() => void handleConnect()}
            />
          )}
        </div>
      )}

      {connected && loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      )}

      {connected && !loading && !error && matches.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
            {isPl ? `Pasujące profile (${matches.length})` : `Matching profiles (${matches.length})`}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {matches.map(({ profile, reason, contact }) => {
              const isFollowing = followingIds.has(profile.uid);
              const isPending = pendingFollowIds.has(profile.uid);
              return (
                <div
                  key={profile.uid}
                  className="p-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(profile.uid)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar
                      src={profile.avatarUrl}
                      name={profile.displayName}
                      size="sm"
                      preset={profile.avatarPreset}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                        {formatDisplayNameOnly(profile.displayName, profile.handle)}
                      </p>
                      <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                        @{profile.handle} ·{' '}
                        {reason === 'email_handle'
                          ? isPl
                            ? 'nazwa z e-maila'
                            : 'email handle match'
                          : isPl
                          ? `kontakt: ${contact.displayName}`
                          : `contact: ${contact.displayName}`}
                      </p>
                    </div>
                  </button>
                  <Button
                    size="sm"
                    variant={isFollowing || isPending ? 'secondary' : 'primary'}
                    isLoading={followBusyUid === profile.uid}
                    leftIcon={
                      isFollowing || isPending ? (
                        <UserCheck className="w-3.5 h-3.5" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => onToggleFollow(profile.uid)}
                  >
                    {isFollowing
                      ? isPl
                        ? 'Obserwujesz'
                        : 'Following'
                      : isPending
                      ? isPl
                        ? 'Wysłano'
                        : 'Requested'
                      : isPl
                      ? 'Obserwuj'
                      : 'Follow'}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {connected && !loading && !error && matches.length === 0 && (
        <p className="text-xs text-[var(--vs-ink-muted)] bg-[var(--vs-surface-subtle)] rounded-xl p-3 border border-[var(--vs-border)]">
          {isPl
            ? 'Nie znaleziono jeszcze publicznych profili Vibely pasujących do Twoich Kontaktów Google. Pamiętaj, że ze względów prywatności dopasowanie odbywa się wyłącznie po publicznej nazwie profilu i nazwie użytkownika.'
            : 'No public Vibely profiles matched your Google Contacts yet. For privacy, matching only compares against public display names and handles.'}
        </p>
      )}

      {connected && !loading && !error && unmatched.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
            {isPl ? 'Zaproś z Kontaktów przez Gmail' : 'Invite from Contacts via Gmail'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {unmatched.map((contact) => (
              <div
                key={contact.resourceName}
                className="px-3 py-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--vs-ink)] truncate">
                    {contact.displayName}
                  </p>
                  <p className="text-[10px] text-[var(--vs-ink-muted)] truncate">
                    {contact.emails[0]}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Mail className="w-3.5 h-3.5 text-[#8B5CF6]" />}
                  onClick={() => openInviteModal(contact)}
                >
                  {isPl ? 'Zaproś' : 'Invite'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <EmailConfirmModal
        request={confirmReq}
        sending={sendingInvite}
        isPl={isPl}
        onCancel={() => {
          setConfirmReq(null);
          setInviteContact(null);
        }}
        onConfirm={() => void handleConfirmInvite()}
      />
    </Card>
  );
}
