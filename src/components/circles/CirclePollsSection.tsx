import React, { useState } from 'react';
import { BarChart3, Lock, Plus, Trash2, XCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import { circleApi } from '../../services/circles/circleApi';
import {
  createCirclePoll,
  deleteCirclePoll,
  toggleCloseCirclePoll,
} from '../../services/circles/circleRepository';
import {
  isCircleAdminRole,
  isCircleStaffRole,
  type CircleMemberRecord,
  type CirclePollRecord,
  type CircleRecord,
  type CircleVoteRecord,
} from '../../types/circles';
import { AuroraSectionHeader } from './CircleAuroraPrimitives';

interface CirclePollsSectionProps {
  circle: CircleRecord;
  polls: CirclePollRecord[];
  myVotes: Record<string, CircleVoteRecord>;
  currentUser: {
    uid: string;
    displayName: string;
  };
  myMember: CircleMemberRecord | null;
  isPl: boolean;
}

export function CirclePollsSection({
  circle,
  polls,
  myVotes,
  currentUser,
  myMember,
  isPl,
}: CirclePollsSectionProps) {
  const { showToast } = useToast();
  const isStaff = isCircleStaffRole(myMember?.role);
  const isAdmin = isCircleAdminRole(myMember?.role);

  const [showCreate, setShowCreate] = useState(false);
  const [question, setQuestion] = useState('');
  const [optionsText, setOptionsText] = useState(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [votingId, setVotingId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = optionsText.map((s) => s.trim()).filter(Boolean);
    if (question.trim().length < 3 || cleaned.length < 2) {
      showToast({
        title: isPl ? 'Podaj pytanie i min. 2 opcje' : 'Enter a question and at least 2 options',
        variant: 'warning',
      });
      return;
    }
    try {
      await createCirclePoll({
        circleId: circle.id,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        question: question.trim(),
        options: cleaned,
        allowMultiple,
        anonymous,
        expiresAt: expiresAt || undefined,
      });
      setQuestion('');
      setOptionsText(['', '']);
      setExpiresAt('');
      setAllowMultiple(false);
      setAnonymous(false);
      setShowCreate(false);
      showToast({ title: isPl ? 'Utworzono ankietę' : 'Poll created', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się utworzyć ankiety' : 'Failed to create poll',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const toggleSelect = (poll: CirclePollRecord, optId: string) => {
    setSelections((prev) => {
      const current = prev[poll.id] || [];
      if (!poll.allowMultiple) {
        return { ...prev, [poll.id]: [optId] };
      }
      const next = current.includes(optId)
        ? current.filter((x) => x !== optId)
        : [...current, optId];
      return { ...prev, [poll.id]: next };
    });
  };

  const handleVote = async (poll: CirclePollRecord) => {
    const chosen = selections[poll.id] || [];
    if (chosen.length === 0) return;
    setVotingId(poll.id);
    try {
      await circleApi.votePoll(circle.id, poll.id, chosen);
      showToast({ title: isPl ? 'Głos został zapisany' : 'Vote recorded', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się oddać głosu' : 'Vote failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setVotingId(null);
    }
  };

  if (!myMember) {
    return (
      <div className="vc-card p-10 text-center">
        <Lock className="w-8 h-8 mx-auto text-[var(--vc-text-secondary)] mb-2" />
        <p className="text-[14px] text-[var(--vc-text)]">
          {isPl ? 'Ankiety grupowe są dostępne wyłącznie dla członków.' : 'Group polls are available to members only.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Ankiety' : 'Polls'}
        count={polls.length}
        subtitle={isPl ? 'Głosowania i decyzje podejmowane wspólnie z członkami.' : 'Votes and community decisions.'}
        action={
          myMember.status === 'active' ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isPl ? 'Nowa ankieta' : 'New poll'}
            </button>
          ) : undefined
        }
      />

      {polls.length === 0 ? (
        <div className="vc-card p-10 text-center text-[13px] text-[var(--vc-text-secondary)]">
          {isPl ? 'Brak aktywnych ankiet w tej społeczności.' : 'No polls in this community yet.'}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {polls.map((poll) => {
            const myVote = myVotes[poll.id];
            const isExpired = Boolean(poll.expiresAt && Date.parse(poll.expiresAt) < Date.now());
            const closed = poll.closed || isExpired;
            const totalOptVotes = Object.values(poll.counts).reduce((a, b) => a + b, 0);
            const selected = selections[poll.id] || [];
            const canManage = poll.authorId === currentUser.uid || isStaff;

            return (
              <div key={poll.id} className="vc-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-semibold text-[var(--vc-text)]">{poll.question}</h3>
                    <p className="text-[12px] text-[var(--vc-text-secondary)] mt-1 tabular-nums">
                      {poll.authorName} · {poll.totalVotes} {isPl ? 'głosujących' : 'voters'}
                      {poll.allowMultiple ? (isPl ? ' · wielokrotny' : ' · multiple') : ''}
                      {poll.anonymous ? (isPl ? ' · anonimowa' : ' · anonymous') : ''}
                      {closed ? (isPl ? ' · zamknięta' : ' · closed') : ''}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleCloseCirclePoll(poll.id, poll.closed).catch((err: Error) =>
                            showToast({ title: err.message, variant: 'error' })
                          )
                        }
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                        title={poll.closed ? (isPl ? 'Otwórz' : 'Reopen') : (isPl ? 'Zamknij' : 'Close')}
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                      {(poll.authorId === currentUser.uid || isAdmin) && (
                        <button
                          type="button"
                          onClick={() =>
                            void deleteCirclePoll(poll.id)
                              .then(() => showToast({ title: isPl ? 'Usunięto ankietę' : 'Poll deleted', variant: 'info' }))
                              .catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                          }
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                          title={isPl ? 'Usuń' : 'Delete'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const count = poll.counts[opt.id] || 0;
                    const pct = totalOptVotes > 0 ? Math.round((count / totalOptVotes) * 100) : 0;
                    const votedThis = myVote?.optionIds.includes(opt.id);
                    const isPicked = selected.includes(opt.id);
                    const showResults = Boolean(myVote) || closed;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(myVote) || closed}
                        onClick={() => toggleSelect(poll, opt.id)}
                        className={`relative w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left overflow-hidden transition cursor-pointer disabled:cursor-default ${
                          votedThis || isPicked
                            ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)]/60'
                            : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] hover:border-[var(--vc-border-strong)]'
                        }`}
                      >
                        {showResults && (
                          <span
                            className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#8B5CF6]/25 to-[#648BFF]/20 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <span className="relative flex items-center justify-between gap-2 text-[13px] font-medium text-[var(--vc-text)]">
                          <span className="truncate">{opt.label}</span>
                          {showResults && (
                            <span className="font-mono text-[12px] tabular-nums text-[var(--vs-ink-secondary)] shrink-0">
                              {pct}% ({count})
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!myVote && !closed && (
                  <div className="flex justify-end pt-1">
                    <Button
                      size="sm"
                      disabled={selected.length === 0}
                      isLoading={votingId === poll.id}
                      leftIcon={<BarChart3 className="w-3.5 h-3.5" />}
                      onClick={() => void handleVote(poll)}
                    >
                      {isPl ? 'Oddaj głos' : 'Vote'}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        title={isPl ? 'Nowa ankieta' : 'New poll'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
            <Button variant="primary" onClick={handleCreate}>{isPl ? 'Utwórz ankietę' : 'Create poll'}</Button>
          </div>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <Input id="poll-question" label={isPl ? 'Pytanie' : 'Question'} value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={160} />
          <div className="space-y-2">
            {optionsText.map((val, idx) => (
              <div key={idx} className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    id={`poll-opt-${idx}`}
                    label={`${isPl ? 'Opcja' : 'Option'} ${idx + 1}`}
                    value={val}
                    onChange={(e) => {
                      const copy = [...optionsText];
                      copy[idx] = e.target.value;
                      setOptionsText(copy);
                    }}
                    maxLength={80}
                  />
                </div>
                {optionsText.length > 2 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setOptionsText(optionsText.filter((_, i) => i !== idx))}>
                    {isPl ? 'Usuń' : 'Remove'}
                  </Button>
                )}
              </div>
            ))}
            {optionsText.length < 6 && (
              <Button type="button" variant="outline" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setOptionsText([...optionsText, ''])}>
                {isPl ? 'Dodaj opcję' : 'Add option'}
              </Button>
            )}
          </div>
          <Input id="poll-expires" label={isPl ? 'Data zakończenia (opcjonalna)' : 'End date (optional)'} type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          <div className="flex flex-wrap gap-4 pt-1 text-[12px] text-[var(--vs-ink-secondary)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={allowMultiple} onChange={(e) => setAllowMultiple(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vc-violet)]" />
              <span>{isPl ? 'Wielokrotny wybór' : 'Multiple choice'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vc-violet)]" />
              <span>{isPl ? 'Anonimowa' : 'Anonymous'}</span>
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
