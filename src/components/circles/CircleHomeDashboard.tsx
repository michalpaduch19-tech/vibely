import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Calendar,
  Compass,
  KeyRound,
  Mail,
  MessageSquare,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  type CircleEventRecord,
  type CircleInvitationRecord,
  type CircleMemberRecord,
  type CircleNotificationRecord,
  type CircleRecord,
} from '../../types/circles';
import {
  AuroraCommunityCard,
  AuroraSectionHeader,
  AuroraStatCard,
  VC_HERO_BANNER,
} from './CircleAuroraPrimitives';

interface CircleHomeDashboardProps {
  isPl: boolean;
  userName: string;
  myCircles: CircleRecord[];
  recommendedCircles: CircleRecord[];
  popularCircles: CircleRecord[];
  membershipByCircle?: Record<string, CircleMemberRecord>;
  invitations: CircleInvitationRecord[];
  notifications: CircleNotificationRecord[];
  upcomingEvents: CircleEventRecord[];
  joiningCircleId?: string | null;
  onOpenCircle: (circleId: string) => void;
  onQuickJoin?: (circleId: string) => void;
  onCreateCircle: () => void;
  onOpenDiscover: () => void;
  onOpenRedeem: () => void;
  onRedeemInvite: (code: string) => void;
}

type SectionKey = 'my' | 'invites' | 'events' | 'activity' | 'recommended' | 'popular';
const ORDER_KEY = 'vibecircle_home_order_v1';
const DEFAULT_ORDER: SectionKey[] = ['my', 'invites', 'events', 'activity', 'recommended', 'popular'];

export const CircleHomeDashboard: React.FC<CircleHomeDashboardProps> = ({
  isPl,
  userName,
  myCircles,
  recommendedCircles,
  popularCircles,
  membershipByCircle = {},
  invitations,
  notifications,
  upcomingEvents,
  joiningCircleId,
  onOpenCircle,
  onQuickJoin,
  onCreateCircle,
  onOpenDiscover,
  onOpenRedeem,
  onRedeemInvite,
}) => {
  const [customizing, setCustomizing] = useState(false);
  const [order, setOrder] = useState<SectionKey[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]') as SectionKey[];
      if (Array.isArray(saved) && saved.length === DEFAULT_ORDER.length) return saved;
    } catch {
      // ignore
    }
    return DEFAULT_ORDER;
  });

  const moveSection = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= order.length) return;
    const next = [...order];
    [next[index], next[nextIdx]] = [next[nextIdx], next[index]];
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const formattedDate = new Date().toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const labels: Record<SectionKey, string> = {
    my: isPl ? 'Moje społeczności' : 'My communities',
    invites: isPl ? 'Oczekujące zaproszenia' : 'Pending invitations',
    events: isPl ? 'Nadchodzące wydarzenia' : 'Upcoming events',
    activity: isPl ? 'Ostatnia aktywność i ogłoszenia' : 'Recent activity & announcements',
    recommended: isPl ? 'Polecane społeczności' : 'Recommended communities',
    popular: isPl ? 'Popularne teraz' : 'Popular now',
  };

  const renderSection = (key: SectionKey) => {
    if (key === 'my') {
      return (
        <section key={key} className="space-y-4">
          <AuroraSectionHeader
            title={labels.my}
            count={myCircles.length}
            subtitle={
              isPl
                ? 'Grupy i przestrzenie robocze, do których należysz.'
                : 'Groups and workspaces you belong to.'
            }
          />
          {myCircles.length === 0 ? (
            <div className="vc-card p-8 sm:p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vc-violet)]">
                <Users className="h-6 w-6" />
              </div>
              <p className="mt-3 text-[15px] font-semibold text-[var(--vc-text)]">
                {isPl ? 'Nie należysz jeszcze do żadnej społeczności' : 'No communities yet'}
              </p>
              <p className="mt-1 text-[13px] text-[var(--vc-text-secondary)] max-w-md mx-auto">
                {isPl
                  ? 'Utwórz własną przestrzeń dla zespołu lub znajomych albo odkryj aktywne społeczności w VibeCircle.'
                  : 'Create a space for your team or friends, or discover active VibeCircle communities.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onCreateCircle}
                  className="vc-cta-gradient h-10 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
                >
                  {isPl ? 'Utwórz społeczność' : 'Create community'}
                </button>
                <button
                  type="button"
                  onClick={onOpenDiscover}
                  className="h-10 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-4 text-[13px] font-medium text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
                >
                  {isPl ? 'Odkrywaj grupy' : 'Discover'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {myCircles.map((c) => (
                <AuroraCommunityCard
                  key={c.id}
                  circle={c}
                  membership={membershipByCircle[c.id]}
                  isPl={isPl}
                  onOpen={() => onOpenCircle(c.id)}
                />
              ))}
            </div>
          )}
        </section>
      );
    }

    if (key === 'invites') {
      if (invitations.length === 0) return null;
      return (
        <section key={key} className="space-y-4">
          <AuroraSectionHeader title={labels.invites} count={invitations.length} />
          <div className="grid gap-3 md:grid-cols-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="vc-card flex items-center justify-between gap-3 p-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vc-violet)]">
                    <Mail className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">
                      {inv.circleName || (isPl ? 'Zaproszenie do społeczności' : 'Community invitation')}
                    </p>
                    <p className="font-mono text-[12px] tracking-wider text-[var(--vc-text-secondary)]">{inv.code}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRedeemInvite(inv.code)}
                  className="h-9 shrink-0 rounded-xl bg-[var(--vc-violet)] px-4 text-[12px] font-semibold text-white hover:bg-[var(--vs-accent-hover)] transition cursor-pointer"
                >
                  {isPl ? 'Dołącz' : 'Accept'}
                </button>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === 'events') {
      return (
        <section key={key} className="space-y-4">
          <AuroraSectionHeader
            title={labels.events}
            count={upcomingEvents.length}
          />
          {upcomingEvents.length === 0 ? (
            <div className="vc-card p-5 flex items-center gap-3 text-[13px] text-[var(--vc-text-secondary)]">
              <Calendar className="h-4 w-4 shrink-0 text-[var(--vs-accent-ink)]" />
              <span>
                {isPl ? 'Brak nadchodzących wydarzeń w Twoich społecznościach.' : 'No upcoming events yet.'}
              </span>
            </div>
          ) : (
            <div className="vc-card overflow-hidden divide-y divide-[var(--vc-border)]">
              {upcomingEvents.slice(0, 4).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onOpenCircle(ev.circleId)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-[var(--vs-surface-hover)]/50 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] tabular-nums">
                      <span className="text-[10px] font-semibold uppercase text-[var(--vs-accent-ink)] leading-none">
                        {ev.startsAt.slice(5, 7)}
                      </span>
                      <span className="text-[15px] font-bold text-[var(--vc-text)] leading-tight">
                        {ev.startsAt.slice(8, 10)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">{ev.title}</p>
                      <p className="text-[12px] text-[var(--vc-text-secondary)] tabular-nums truncate">
                        {ev.startsAt.slice(11, 16)}
                        {ev.locationText ? ` · ${ev.locationText}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[12px] font-medium tabular-nums text-[var(--vc-text-secondary)]">
                    {ev.goingCount} {isPl ? 'weźmie udział' : 'going'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (key === 'activity') {
      return (
        <section key={key} className="space-y-4">
          <AuroraSectionHeader
            title={labels.activity}
            count={notifications.length}
          />
          {notifications.length === 0 ? (
            <div className="vc-card p-5 flex items-center gap-3 text-[13px] text-[var(--vc-text-secondary)]">
              <Bell className="h-4 w-4 shrink-0 text-[var(--vs-accent-ink)]" />
              <span>{isPl ? 'Brak nowej aktywności.' : 'No recent activity.'}</span>
            </div>
          ) : (
            <div className="vc-card overflow-hidden divide-y divide-[var(--vc-border)]">
              {notifications.slice(0, 5).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onOpenCircle(n.circleId)}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-[var(--vs-surface-hover)]/50 transition cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !n.read ? 'bg-[var(--vc-violet)]' : 'bg-[var(--vc-border-strong)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--vc-text)]">{n.title}</p>
                      {n.preview && (
                        <p className="mt-0.5 truncate text-[12px] text-[var(--vc-text-secondary)]">
                          {n.preview}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--vc-text-secondary)]">
                    {n.createdAt.slice(5, 10)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      );
    }

    const list = key === 'recommended' ? recommendedCircles : popularCircles;
    if (list.length === 0) return null;
    return (
      <section key={key} className="space-y-4">
        <AuroraSectionHeader
          title={labels[key]}
          action={
            <button
              type="button"
              onClick={onOpenDiscover}
              className="text-[13px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
            >
              {isPl ? 'Zobacz wszystkie' : 'See all'}
            </button>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.slice(0, 3).map((c) => (
            <AuroraCommunityCard
              key={c.id}
              circle={c}
              membership={membershipByCircle[c.id]}
              isPl={isPl}
              joining={joiningCircleId === c.id}
              onOpen={() => onOpenCircle(c.id)}
              onQuickJoin={onQuickJoin ? () => onQuickJoin(c.id) : undefined}
            />
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-7 vc-tab-fade">
      {/* Aurora Welcome Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[var(--vc-border)] bg-[#0B0D14]">
        <img
          src={VC_HERO_BANNER}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D14]/92 via-[#0B0D14]/72 to-[#0B0D14]/35" />

        <div className="relative p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[12px] font-medium capitalize text-[#A78BFA]">
                {formattedDate}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
                {isPl ? `Witaj z powrotem, ${userName}` : `Welcome back, ${userName}`}
              </h1>
              <p className="text-[14px] text-[#CBD5E1] leading-relaxed">
                {isPl
                  ? 'Twoje społeczności, kanały, wydarzenia, zadania i dyskusje w jednej uporządkowanej przestrzeni.'
                  : 'Your communities, channels, events, tasks, and discussions in one focused workspace.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-[12px] font-medium text-[#F8FAFC] backdrop-blur-sm hover:bg-white/15 transition cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {isPl ? 'Układ' : 'Layout'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCreateCircle}
              className="vc-cta-gradient inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {isPl ? 'Nowa społeczność' : 'New community'}
            </button>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-[13px] font-medium text-[#F8FAFC] backdrop-blur-sm hover:bg-white/15 transition cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              {isPl ? 'Odkrywaj' : 'Discover'}
            </button>
            <button
              type="button"
              onClick={onOpenRedeem}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-[13px] font-medium text-[#F8FAFC] backdrop-blur-sm hover:bg-white/15 transition cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              {isPl ? 'Użyj kodu' : 'Redeem code'}
            </button>
            {myCircles.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenCircle(myCircles[0].id)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-[13px] font-medium text-[#F8FAFC] backdrop-blur-sm hover:bg-white/15 transition cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                {isPl ? 'Ostatni czat' : 'Recent chat'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <AuroraStatCard
          label={isPl ? 'Moje społeczności' : 'My communities'}
          value={myCircles.length}
          hint={isPl ? 'Aktywne członkostwa' : 'Active memberships'}
          icon={<Users className="h-4 w-4" />}
        />
        <AuroraStatCard
          label={isPl ? 'Nadchodzące wydarzenia' : 'Upcoming events'}
          value={upcomingEvents.length}
          hint={isPl ? 'Zaplanowane spotkania' : 'Scheduled meetups'}
          icon={<Calendar className="h-4 w-4" />}
        />
        <AuroraStatCard
          label={isPl ? 'Nowa aktywność' : 'Unread activity'}
          value={unreadCount}
          hint={isPl ? 'Nieprzeczytane alerty' : 'Unread notifications'}
          icon={<Bell className="h-4 w-4" />}
        />
        <AuroraStatCard
          label={isPl ? 'Polecane' : 'Recommended'}
          value={recommendedCircles.length}
          hint={isPl ? 'Otwarte do odkrycia' : 'Open to discover'}
          icon={<Sparkles className="h-4 w-4" />}
        />
      </div>

      {customizing && (
        <div className="vc-card p-4 space-y-2.5">
          <p className="text-[13px] font-semibold text-[var(--vc-text)]">
            {isPl ? 'Kolejność sekcji na ekranie głównym' : 'Reorder dashboard sections'}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {order.map((key, idx) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px]"
              >
                <span className="font-medium text-[var(--vc-text)]">{labels[key]}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    aria-label={isPl ? 'Przesuń w górę' : 'Move up'}
                    className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    aria-label={isPl ? 'Przesuń w dół' : 'Move down'}
                    className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {order.map((key) => renderSection(key))}
    </div>
  );
};
