import React, { useMemo, useState } from 'react';
import { sanitizeSafeMediaHref } from '../../utils/safeUrl';
import {
  Download,
  FolderPlus,
  Heart,
  ImagePlus,
  Lock,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import {
  addCircleMedia,
  createCircleAlbum,
  deleteCircleMedia,
  toggleCircleMediaReaction,
  uploadCircleImageFile,
} from '../../services/circles/circleRepository';
import {
  isCircleStaffRole,
  type CircleAlbumRecord,
  type CircleMediaRecord,
  type CircleMemberRecord,
  type CircleRecord,
} from '../../types/circles';
import { AuroraSectionHeader } from './CircleAuroraPrimitives';

interface CircleAlbumSectionProps {
  circle: CircleRecord;
  albums: CircleAlbumRecord[];
  media: CircleMediaRecord[];
  currentUser: {
    uid: string;
    displayName: string;
    handle: string;
  };
  myMember: CircleMemberRecord | null;
  isPl: boolean;
  onReportMedia: (mediaId: string) => void;
}

export function CircleAlbumSection({
  circle,
  albums,
  media,
  currentUser,
  myMember,
  isPl,
  onReportMedia,
}: CircleAlbumSectionProps) {
  const { showToast } = useToast();
  const isStaff = isCircleStaffRole(myMember?.role);

  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [authorFilter, setAuthorFilter] = useState<string>('all');
  const [showNewAlbum, setShowNewAlbum] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newAlbumDesc, setNewAlbumDesc] = useState('');
  const [caption, setCaption] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);
  const [uploading, setUploading] = useState(false);

  const authors = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of media) map.set(item.authorId, item.authorName);
    return Array.from(map.entries());
  }, [media]);

  const filteredMedia = useMemo(() => {
    return media.filter((item) => {
      if (selectedAlbumId !== 'all' && item.albumId !== selectedAlbumId) return false;
      if (authorFilter !== 'all' && item.authorId !== authorFilter) return false;
      return true;
    });
  }, [media, selectedAlbumId, authorFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myMember) return;
    const targetAlbumId = selectedAlbumId !== 'all' ? selectedAlbumId : albums[0]?.id;
    if (!targetAlbumId) {
      showToast({
        title: isPl ? 'Utwórz najpierw album' : 'Create an album first',
        variant: 'warning',
      });
      return;
    }
    setUploading(true);
    try {
      const url = await uploadCircleImageFile(file, circle.id, 'albums', 420_000);
      await addCircleMedia({
        circleId: circle.id,
        albumId: targetAlbumId,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        authorHandle: currentUser.handle,
        mediaUrl: url,
        mediaType: file.type.startsWith('video/') ? 'video' : 'image',
        caption: caption.trim(),
        allowDownload,
      });
      setCaption('');
      showToast({ title: isPl ? 'Dodano do albumu' : 'Added to album', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się dodać pliku' : 'Upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    try {
      await createCircleAlbum({
        circleId: circle.id,
        name: newAlbumName.trim(),
        description: newAlbumDesc.trim(),
        createdBy: currentUser.uid,
      });
      setNewAlbumName('');
      setNewAlbumDesc('');
      setShowNewAlbum(false);
      showToast({ title: isPl ? 'Utworzono podalbum' : 'Album created', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się utworzyć albumu' : 'Could not create album',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  if (!myMember) {
    return (
      <div className="vc-card p-10 text-center">
        <Lock className="w-8 h-8 mx-auto text-[var(--vc-text-secondary)] mb-2" />
        <p className="text-[14px] text-[var(--vc-text)]">
          {isPl ? 'Wspólny album jest dostępny wyłącznie dla członków grupy.' : 'The shared album is available to group members only.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Media i albumy' : 'Media & albums'}
        count={media.length}
        subtitle={isPl ? 'Wspólna galeria zdjęć i nagrań członków społeczności.' : 'Shared gallery of community photos and videos.'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" leftIcon={<FolderPlus className="w-4 h-4" />} onClick={() => setShowNewAlbum(true)}>
              {isPl ? 'Nowy album' : 'New album'}
            </Button>
            <label className={`vc-cta-gradient min-h-[38px] px-4 rounded-xl inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition hover:opacity-95 ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
              <ImagePlus className="w-4 h-4" />
              <span>{uploading ? (isPl ? 'Wysyłanie…' : 'Uploading…') : (isPl ? 'Dodaj media' : 'Add media')}</span>
              <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => void handleUpload(e)} />
            </label>
          </div>
        }
      />

      <div className="vc-card p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            id="circle-album-caption"
            label={isPl ? 'Podpis (opcjonalny)' : 'Caption (optional)'}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={isPl ? 'Dodaj krótki opis zdjęcia…' : 'Add a short caption…'}
            maxLength={160}
          />
          <Select
            id="circle-album-author"
            label={isPl ? 'Filtruj autora' : 'Filter author'}
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            options={[
              { value: 'all', label: isPl ? 'Wszyscy autorzy' : 'All authors' },
              ...authors.map(([id, name]) => ({ value: id, label: name })),
            ]}
          />
        </div>
        <label className="flex items-center gap-2 text-[12px] font-medium text-[var(--vc-text-secondary)] cursor-pointer select-none pb-2">
          <input
            type="checkbox"
            checked={allowDownload}
            onChange={(e) => setAllowDownload(e.target.checked)}
            className="w-4 h-4 rounded accent-[var(--vc-violet)]"
          />
          <span>{isPl ? 'Zezwalaj na pobieranie' : 'Allow download'}</span>
        </label>
      </div>

      {/* Sub-album selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedAlbumId('all')}
          className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-medium whitespace-nowrap border transition cursor-pointer ${
            selectedAlbumId === 'all'
              ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
              : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)]'
          }`}
        >
          {isPl ? 'Wszystkie' : 'All'} ({media.length})
        </button>
        {albums.map((alb) => (
          <button
            key={alb.id}
            type="button"
            onClick={() => setSelectedAlbumId(alb.id)}
            className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-medium whitespace-nowrap border transition cursor-pointer ${
              selectedAlbumId === alb.id
                ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)]'
            }`}
          >
            {alb.name} ({alb.itemsCount})
          </button>
        ))}
      </div>

      {filteredMedia.length === 0 ? (
        <div className="vc-card p-10 text-center text-[13px] text-[var(--vc-text-secondary)]">
          {isPl ? 'Ten album jest jeszcze pusty.' : 'This album is empty.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMedia.map((item) => {
            const liked = Boolean(item.reactions[currentUser.uid]);
            const count = Object.keys(item.reactions).length;
            const mine = item.authorId === currentUser.uid;
            return (
              <figure key={item.id} className="vc-card vc-card-interactive group overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-black/30 overflow-hidden">
                  {item.mediaType === 'image' ? (
                    <img
                      src={item.mediaUrl}
                      alt={item.caption}
                      className="w-full h-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                    />
                  ) : (
                    <video src={item.mediaUrl} controls className="w-full h-full object-cover" />
                  )}
                </div>
                <figcaption className="p-3.5 flex flex-col gap-2">
                  {item.caption && (
                    <p className="text-[13px] text-[var(--vc-text)] line-clamp-2">{item.caption}</p>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-[var(--vc-text-secondary)] tabular-nums">
                    <span className="truncate">
                      {item.authorName} · {new Date(item.createdAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleCircleMediaReaction(
                            item.id,
                            currentUser.uid,
                            '❤️',
                            item.reactions[currentUser.uid]
                          ).catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                        }
                        className={`inline-flex items-center gap-1 cursor-pointer ${liked ? 'text-[var(--vc-danger)]' : 'hover:text-[var(--vc-text)]'}`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                        <span>{count}</span>
                      </button>
                      {item.allowDownload && sanitizeSafeMediaHref(item.mediaUrl) && (
                        <a href={sanitizeSafeMediaHref(item.mediaUrl)} download className="p-1 hover:text-[var(--vc-text)]" title={isPl ? 'Pobierz' : 'Download'}>
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {(mine || isStaff) && (
                        <button
                          type="button"
                          onClick={() =>
                            void deleteCircleMedia(item.id)
                              .then(() => showToast({ title: isPl ? 'Usunięto z albumu' : 'Removed from album', variant: 'info' }))
                              .catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                          }
                          className="p-1 text-[var(--vc-danger)] hover:opacity-80 cursor-pointer"
                          title={isPl ? 'Usuń' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!mine && (
                        <button type="button" onClick={() => onReportMedia(item.id)} className="p-1 hover:text-[var(--vc-warning)] cursor-pointer" title={isPl ? 'Zgłoś' : 'Report'}>
                          <ShieldAlert className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showNewAlbum}
        onClose={() => setShowNewAlbum(false)}
        title={isPl ? 'Nowy podalbum' : 'New album'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowNewAlbum(false)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
            <Button variant="primary" onClick={handleCreateAlbum}>{isPl ? 'Utwórz' : 'Create'}</Button>
          </div>
        }
      >
        <form onSubmit={handleCreateAlbum} className="space-y-3">
          <Input id="alb-new-name" label={isPl ? 'Nazwa albumu' : 'Album name'} value={newAlbumName} onChange={(e) => setNewAlbumName(e.target.value)} maxLength={60} />
          <Input id="alb-new-desc" label={isPl ? 'Opis' : 'Description'} value={newAlbumDesc} onChange={(e) => setNewAlbumDesc(e.target.value)} maxLength={160} />
        </form>
      </Modal>
    </div>
  );
}
