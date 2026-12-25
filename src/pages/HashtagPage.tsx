import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ArrowLeft, Hash, Plus, RefreshCw, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorState, VibeCardSkeleton } from '../components/ui/FeedbackStates';
import { Input } from '../components/ui/FormControls';
import { VibeCard } from '../components/vibe/VibeCard';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { recordSearchInterest } from '../services/recommendations/watchHistory';
import { VibeItem } from '../types/vibe';
import { normalizeHashtag } from '../utils/hashtags';

const SUGGESTED_TAGS = ['chill', 'ambient', 'photo', 'minimal', 'sketch', 'creative', 'night'];

export function HashtagPage() {
  const { currentSearch, navigate, navigateToPath } = useRouter();
  const { t, format } = useLanguage();
  const { firebaseUser, fetchHashtagPosts, openComposerWithPreset } = useWorkspace();

  const activeTag = useMemo(() => {
    const params = new URLSearchParams(currentSearch);
    return normalizeHashtag(params.get('tag') || '');
  }, [currentSearch]);

  const [tagInput, setTagInput] = useState(activeTag ? `#${activeTag}` : '');
  const [items, setItems] = useState<VibeItem[]>([]);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTagInput(activeTag ? `#${activeTag}` : '');
    if (activeTag) {
      recordSearchInterest(firebaseUser?.uid, `#${activeTag}`, 1.25);
    }
  }, [activeTag, firebaseUser?.uid]);

  const loadTagFeed = useCallback(async () => {
    if (!activeTag) {
      setItems([]);
      setNextCursor(null);
      setHasMore(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHashtagPosts({ tag: activeTag, pageSize: 10 });
      setItems(res.items);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.workspaceLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [activeTag, fetchHashtagPosts, t.errors.workspaceLoadFailed]);

  useEffect(() => {
    void loadTagFeed();
  }, [loadTagFeed]);

  const handleLoadMore = async () => {
    if (!activeTag || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchHashtagPosts({
        tag: activeTag,
        pageSize: 10,
        cursor: nextCursor,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const extra = res.items.filter((p) => !seen.has(p.id));
        return [...prev, ...extra];
      });
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.workspaceLoadFailed);
    } finally {
      setLoadingMore(false);
    }
  };

  const openTag = (raw: string) => {
    const clean = normalizeHashtag(raw);
    if (!clean) return;
    navigateToPath(`/hashtag?tag=${encodeURIComponent(clean)}`);
  };

  const handleTagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openTag(tagInput);
  };

  const relatedTags = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      item.hashtags.forEach((tag) => {
        const clean = normalizeHashtag(tag);
        if (clean && clean !== activeTag) {
          counts.set(clean, (counts.get(clean) ?? 0) + 1);
        }
      });
    });
    const dynamicTags = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag)
      .slice(0, 6);
    if (dynamicTags.length >= 4) return dynamicTags;
    const merged = [...dynamicTags];
    for (const fallbackTag of SUGGESTED_TAGS) {
      if (fallbackTag !== activeTag && !merged.includes(fallbackTag)) {
        merged.push(fallbackTag);
      }
      if (merged.length >= 6) break;
    }
    return merged;
  }, [activeTag, items]);

  return (
    <div className="space-y-6">
      {/* Header & Tag Switcher */}
      <Card tone="elevated" padding="md" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--vs-accent-ink)]">
              <Hash className="w-4 h-4" />
              <span>{t.hashtag.title}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vs-ink)] break-all">
              {activeTag ? `#${activeTag}` : '#vibely'}
            </h1>
            <p className="text-sm text-[var(--vs-ink-secondary)]">
              {activeTag
                ? format(t.hashtag.subtitle, { tag: activeTag })
                : t.nav.routes.home.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('home')}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {t.hashtag.backHomeBtn}
            </Button>
            {activeTag && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  openComposerWithPreset({
                    hashtags: [activeTag],
                    content: `#${activeTag} `,
                  });
                }}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                {format(t.hashtag.createBtn, { tag: activeTag })}
              </Button>
            )}
          </div>
        </div>

        <form onSubmit={handleTagSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <Input
              id="hashtag-search-input"
              label=""
              aria-label={t.hashtag.title}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder={t.hashtag.inputPlaceholder}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="md" disabled={!normalizeHashtag(tagInput)}>
              {t.hashtag.searchBtn}
            </Button>
            {activeTag && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => void loadTagFeed()}
                disabled={loading}
                aria-label={t.common.refresh}
                leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              >
                {t.common.refresh}
              </Button>
            )}
          </div>
        </form>

        <div className="space-y-2 pt-1 border-t border-[var(--vs-border)]/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vs-ink-muted)]">
              {t.hashtag.relatedTagsTitle}
            </span>
            {activeTag && !loading && !error && (
              <span className="text-xs font-mono-tabular text-[var(--vs-ink-secondary)]">
                {format(t.hashtag.postsFound, {
                  tag: activeTag,
                  count: String(items.length),
                })}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {relatedTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => openTag(tag)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent-ink)] hover:border-[var(--vs-accent)]/40 transition-colors cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Results Stream */}
      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label={t.home.loadingStreamAria}>
          <VibeCardSkeleton />
          <VibeCardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title={t.errors.workspaceLoadFailed}
          message={error}
          onRetry={() => void loadTagFeed()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Hash className="w-6 h-6" />}
          title={format(t.hashtag.emptyTitle, { tag: activeTag || 'vibely' })}
          description={format(t.hashtag.emptyDesc, { tag: activeTag || 'vibely' })}
          actionLabel={
            activeTag
              ? format(t.hashtag.createBtn, { tag: activeTag })
              : t.hashtag.backHomeBtn
          }
          onAction={() => {
            if (activeTag) {
              openComposerWithPreset({
                hashtags: [activeTag],
                content: `#${activeTag} `,
              });
            } else {
              navigate('home');
            }
          }}
          secondaryActionLabel={activeTag ? t.hashtag.backHomeBtn : undefined}
          onSecondaryAction={activeTag ? () => navigate('home') : undefined}
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <VibeCard
              key={item.id}
              item={item}
              onHashtagClick={(tag) => openTag(tag)}
            />
          ))}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="md"
                isLoading={loadingMore}
                onClick={() => void handleLoadMore()}
              >
                {loadingMore ? t.hashtag.loadingMore : t.hashtag.loadMoreBtn}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
