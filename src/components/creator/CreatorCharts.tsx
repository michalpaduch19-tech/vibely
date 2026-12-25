import React, { useMemo, useState } from 'react';
import { BarChart3, Clock, PieChart } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  AudienceHeatmapData,
  CreatorTimelinePoint,
} from '../../utils/creatorDashboard';
import { Card } from '../ui/Card';

export type TimelineMetricKey = 'views' | 'interactions' | 'newFollowers' | 'publications';

interface CreatorTimelineChartProps {
  points: CreatorTimelinePoint[];
  comparePrevious: boolean;
  maskNumbers: boolean;
  showViewsSeries?: boolean;
  title?: string;
  subtitle?: string;
  defaultMetric?: TimelineMetricKey;
}

const METRIC_STYLE: Record<
  TimelineMetricKey,
  { stroke: string; fill: string; prevStroke: string; dot: string }
> = {
  views: {
    stroke: '#38BDF8',
    fill: 'rgba(56, 189, 248, 0.16)',
    prevStroke: 'rgba(56, 189, 248, 0.42)',
    dot: 'bg-[#38BDF8]',
  },
  interactions: {
    stroke: '#34D399',
    fill: 'rgba(52, 211, 153, 0.16)',
    prevStroke: 'rgba(52, 211, 153, 0.42)',
    dot: 'bg-[#34D399]',
  },
  newFollowers: {
    stroke: '#A78BFA',
    fill: 'rgba(167, 139, 250, 0.18)',
    prevStroke: 'rgba(167, 139, 250, 0.42)',
    dot: 'bg-[#A78BFA]',
  },
  publications: {
    stroke: '#8B5CF6',
    fill: 'rgba(139, 92, 246, 0.18)',
    prevStroke: 'rgba(139, 92, 246, 0.42)',
    dot: 'bg-[#8B5CF6]',
  },
};

export function CreatorTimelineChart({
  points,
  comparePrevious,
  maskNumbers,
  showViewsSeries = true,
  title,
  subtitle,
  defaultMetric = 'views',
}: CreatorTimelineChartProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const [metric, setMetric] = useState<TimelineMetricKey>(
    !showViewsSeries && defaultMetric === 'views' ? 'interactions' : defaultMetric
  );
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const availableMetrics: Array<{ key: TimelineMetricKey; label: string }> = [
    ...(showViewsSeries
      ? [{ key: 'views' as const, label: isPl ? 'Wyświetlenia' : 'Views' }]
      : []),
    { key: 'interactions', label: isPl ? 'Interakcje' : 'Interactions' },
    { key: 'newFollowers', label: isPl ? 'Nowi obserwujący' : 'New followers' },
    { key: 'publications', label: isPl ? 'Publikacje' : 'Publications' },
  ];

  const effectiveMetric =
    !showViewsSeries && metric === 'views' ? 'interactions' : metric;
  const style = METRIC_STYLE[effectiveMetric];

  const getValue = (pt: CreatorTimelinePoint) => pt[effectiveMetric];
  const getPrevValue = (pt: CreatorTimelinePoint): number | null => {
    if (!comparePrevious) return null;
    if (effectiveMetric === 'views' && typeof pt.prevViews === 'number') return pt.prevViews;
    if (effectiveMetric === 'interactions' && typeof pt.prevInteractions === 'number') {
      return pt.prevInteractions;
    }
    return null;
  };

  const maxVal = useMemo(() => {
    let peak = 1;
    points.forEach((pt) => {
      peak = Math.max(peak, getValue(pt));
      const pv = getPrevValue(pt);
      if (pv !== null) peak = Math.max(peak, pv);
    });
    return peak;
  }, [points, effectiveMetric, comparePrevious]);

  const width = 680;
  const height = 200;
  const padX = 20;
  const padTop = 18;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const coords = useMemo(() => {
    if (points.length === 0) return [];
    return points.map((pt, i) => {
      const x =
        points.length === 1
          ? padX + innerW / 2
          : padX + (i / (points.length - 1)) * innerW;
      const val = getValue(pt);
      const y = padTop + innerH - (val / maxVal) * innerH;
      const prev = getPrevValue(pt);
      const prevY =
        prev !== null ? padTop + innerH - (prev / maxVal) * innerH : null;
      return { x, y, prevY, val, prev, pt, i };
    });
  }, [points, effectiveMetric, comparePrevious, maxVal]);

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padTop + innerH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';
  const prevPath = coords
    .filter((c) => c.prevY !== null)
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.prevY!.toFixed(1)}`)
    .join(' ');

  const hovered =
    activeIdx !== null && coords[activeIdx]
      ? coords[activeIdx]
      : coords[coords.length - 1] ?? null;
  const fmt = (val: number) => (maskNumbers ? '•••' : val.toLocaleString(isPl ? 'pl-PL' : 'en-US'));

  const hasAnyNonZero = points.some((p) => getValue(p) > 0);

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
            <span>{title || (isPl ? 'Trend w czasie' : 'Performance over time')}</span>
          </h2>
          <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
            {subtitle ||
              (isPl
                ? 'Kliknij lub najedź na wykres, aby zobaczyć wartości dla wybranego dnia lub miesiąca.'
                : 'Hover or tap the chart to inspect values for each period bucket.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {availableMetrics.map((m) => {
            const active = effectiveMetric === m.key;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={active}
                onClick={() => setMetric(m.key)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--vs-surface)] text-[var(--vs-ink)] border-[var(--vs-border-strong)]'
                    : 'bg-transparent text-[var(--vs-ink-muted)] border-transparent hover:text-[var(--vs-ink)]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${METRIC_STYLE[m.key].dot}`} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--vs-ink-muted)] border-t border-[var(--vs-border)]">
          {isPl
            ? 'Brak danych w wybranym zakresie dat.'
            : 'No data recorded in the selected date range.'}
        </div>
      ) : (
        <div className="space-y-3">
          {hovered && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs">
              <span className="font-medium text-[var(--vs-ink)]">{hovered.pt.label}</span>
              <div className="flex flex-wrap items-center gap-3 font-mono-tabular tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--vs-ink)]">
                  <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                  <strong>{fmt(hovered.val)}</strong>
                </span>
                {comparePrevious && hovered.prev !== null && (
                  <span className="text-[var(--vs-ink-muted)]">
                    {isPl ? 'Poprzedni okres:' : 'Previous:'}{' '}
                    <strong>{fmt(hovered.prev)}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-52 min-w-[320px]"
              role="img"
              aria-label={title || (isPl ? 'Wykres wyników twórcy' : 'Creator performance chart')}
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const gy = padTop + innerH * t;
                return (
                  <line
                    key={t}
                    x1={padX}
                    y1={gy}
                    x2={width - padX}
                    y2={gy}
                    stroke="currentColor"
                    className="text-[var(--vs-border)]"
                    strokeDasharray={t === 1 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                );
              })}

              {/* Previous period dashed line */}
              {comparePrevious && prevPath && (
                <path
                  d={prevPath}
                  fill="none"
                  stroke={style.prevStroke}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              )}

              {/* Area fill */}
              {areaPath && hasAnyNonZero && (
                <path d={areaPath} fill={style.fill} />
              )}

              {/* Primary line */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive points */}
              {coords.map((c) => {
                const isActive = hovered?.i === c.i;
                const showLabel =
                  coords.length <= 8 ||
                  c.i === 0 ||
                  c.i === coords.length - 1 ||
                  c.i % Math.ceil(coords.length / 6) === 0;
                return (
                  <g
                    key={c.pt.key}
                    onMouseEnter={() => setActiveIdx(c.i)}
                    onClick={() => setActiveIdx(c.i)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={c.x - 16}
                      y={padTop}
                      width={32}
                      height={innerH + padBottom}
                      fill="transparent"
                    />
                    {isActive && (
                      <line
                        x1={c.x}
                        y1={padTop}
                        x2={c.x}
                        y2={padTop + innerH}
                        stroke={style.stroke}
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                    )}
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 5 : 3}
                      fill={style.stroke}
                      stroke="var(--vs-surface)"
                      strokeWidth={2}
                    />
                    {showLabel && (
                      <text
                        x={c.x}
                        y={height - 6}
                        textAnchor="middle"
                        className="fill-[var(--vs-ink-muted)] text-[10px] font-mono-tabular"
                      >
                        {c.pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          {!hasAnyNonZero && (
            <p className="text-[11px] text-[var(--vs-ink-muted)] text-center">
              {isPl
                ? 'Brak zarejestrowanych zdarzeń dla wybranej metryki w tym okresie.'
                : 'No recorded events for this metric in the selected window.'}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

interface CreatorTypeBreakdownProps {
  posts: number;
  clips: number;
  moments: number;
  drafts: number;
  pollCount: number;
  pollVotes: number;
  maskNumbers: boolean;
}

export function CreatorFormatBreakdown({
  posts,
  clips,
  moments,
  drafts,
  pollCount,
  pollVotes,
  maskNumbers,
}: CreatorTypeBreakdownProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const total = posts + clips + moments + drafts;
  const fmt = (val: number) => (maskNumbers ? '•••' : String(val));

  const rows = [
    { key: 'post', label: isPl ? 'Posty' : 'Posts', count: posts, color: 'bg-[#6D4AFF]' },
    { key: 'clip', label: isPl ? 'Rolki' : 'Reels', count: clips, color: 'bg-[#38BDF8]' },
    { key: 'moment', label: isPl ? 'Relacje' : 'Stories', count: moments, color: 'bg-[#34D399]' },
    { key: 'draft', label: isPl ? 'Wersje robocze' : 'Drafts', count: drafts, color: 'bg-[#94A3B8]' },
  ];

  return (
    <Card padding="lg" className="space-y-4 h-full flex flex-col justify-between">
      <div className="space-y-0.5">
        <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
          <PieChart className="w-4 h-4 text-[#6EE7B7] shrink-0" />
          <span>{isPl ? 'Struktura treści' : 'Content mix'}</span>
        </h2>
        <p className="text-xs text-[var(--vs-ink-muted)]">
          {isPl
            ? 'Podział Twoich publikacji według formatu w wybranym okresie.'
            : 'Breakdown of your publications by format in this range.'}
        </p>
      </div>

      {total === 0 ? (
        <div className="py-10 text-center text-xs text-[var(--vs-ink-muted)] border-t border-[var(--vs-border)]">
          {isPl ? 'Brak treści do porównania.' : 'No content to break down.'}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            return (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--vs-ink)]">{row.label}</span>
                  <span className="font-mono-tabular text-[var(--vs-ink-secondary)]">
                    {fmt(row.count)}{' '}
                    <span className="text-[var(--vs-ink-muted)]">
                      ({maskNumbers ? '••' : pct}%)
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--vs-surface-subtle)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all duration-300`}
                    style={{ width: `${row.count > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}

          {pollCount > 0 && (
            <p className="pt-3 border-t border-[var(--vs-border)] text-xs text-[var(--vs-ink-secondary)] font-mono-tabular">
              {isPl
                ? `Ankiety w rolkach: ${fmt(pollCount)} · Łącznie głosów: ${fmt(pollVotes)}`
                : `Reel polls: ${fmt(pollCount)} · Total votes: ${fmt(pollVotes)}`}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

interface CreatorActivityHeatmapProps {
  heatmap: AudienceHeatmapData;
  maskNumbers: boolean;
}

const DAY_LABELS_PL = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
const DAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BLOCK_LABELS = ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24'];

export function CreatorActivityHeatmap({
  heatmap,
  maskNumbers,
}: CreatorActivityHeatmapProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const dayLabels = isPl ? DAY_LABELS_PL : DAY_LABELS_EN;

  const getCellBg = (count: number) => {
    if (count <= 0 || heatmap.maxCell <= 0) return 'bg-[var(--vs-surface-subtle)]';
    const ratio = count / heatmap.maxCell;
    if (ratio < 0.25) return 'bg-[#6D4AFF]/25';
    if (ratio < 0.5) return 'bg-[#6D4AFF]/45';
    if (ratio < 0.75) return 'bg-[#6D4AFF]/70';
    return 'bg-[#6EE7B7]/85';
  };

  return (
    <Card padding="lg" className="space-y-4">
      <div className="space-y-0.5">
        <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
          <span>
            {isPl ? 'Aktywność odbiorców (dni i godziny)' : 'Audience activity (days & hours)'}
          </span>
        </h2>
        <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
          {isPl
            ? 'Zagregowane na podstawie prawdziwych interakcji i obserwowań — bez danych osobowych.'
            : 'Aggregated strictly from real interaction and follow events — no personal data exposed.'}
        </p>
      </div>

      {!heatmap.hasSufficientData ? (
        <div className="rounded-xl border border-dashed border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 p-6 text-center space-y-1">
          <p className="text-sm font-medium text-[var(--vs-ink)]">
            {isPl ? 'Za mało danych do utworzenia mapy aktywności' : 'Not enough data yet'}
          </p>
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {isPl
              ? 'Potrzebnych jest co najmniej 5 rzeczywistych zdarzeń (polubień, komentarzy, obserwowań), aby pokazać wzorzec aktywności.'
              : 'At least 5 real interaction or follow events are required to display activity patterns.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[360px] space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5 text-[10px] text-[var(--vs-ink-muted)] font-mono-tabular">
              <span />
              {BLOCK_LABELS.map((b) => (
                <span key={b} className="text-center">
                  {b}
                </span>
              ))}
            </div>
            {heatmap.matrix.map((row, dayIdx) => (
              <div key={dayIdx} className="grid grid-cols-7 gap-1.5 items-center">
                <span className="text-xs font-medium text-[var(--vs-ink-secondary)]">
                  {dayLabels[dayIdx]}
                </span>
                {row.map((val, blockIdx) => (
                  <div
                    key={blockIdx}
                    title={`${dayLabels[dayIdx]} ${BLOCK_LABELS[blockIdx]}: ${maskNumbers ? '••' : val}`}
                    className={`h-8 rounded-lg border border-[var(--vs-border)] flex items-center justify-center text-[11px] font-mono-tabular transition-colors ${getCellBg(
                      val
                    )} ${val > 0 ? 'text-[var(--vs-ink)] font-semibold' : 'text-[var(--vs-ink-muted)]'}`}
                  >
                    {val > 0 ? (maskNumbers ? '•' : val) : ''}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
