import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Eye, Film, Heart, MousePointerClick, Users } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import { profile2Api, type ProfileAnalyticsResponse } from '../../services/profile/profile2Api';

interface ProfileAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  accentHex?: string;
}

export function ProfileAnalyticsModal({
  isOpen,
  onClose,
  accentHex = '#6D4AFF',
}: ProfileAnalyticsModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<ProfileAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError('');
    profile2Api
      .getAnalytics(days)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, days]);

  const maxView = useMemo(
    () => Math.max(1, ...(data?.daily.map((d) => d.views) || [1])),
    [data]
  );

  const chartPoints = useMemo(() => {
    const list = data?.daily || [];
    if (list.length === 0) return '';
    return list
      .map((d, idx) => {
        const x = list.length === 1 ? 50 : (idx / (list.length - 1)) * 100;
        const y = 94 - (d.views / maxView) * 80;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [data, maxView]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Prywatne statystyki profilu' : 'Private Profile Analytics'}
      description={
        isPl
          ? 'Te dane są widoczne wyłącznie dla Ciebie.'
          : 'These metrics are strictly private to your account.'
      }
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex w-full justify-end">
          <Button size="sm" onClick={onClose}>
            {isPl ? 'Zamknij' : 'Close'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        {/* Range Switcher */}
        <div className="flex items-center gap-2">
          {([7, 30, 90] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setDays(r)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                days === r
                  ? 'text-white border-transparent'
                  : 'border-[var(--vs-border)] text-[var(--vs-text-secondary)] hover:bg-[var(--vs-surface-subtle)]'
              }`}
              style={days === r ? { backgroundColor: accentHex } : undefined}
            >
              {r} {isPl ? 'dni' : 'days'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[var(--vs-text-muted)]">
            {isPl ? 'Ładowanie statystyk...' : 'Loading analytics...'}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
            {error}
          </div>
        ) : data ? (
          <>
            {/* KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[var(--vs-text-muted)] mb-1">
                  <Eye className="w-3.5 h-3.5" />
                  {isPl ? 'Wyświetlenia' : 'Profile views'}
                </div>
                <p className="text-2xl font-bold text-[var(--vs-text-primary)]">
                  {data.totalViews}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[var(--vs-text-muted)] mb-1">
                  <Users className="w-3.5 h-3.5" />
                  {isPl ? 'Unikalni' : 'Unique visits'}
                </div>
                <p className="text-2xl font-bold text-[var(--vs-text-primary)]">
                  {data.uniqueVisits}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[var(--vs-text-muted)] mb-1">
                  <MousePointerClick className="w-3.5 h-3.5" />
                  {isPl ? 'Kliknięcia linków' : 'Link clicks'}
                </div>
                <p className="text-2xl font-bold text-[var(--vs-text-primary)]">
                  {data.totalLinkClicks}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[var(--vs-text-muted)] mb-1">
                  <Heart className="w-3.5 h-3.5" />
                  {isPl ? 'Interakcje' : 'Interactions'}
                </div>
                <p className="text-2xl font-bold text-[var(--vs-text-primary)]">
                  {data.totalInteractions}
                </p>
              </div>
            </div>

            {/* SVG Chart */}
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-[var(--vs-text-primary)] inline-flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" style={{ color: accentHex }} />
                  {isPl ? 'Wizyty dzienne' : 'Daily visits'}
                </span>
                <span className="text-xs text-[var(--vs-text-muted)]">
                  +{data.newFollowers} {isPl ? 'nowych obserwujących' : 'new followers'}
                </span>
              </div>
              <div className="h-44 w-full">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                  <line x1="0" y1="94" x2="100" y2="94" stroke="var(--vs-border)" strokeWidth="0.6" />
                  <line x1="0" y1="54" x2="100" y2="54" stroke="var(--vs-border)" strokeWidth="0.4" strokeDasharray="2 2" />
                  <line x1="0" y1="14" x2="100" y2="14" stroke="var(--vs-border)" strokeWidth="0.4" strokeDasharray="2 2" />
                  {chartPoints && (
                    <>
                      <polygon
                        points={`0,94 ${chartPoints} 100,94`}
                        fill={accentHex}
                        fillOpacity="0.16"
                      />
                      <polyline
                        fill="none"
                        stroke={accentHex}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartPoints}
                      />
                    </>
                  )}
                </svg>
              </div>
            </div>

            {/* Top Posts & Clips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-[var(--vs-text-primary)]">
                  {isPl ? 'Najlepsze posty' : 'Top posts'}
                </h3>
                {data.topPosts.length === 0 ? (
                  <p className="text-xs text-[var(--vs-text-muted)]">
                    {isPl ? 'Brak opublikowanych postów.' : 'No posts yet.'}
                  </p>
                ) : (
                  data.topPosts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[var(--vs-text-primary)]">{p.title}</span>
                      <span className="shrink-0 text-[var(--vs-text-muted)]">
                        {p.likesCount} ♥ · {p.commentsCount} 💬
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-[var(--vs-text-primary)] inline-flex items-center gap-1.5">
                  <Film className="w-4 h-4" />
                  {isPl ? 'Najlepsze VibeClips' : 'Top VibeClips'}
                </h3>
                {data.topClips.length === 0 ? (
                  <p className="text-xs text-[var(--vs-text-muted)]">
                    {isPl ? 'Brak rolek VibeClips.' : 'No clips yet.'}
                  </p>
                ) : (
                  data.topClips.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[var(--vs-text-primary)]">{c.title}</span>
                      <span className="shrink-0 text-[var(--vs-text-muted)]">
                        {c.viewsCount} 👁 · {c.likesCount} ♥
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
