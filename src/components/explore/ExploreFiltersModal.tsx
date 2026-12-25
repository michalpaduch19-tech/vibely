import React from 'react';
import { Hash, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  ExploreCategoryDef,
  ExploreCategoryId,
  ExploreMediaFilter,
  ExploreSortMode,
  ExploreSourceFilter,
} from '../../utils/exploreHelpers';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface ExploreFiltersModalProps {
  isOpen: boolean;
  mediaFilter: ExploreMediaFilter;
  sortMode: ExploreSortMode;
  sourceFilter: ExploreSourceFilter;
  selectedCategory: ExploreCategoryId;
  selectedTags: string[];
  availableCategories: ExploreCategoryDef[];
  availableTags: string[];
  onClose: () => void;
  onChangeMedia: (v: ExploreMediaFilter) => void;
  onChangeSort: (v: ExploreSortMode) => void;
  onChangeSource: (v: ExploreSourceFilter) => void;
  onChangeCategory: (v: ExploreCategoryId) => void;
  onToggleTag: (tag: string) => void;
  onResetAll: () => void;
  onOpenPersonalization: () => void;
}

export function ExploreFiltersModal({
  isOpen,
  mediaFilter,
  sortMode,
  sourceFilter,
  selectedCategory,
  selectedTags,
  availableCategories,
  availableTags,
  onClose,
  onChangeMedia,
  onChangeSort,
  onChangeSource,
  onChangeCategory,
  onToggleTag,
  onResetAll,
  onOpenPersonalization,
}: ExploreFiltersModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Filtry i sortowanie' : 'Filters & sorting'}
      description={
        isPl
          ? 'Dopasuj wyświetlane treści w sekcji Odkrywaj.'
          : 'Refine what appears in your Explore feed.'
      }
      maxWidthClass="md:max-w-lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={onResetAll}
          >
            {isPl ? 'Wyczyść filtry' : 'Reset filters'}
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              onClick={() => {
                onClose();
                onOpenPersonalization();
              }}
            >
              {isPl ? 'Personalizacja' : 'Personalization'}
            </Button>
            <Button size="sm" onClick={onClose}>
              {isPl ? 'Zastosuj' : 'Apply'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Content Type */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
            {isPl ? 'Rodzaj publikacji' : 'Content type'}
          </p>
          <SegmentedControl<ExploreMediaFilter>
            ariaLabel={isPl ? 'Rodzaj publikacji' : 'Content type'}
            value={mediaFilter}
            onChange={onChangeMedia}
            className="w-full"
            options={[
              { value: 'all', label: isPl ? 'Wszystkie' : 'All' },
              { value: 'post', label: isPl ? 'Posty' : 'Posts' },
              { value: 'clip', label: isPl ? 'Rolki' : 'Reels' },
            ]}
          />
        </div>

        {/* Sort */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
            {isPl ? 'Sortowanie' : 'Sort order'}
          </p>
          <SegmentedControl<ExploreSortMode>
            ariaLabel={isPl ? 'Sortowanie' : 'Sort order'}
            value={sortMode}
            onChange={onChangeSort}
            className="w-full"
            options={[
              { value: 'for_you', label: isPl ? 'Dla Ciebie' : 'For You' },
              { value: 'popular', label: isPl ? 'Popularne' : 'Popular' },
              { value: 'newest', label: isPl ? 'Najnowsze' : 'Newest' },
            ]}
          />
        </div>

        {/* Source */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
            {isPl ? 'Źródło treści' : 'Source'}
          </p>
          <SegmentedControl<ExploreSourceFilter>
            ariaLabel={isPl ? 'Źródło treści' : 'Source'}
            value={sourceFilter}
            onChange={onChangeSource}
            className="w-full"
            options={[
              { value: 'all', label: isPl ? 'Wszystkie profile' : 'All profiles' },
              { value: 'following', label: isPl ? 'Obserwowane' : 'Following only' },
            ]}
          />
        </div>

        {/* Category */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
            {isPl ? 'Kategoria' : 'Category'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {availableCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeCategory(cat.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {isPl ? cat.labelPl : cat.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hashtags */}
        {availableTags.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
              {isPl ? 'Wybrane hashtagi' : 'Selected hashtags'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {availableTags.slice(0, 14).map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleTag(tag)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border-[var(--vs-accent)]'
                        : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                    }`}
                  >
                    <Hash className="w-3 h-3" />
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
