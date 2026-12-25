import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckSquare,
  Hash,
  MessageSquare,
  RefreshCw,
  Users,
} from 'lucide-react';
import { circleApi } from '../../services/circles/circleApi';
import type { CircleAnalyticsResponse } from '../../types/circles';
import { AuroraSectionHeader, AuroraStatCard } from './CircleAuroraPrimitives';

interface CircleAnalyticsSectionProps {
  circleId: string;
  isPl: boolean;
}

export const CircleAnalyticsSection: React.FC<CircleAnalyticsSectionProps> = ({
  circleId,
  isPl,
}) => {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<CircleAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (days: 7 | 30 | 90) => {
    setLoading(true);
    setError('');
    try {
      const res = await circleApi.getAnalytics(circleId, days);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : isPl ? 'Nie udało się pobrać statystyk.' : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(range);
  }, [circleId, range]);

  const maxDayVal = Math.max(
    1,
    ...(data?.activityByDay || []).map((d) => d.posts + d.messages)
  );
  const maxChannelVal = Math.max(
    1,
    ...(data?.channelActivity || []).map((c) => c.messagesCount)
  );

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Analityka społeczności' : 'Community analytics'}
        subtitle={
          isPl
            ? 'Rzeczywiste dane agregowane z bazy dla wybranego okresu.'
            : 'Live metrics aggregated from Firestore for the selected period.'
        }
        action={
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-1">
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRange(days)}
                  className={`h-7 rounded-lg px-2.5 text-[12px] font-medium tabular-nums transition cursor-pointer ${
                    range === days
                      ? 'bg-[var(--vc-card)] text-[var(--vc-text)] shadow-sm'
                      : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {days} {isPl ? 'dni' : 'days'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void load(range)}
              disabled={loading}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] disabled:opacity-50 transition cursor-pointer"
              title={isPl ? 'Odśwież' : 'Refresh'}
              aria-label={isPl ? 'Odśwież statystyki' : 'Refresh analytics'}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {error && (
        <div className="rounded-2xl border border-[#F87171]/30 bg-[#F87171]/10 p-4 text-[13px] text-[#DC2626] dark:text-[#F87171]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-card)]"
            />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AuroraStatCard
              icon={<Users className="h-4 w-4" />}
              label={isPl ? 'Członkowie' : 'Members'}
              value={data.membersTotal}
              hint={isPl ? `+${data.newMembers} w tym okresie` : `+${data.newMembers} this period`}
            />
            <AuroraStatCard
              icon={<Activity className="h-4 w-4" />}
              label={isPl ? 'Zaangażowanie' : 'Engagement'}
              value={`${data.engagementRate}%`}
              hint={isPl ? `${data.postsInRange} postów · ${data.commentsInRange} kom.` : `${data.postsInRange} posts · ${data.commentsInRange} comments`}
            />
            <AuroraStatCard
              icon={<MessageSquare className="h-4 w-4" />}
              label={isPl ? 'Wiadomości' : 'Messages'}
              value={data.messagesInRange}
              hint={isPl ? `Ostatnie ${data.rangeDays} dni` : `Last ${data.rangeDays} days`}
            />
            <AuroraStatCard
              icon={<CheckSquare className="h-4 w-4" />}
              label={isPl ? 'Zadania' : 'Tasks'}
              value={`${data.tasksDone}/${data.tasksTotal}`}
              hint={isPl ? `${data.eventsInRange} wydarzeń` : `${data.eventsInRange} events`}
            />
          </div>

          <div className="vc-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
                  <BarChart3 className="h-4 w-4" />
                </span>
                <h3 className="text-[14px] font-semibold text-[var(--vc-text)]">
                  {isPl ? 'Aktywność dzień po dniu' : 'Daily activity'}
                </h3>
              </div>
              <div className="flex items-center gap-4 text-[12px] text-[var(--vc-text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
                  {isPl ? 'Posty' : 'Posts'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#648BFF]" />
                  {isPl ? 'Wiadomości' : 'Messages'}
                </span>
              </div>
            </div>

            {data.activityByDay.length === 0 ? (
              <p className="py-10 text-center text-[12px] text-[var(--vc-text-secondary)]">
                {isPl ? 'Brak aktywności w wybranym okresie.' : 'No activity recorded in this period.'}
              </p>
            ) : (
              <div className="mt-5 flex h-44 items-end gap-1 overflow-x-auto pb-2">
                {data.activityByDay.slice(-30).map((day) => {
                  const total = day.posts + day.messages;
                  const postsPct = Math.round((day.posts / maxDayVal) * 100);
                  const msgsPct = Math.round((day.messages / maxDayVal) * 100);
                  return (
                    <div
                      key={day.date}
                      className="group flex min-w-[14px] flex-1 flex-col items-center justify-end h-full"
                      title={`${day.date}: ${day.posts} postów, ${day.messages} wiad.`}
                    >
                      <div className="flex w-full max-w-[20px] flex-col justify-end overflow-hidden rounded-t-md bg-[var(--vc-surface-secondary)] h-full">
                        {total > 0 && (
                          <>
                            <div
                              className="w-full bg-[#8B5CF6] transition-all"
                              style={{ height: `${Math.max(postsPct, day.posts > 0 ? 4 : 0)}%` }}
                            />
                            <div
                              className="w-full bg-[#648BFF] transition-all"
                              style={{ height: `${Math.max(msgsPct, day.messages > 0 ? 4 : 0)}%` }}
                            />
                          </>
                        )}
                      </div>
                      <span className="mt-1.5 text-[10px] tabular-nums text-[var(--vc-text-secondary)]">
                        {day.date.slice(8, 10)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="vc-card p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#648BFF]/15 text-[#4C74F5] dark:text-[#648BFF]">
                  <Hash className="h-4 w-4" />
                </span>
                <h3 className="text-[14px] font-semibold text-[var(--vc-text)]">
                  {isPl ? 'Aktywność w kanałach' : 'Channel activity'}
                </h3>
              </div>
              {data.channelActivity.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[var(--vc-text-secondary)]">
                  {isPl ? 'Brak wiadomości w kanałach.' : 'No channel messages yet.'}
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.channelActivity.slice(0, 6).map((ch) => (
                    <div key={ch.channelId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[var(--vc-text)]">#{ch.channelName}</span>
                        <span className="tabular-nums text-[var(--vc-text-secondary)]">{ch.messagesCount}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--vc-surface-secondary)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#648BFF]"
                          style={{ width: `${Math.max(4, Math.round((ch.messagesCount / maxChannelVal) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="vc-card p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#059669] dark:text-[#34D399]">
                  <Calendar className="h-4 w-4" />
                </span>
                <h3 className="text-[14px] font-semibold text-[var(--vc-text)]">
                  {isPl ? 'Najpopularniejsze posty' : 'Top posts'}
                </h3>
              </div>
              {data.topPosts.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[var(--vc-text-secondary)]">
                  {isPl ? 'Brak postów do wyświetlenia.' : 'No posts to rank yet.'}
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--vc-border)]">
                  {data.topPosts.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[var(--vc-text)]">{p.title}</p>
                        <p className="text-[12px] text-[var(--vc-text-secondary)]">{p.authorName}</p>
                      </div>
                      <div className="shrink-0 text-right text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
                        {p.likesCount} {isPl ? 'polub.' : 'likes'} · {p.commentsCount} {isPl ? 'kom.' : 'comm.'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
