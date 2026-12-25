import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Folder,
  FolderPlus,
  Plus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { VibeItem } from '../../types/vibe';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface ClipCollectionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  clip: VibeItem | null;
  isSaved: boolean;
  onToggleSave: (clip: VibeItem) => Promise<void> | void;
}

export function ClipCollectionSheet({
  isOpen,
  onClose,
  clip,
  isSaved,
  onToggleSave,
}: ClipCollectionSheetProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const {
    collections,
    savedCollectionMap,
    createCollection,
    assignPostCollection,
  } = useWorkspace();

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!clip) return null;

  const currentCollectionId = savedCollectionMap[clip.id] ?? null;

  const ensureSaved = async () => {
    if (!isSaved) {
      await onToggleSave(clip);
    }
  };

  const handleSelectCollection = async (collectionId: string | null) => {
    setAssigningId(collectionId ?? '__none__');
    setError(null);
    try {
      await ensureSaved();
      const next = currentCollectionId === collectionId ? null : collectionId;
      await assignPostCollection(clip.id, next);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się zaktualizować kolekcji.'
          : 'Could not update collection.'
      );
    } finally {
      setAssigningId(null);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setCreating(true);
    setError(null);
    try {
      await ensureSaved();
      const created = await createCollection({
        name: trimmed,
        description: '',
        visibility: 'private',
      });
      await assignPostCollection(clip.id, created.id);
      setNewName('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się utworzyć kolekcji.'
          : 'Could not create collection.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Zapisz w kolekcji' : 'Save to collection'}
      description={
        isPl
          ? 'Uporządkuj zapisane rolki w kolekcjach dostępnych na Twoim profilu.'
          : 'Organize saved reels into collections available on your profile.'
      }
      footer={
        <>
          <Button
            variant={isSaved ? 'secondary' : 'primary'}
            leftIcon={
              isSaved ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )
            }
            onClick={() => void onToggleSave(clip)}
          >
            {isSaved
              ? isPl
                ? 'Usuń z zapisanych'
                : 'Remove saved'
              : isPl
              ? 'Zapisz rolkę'
              : 'Save reel'}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t.common.close}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}

        {/* Create new collection inline */}
        <form onSubmit={handleCreateCollection} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={48}
            placeholder={
              isPl ? 'Nowa kolekcja (np. Inspiracje)' : 'New collection (e.g. Ideas)'
            }
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
          />
          <Button
            type="submit"
            size="sm"
            isLoading={creating}
            disabled={!newName.trim()}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            {isPl ? 'Dodaj' : 'Add'}
          </Button>
        </form>

        {/* Existing collections */}
        {collections.length === 0 ? (
          <div className="py-6 text-center rounded-xl border border-dashed border-[var(--vs-border)] space-y-1.5">
            <FolderPlus className="w-6 h-6 mx-auto text-[var(--vs-ink-muted)]" />
            <p className="text-xs text-[var(--vs-ink-muted)]">
              {isPl
                ? 'Nie masz jeszcze kolekcji. Utwórz pierwszą powyżej.'
                : 'No collections yet. Create your first one above.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
            {collections.map((col) => {
              const selected = currentCollectionId === col.id;
              const isBusy = assigningId === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  disabled={Boolean(assigningId)}
                  onClick={() => void handleSelectCollection(col.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                    selected
                      ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[var(--vs-ink)]'
                      : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] hover:border-[var(--vs-border-strong)] text-[var(--vs-ink)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Folder className="w-4 h-4 shrink-0 text-[var(--vs-accent)]" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold truncate">{col.name}</span>
                      <span className="block text-[11px] text-[var(--vs-ink-muted)] tabular-nums">
                        {isPl
                          ? `${col.itemsCount} ${col.itemsCount === 1 ? 'element' : col.itemsCount < 5 ? 'elementy' : 'elementów'}`
                          : `${col.itemsCount} ${col.itemsCount === 1 ? 'item' : 'items'}`}
                        {col.visibility === 'private'
                          ? isPl
                            ? ' · Prywatna'
                            : ' · Private'
                          : isPl
                          ? ' · Publiczna'
                          : ' · Public'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      selected
                        ? 'bg-[var(--vs-accent)] border-[var(--vs-accent)] text-white'
                        : 'border-[var(--vs-border-strong)]'
                    }`}
                  >
                    {selected ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : isBusy ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--vs-accent)] animate-pulse" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
