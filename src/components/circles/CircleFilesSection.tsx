import React, { useMemo, useState } from 'react';
import {
  Archive,
  Download,
  Eye,
  File as FileIcon,
  FileImage,
  FileText,
  Film,
  Folder,
  Grid2X2,
  List,
  Music,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createCircleFileRecord,
  deleteCircleFileRecord,
  incrementCircleFileDownload,
  uploadCircleFileBinary,
  validateCircleFile,
} from '../../services/circles/circle2Repository';
import type { CircleFileCategory, CircleFileRecord } from '../../types/circles';
import { AuroraSectionHeader } from './CircleAuroraPrimitives';

interface CircleFilesSectionProps {
  circleId: string;
  currentUid: string;
  currentUserName: string;
  isStaff: boolean;
  files: CircleFileRecord[];
  isPl: boolean;
  onToast: (message: string, tone?: 'ok' | 'err') => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function categoryMeta(cat: CircleFileCategory) {
  if (cat === 'image') return { icon: <FileImage className="h-5 w-5 text-[#A78BFA]" />, tile: 'bg-[#8B5CF6]/12' };
  if (cat === 'video') return { icon: <Film className="h-5 w-5 text-[#648BFF]" />, tile: 'bg-[#648BFF]/12' };
  if (cat === 'audio') return { icon: <Music className="h-5 w-5 text-[#34D399]" />, tile: 'bg-[#34D399]/12' };
  if (cat === 'document') return { icon: <FileText className="h-5 w-5 text-[#FBBF24]" />, tile: 'bg-[#FBBF24]/12' };
  if (cat === 'archive') return { icon: <Archive className="h-5 w-5 text-[#F87171]" />, tile: 'bg-[#F87171]/12' };
  return { icon: <FileIcon className="h-5 w-5 text-[var(--vc-text-secondary)]" />, tile: 'bg-[var(--vc-surface-secondary)]' };
}

export const CircleFilesSection: React.FC<CircleFilesSectionProps> = ({
  circleId,
  currentUid,
  currentUserName,
  isStaff,
  files,
  isPl,
  onToast,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('all');
  const [catFilter, setCatFilter] = useState<'all' | CircleFileCategory>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'size' | 'downloads'>('newest');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<CircleFileRecord | null>(null);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [folder, setFolder] = useState('Ogólne');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'all' | 'staff'>('all');
  const [uploading, setUploading] = useState(false);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = files.filter((f) => {
      if (f.visibility === 'staff' && !isStaff) return false;
      if (folderFilter !== 'all' && f.folder !== folderFilter) return false;
      if (catFilter !== 'all' && f.category !== catFilter) return false;
      if (q && !`${f.name} ${f.description} ${f.folder} ${f.uploaderName}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'downloads') return b.downloadsCount - a.downloadsCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [files, isStaff, folderFilter, catFilter, search, sortBy]);

  const folders = useMemo(
    () => Array.from(new Set(files.filter((f) => f.visibility !== 'staff' || isStaff).map((f) => f.folder))).sort(),
    [files, isStaff]
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) return;
    const err = validateCircleFile(pendingFile);
    if (err) {
      onToast(err, 'err');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadCircleFileBinary(pendingFile, circleId, 'files');
      await createCircleFileRecord({
        circleId,
        folder: folder.trim() || 'Ogólne',
        name: pendingFile.name,
        description,
        mimeType: pendingFile.type || 'application/octet-stream',
        sizeBytes: pendingFile.size,
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        visibility: isStaff ? visibility : 'all',
        uploaderId: currentUid,
        uploaderName: currentUserName,
      });
      setPendingFile(null);
      setDescription('');
      setUploadOpen(false);
      onToast(isPl ? 'Plik został przesłany.' : 'File uploaded.');
    } catch (uploadErr) {
      onToast(uploadErr instanceof Error ? uploadErr.message : isPl ? 'Nie udało się przesłać pliku.' : 'Upload failed.', 'err');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = (file: CircleFileRecord) => {
    void incrementCircleFileDownload(file.id);
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    a.target = '_blank';
    a.rel = 'noreferrer';
    a.click();
  };

  const handleDelete = async (file: CircleFileRecord) => {
    try {
      await deleteCircleFileRecord(file.id);
      if (previewFile?.id === file.id) setPreviewFile(null);
      onToast(isPl ? 'Plik usunięty.' : 'File deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Nie udało się usunąć pliku.' : 'Delete failed.', 'err');
    }
  };

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Pliki i dokumenty' : 'Files & documents'}
        count={visibleFiles.length}
        subtitle={isPl ? 'Limit 25 MB na plik · Podgląd, foldery i historia wersji' : '25 MB max per file · Previews, folders, and version history'}
        action={
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {isPl ? 'Prześlij plik' : 'Upload file'}
          </button>
        }
      />

      {folders.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFolderFilter('all')}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium cursor-pointer transition ${
              folderFilter === 'all'
                ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)]'
            }`}
          >
            <Folder className="h-3.5 w-3.5" />
            {isPl ? 'Wszystkie foldery' : 'All folders'}
          </button>
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolderFilter(f)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium cursor-pointer transition ${
                folderFilter === f
                  ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)]'
              }`}
            >
              <Folder className="h-3.5 w-3.5" />
              {f}
            </button>
          ))}
        </div>
      )}

      <div className="vc-card p-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vc-text-secondary)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isPl ? 'Szukaj plików...' : 'Search files...'}
            className="h-9 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] pl-9 pr-3 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | CircleFileCategory)}
          className="h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]"
        >
          <option value="all">{isPl ? 'Wszystkie typy' : 'All types'}</option>
          <option value="document">{isPl ? 'Dokumenty' : 'Documents'}</option>
          <option value="image">{isPl ? 'Obrazy' : 'Images'}</option>
          <option value="video">{isPl ? 'Wideo' : 'Video'}</option>
          <option value="audio">Audio</option>
          <option value="archive">{isPl ? 'Archiwa' : 'Archives'}</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]"
        >
          <option value="newest">{isPl ? 'Najnowsze' : 'Newest'}</option>
          <option value="name">{isPl ? 'Nazwa' : 'Name'}</option>
          <option value="size">{isPl ? 'Rozmiar' : 'Size'}</option>
          <option value="downloads">{isPl ? 'Pobrania' : 'Downloads'}</option>
        </select>
        <div className="inline-flex rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label={isPl ? 'Widok listy' : 'List view'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${viewMode === 'list' ? 'bg-[var(--vc-card)] text-[var(--vc-text)] shadow-sm' : 'text-[var(--vc-text-secondary)]'}`}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label={isPl ? 'Widok siatki' : 'Grid view'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${viewMode === 'grid' ? 'bg-[var(--vc-card)] text-[var(--vc-text)] shadow-sm' : 'text-[var(--vc-text-secondary)]'}`}
          >
            <Grid2X2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {visibleFiles.length === 0 ? (
        <div className="vc-card py-12 text-center">
          <Folder className="mx-auto h-8 w-8 text-[var(--vc-text-secondary)]" />
          <p className="mt-2 text-[13px] text-[var(--vc-text-secondary)]">
            {isPl ? 'Brak plików w tej lokalizacji.' : 'No files found here.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleFiles.map((file) => {
            const meta = categoryMeta(file.category);
            return (
              <div key={file.id} className="vc-card vc-card-interactive p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${meta.tile}`}>
                    {meta.icon}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setPreviewFile(file)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer" title={isPl ? 'Podgląd' : 'Preview'}>
                      <Eye className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDownload(file)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer" title={isPl ? 'Pobierz' : 'Download'}>
                      <Download className="h-4 w-4" />
                    </button>
                    {(file.uploaderId === currentUid || isStaff) && (
                      <button type="button" onClick={() => void handleDelete(file)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer" title={isPl ? 'Usuń' : 'Delete'}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">{file.name}</p>
                  <p className="mt-1 text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                    {file.folder} · {formatBytes(file.sizeBytes)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--vc-text-secondary)] tabular-nums">
                    {file.uploaderName} · {file.downloadsCount} {isPl ? 'pobrań' : 'downloads'}
                    {file.visibility === 'staff' ? ` · ${isPl ? 'Zespół' : 'Staff'}` : ''}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="vc-card overflow-hidden divide-y divide-[var(--vc-border)]">
          {visibleFiles.map((file) => {
            const meta = categoryMeta(file.category);
            return (
              <div key={file.id} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-[var(--vs-surface-hover)]/40 transition">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.tile}`}>
                    {meta.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">{file.name}</p>
                    <p className="text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                      {file.folder} · {formatBytes(file.sizeBytes)} · {file.uploaderName} · {file.downloadsCount} {isPl ? 'pobrań' : 'downloads'}
                      {file.visibility === 'staff' ? ` · ${isPl ? 'Tylko zespół' : 'Staff only'}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setPreviewFile(file)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer" title={isPl ? 'Podgląd' : 'Preview'}>
                    <Eye className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleDownload(file)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer" title={isPl ? 'Pobierz' : 'Download'}>
                    <Download className="h-4 w-4" />
                  </button>
                  {(file.uploaderId === currentUid || isStaff) && (
                    <button type="button" onClick={() => void handleDelete(file)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer" title={isPl ? 'Usuń' : 'Delete'}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form onSubmit={handleUpload} className="vc-card w-full max-w-md p-6 shadow-2xl space-y-4 bg-[var(--vc-elevated)]">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{isPl ? 'Prześlij plik' : 'Upload file'}</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--vc-border-strong)] bg-[var(--vc-surface-secondary)] p-6 text-center hover:border-[var(--vc-violet)] transition">
              <Upload className="h-6 w-6 text-[var(--vs-accent-ink)]" />
              <span className="mt-2 text-[13px] font-medium text-[var(--vc-text)]">
                {pendingFile ? pendingFile.name : isPl ? 'Wybierz plik (do 25 MB)' : 'Choose file (up to 25 MB)'}
              </span>
              {pendingFile && <span className="mt-1 text-[11px] tabular-nums text-[var(--vc-text-secondary)]">{formatBytes(pendingFile.size)}</span>}
              <input type="file" className="hidden" onChange={(e) => setPendingFile(e.target.files?.[0] || null)} />
            </label>
            <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder={isPl ? 'Folder (np. Ogólne, Zasoby)' : 'Folder (e.g. General)'} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]" />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder={isPl ? 'Opis pliku (opcjonalnie)' : 'Description (optional)'} className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-[13px] text-[var(--vc-text)]" />
            {isStaff && (
              <label className="flex items-center justify-between text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Widoczność' : 'Visibility'}</span>
                <select value={visibility} onChange={(e) => setVisibility(e.target.value as 'all' | 'staff')} className="h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]">
                  <option value="all">{isPl ? 'Wszyscy członkowie' : 'All members'}</option>
                  <option value="staff">{isPl ? 'Tylko administracja' : 'Staff only'}</option>
                </select>
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setUploadOpen(false)} className="h-10 rounded-xl border border-[var(--vc-border)] px-4 text-[12px] font-medium text-[var(--vc-text-secondary)] cursor-pointer">{isPl ? 'Anuluj' : 'Cancel'}</button>
              <button type="submit" disabled={uploading || !pendingFile} className="vc-cta-gradient h-10 rounded-xl px-5 text-[12px] font-semibold disabled:opacity-50 cursor-pointer">
                {uploading ? (isPl ? 'Przesyłanie...' : 'Uploading...') : (isPl ? 'Prześlij' : 'Upload')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="vc-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl space-y-4 bg-[var(--vc-elevated)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{previewFile.name}</h3>
                <p className="text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
                  {previewFile.folder} · {formatBytes(previewFile.sizeBytes)} · v{previewFile.version}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewFile(null)} className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {previewFile.category === 'image' ? (
              <img src={previewFile.url} alt={previewFile.name} className="max-h-[55vh] w-full rounded-2xl object-contain bg-black/30" />
            ) : previewFile.category === 'video' ? (
              <video src={previewFile.url} controls className="max-h-[55vh] w-full rounded-2xl bg-black" />
            ) : previewFile.category === 'audio' ? (
              <audio src={previewFile.url} controls className="w-full" />
            ) : previewFile.mimeType === 'application/pdf' ? (
              <iframe src={previewFile.url} title={previewFile.name} className="h-[55vh] w-full rounded-2xl border border-[var(--vc-border)] bg-white" />
            ) : (
              <div className="rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-8 text-center text-[13px] text-[var(--vc-text-secondary)]">
                {isPl ? 'Podgląd niedostępny dla tego typu pliku. Pobierz plik, aby go otworzyć.' : 'Inline preview unavailable. Download the file to open it.'}
              </div>
            )}

            {previewFile.description && <p className="text-[13px] text-[var(--vs-ink-secondary)]">{previewFile.description}</p>}

            {(previewFile.history || []).length > 0 && (
              <div className="border-t border-[var(--vc-border)] pt-3 text-[11px] tabular-nums text-[var(--vc-text-secondary)] space-y-1">
                {previewFile.history.map((h, i) => (
                  <p key={i}>{h.at.slice(0, 16).replace('T', ' ')} · {h.actorName} — {h.action}</p>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => handleDownload(previewFile)} className="vc-cta-gradient flex h-10 items-center gap-1.5 rounded-xl px-4 text-[12px] font-semibold cursor-pointer">
                <Download className="h-4 w-4" />
                {isPl ? 'Pobierz' : 'Download'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
