import React, { useEffect, useState } from 'react';
import {
  Check,
  Headphones,
  ListMusic,
  Plus,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from 'lucide-react';
import { Artwork } from './Artwork';

function ModalShell({ title, onClose, children, maxWidth = 'max-w-md' }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div
        className={`relative w-full ${maxWidth} animate-fade-in overflow-hidden rounded-2xl border border-white/10 bg-[#151b26]/95 p-5 shadow-2xl backdrop-blur-xl`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ink-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PlaylistFormModal({ initial = null, onSubmit, onClose }) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Nama playlist tidak boleh kosong.');
      return;
    }
    onSubmit({ name: clean, description: description.trim() });
    onClose();
  };

  return (
    <ModalShell
      title={initial ? 'Edit Playlist' : 'Buat Playlist Baru'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="playlist-name"
            className="mb-1.5 block text-xs font-semibold text-ink-secondary"
          >
            Nama Playlist
          </label>
          <input
            id="playlist-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Misal: Lagu Fokus Kerja"
            autoFocus
            className="h-11 w-full rounded-xl border border-white/10 bg-[#0b0f19] px-3.5 text-sm text-ink-primary placeholder:text-ink-subtle transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
        </div>

        <div>
          <label
            htmlFor="playlist-desc"
            className="mb-1.5 block text-xs font-semibold text-ink-secondary"
          >
            Deskripsi (Opsional)
          </label>
          <textarea
            id="playlist-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catatan suasana atau koleksi lagu..."
            className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0f19] px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-subtle transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-white/10 px-4 text-sm font-medium text-ink-secondary transition hover:bg-white/[0.06] hover:text-ink-primary"
          >
            Batal
          </button>
          <button
            type="submit"
            className="h-10 rounded-full bg-accent px-5 text-sm font-bold text-[#062018] shadow-glow transition hover:bg-accent-hover"
          >
            {initial ? 'Simpan' : 'Buat Playlist'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function AddToPlaylistModal({ track, playlists, onSelect, onCreateNew, onClose }) {
  if (!track) return null;

  return (
    <ModalShell title="Tambahkan ke Playlist" onClose={onClose}>
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-white/[0.04] p-2.5">
        <Artwork src={track.thumbnail} alt={track.title} className="h-11 w-11 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-primary">{track.title}</p>
          <p className="truncate text-xs text-ink-muted">{track.artist}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          onClose();
          onCreateNew();
        }}
        className="mb-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-accent/40 bg-accent/[0.06] p-3 text-sm font-semibold text-accent transition hover:bg-accent/[0.12]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15">
          <Plus className="h-5 w-5" aria-hidden="true" />
        </span>
        Buat Playlist Baru
      </button>

      <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
        {playlists.length === 0 ? (
          <p className="py-5 text-center text-xs text-ink-muted">
            Kamu belum punya playlist. Buat satu di atas!
          </p>
        ) : (
          playlists.map((pl) => {
            const exists = pl.tracks.some(
              (t) => `${t.source}:${t.id}` === `${track.source}:${track.id}`
            );
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  onSelect(pl.id, track);
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-white/[0.08]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-ink-secondary">
                  <ListMusic className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-primary">{pl.name}</p>
                  <p className="text-xs text-ink-muted">{pl.tracks.length} lagu</p>
                </div>
                {exists && <Check className="h-4 w-4 text-accent" aria-hidden="true" />}
              </button>
            );
          })
        )}
      </div>
    </ModalShell>
  );
}

export function ConfirmModal({ title, message, confirmLabel = 'Hapus', onConfirm, onClose }) {
  return (
    <ModalShell title={title} onClose={onClose} maxWidth="max-w-sm">
      <p className="text-sm leading-relaxed text-ink-secondary">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-full border border-white/10 px-4 text-sm font-medium text-ink-secondary transition hover:bg-white/[0.06] hover:text-ink-primary"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="h-10 rounded-full bg-rose-500 px-5 text-sm font-semibold text-white transition hover:bg-rose-400"
        >
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

export function InstallGuideModal({ onClose }) {
  return (
    <ModalShell title="Pasang Musicly di iPhone (PWA)" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-4 text-sm text-ink-secondary">
        <p className="leading-relaxed">
          Pasang <strong className="text-ink-primary">Musicly</strong> ke Home Screen agar tampil
          layaknya aplikasi asli, layar penuh, dan tetap memutar musik di latar belakang saat layar
          iPhone terkunci.
        </p>

        <ol className="space-y-3">
          <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Buka Musicly di <strong className="text-ink-primary">Safari iPhone</strong>.
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Share className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Ketuk ikon <strong className="text-ink-primary">Bagikan (Share)</strong> di bilah
              bawah Safari.
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <SquarePlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Pilih <strong className="text-ink-primary">Tambah ke Layar Utama</strong> (
              <em>Add to Home Screen</em>), lalu ketuk <strong className="text-ink-primary">Tambah</strong>.
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Headphones className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Saat memutar lagu dan mengunci layar, kontrol Play/Pause/Next/Prev langsung muncul di{' '}
              <strong className="text-ink-primary">Lock Screen & Control Center</strong>.
            </span>
          </li>
        </ol>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full bg-accent px-5 text-sm font-bold text-[#062018] transition hover:bg-accent-hover"
          >
            Mengerti
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
