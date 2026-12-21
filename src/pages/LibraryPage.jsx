import React from 'react';
import {
  ArrowLeft,
  Heart,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { Artwork } from '../components/Artwork';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { getTrackKey } from '../utils/format';

export function LibraryPage({
  selectedPlaylistId,
  onSelectPlaylist,
  onBackToGrid,
  onCreatePlaylist,
  onEditPlaylist,
  onDeletePlaylist,
  onAddToPlaylist,
}) {
  const { playlists, likedSongs, removeTrackFromPlaylist, toggleLike } = useLibrary();
  const { playTrack } = usePlayer();

  // Detail View: Liked Songs
  if (selectedPlaylistId === '__liked__') {
    return (
      <div className="animate-fade-in space-y-6 pb-8">
        <button
          type="button"
          onClick={onBackToGrid}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-white/[0.12] hover:text-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Pustaka
        </button>

        <div className="flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/25 via-teal-700/20 to-[#151b26] p-6 sm:flex-row sm:items-end">
          <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 shadow-xl sm:h-44 sm:w-44">
            <Heart className="h-16 w-16 fill-white text-white" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              Koleksi Favorit
            </span>
            <h1 className="font-display text-3xl font-bold text-ink-primary sm:text-4xl">
              Lagu Disukai
            </h1>
            <p className="text-sm text-ink-secondary">
              {likedSongs.length} lagu tersimpan aman di browser perangkat ini
            </p>
            {likedSongs.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => playTrack(likedSongs[0], likedSongs)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-[#062018] shadow-glow transition hover:scale-105 hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Putar Semua
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-2 sm:p-3">
          {likedSongs.length === 0 ? (
            <div className="py-12 text-center">
              <Heart className="mx-auto h-10 w-10 text-ink-muted" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink-primary">Belum ada lagu favorit</p>
              <p className="mt-1 text-xs text-ink-muted">
                Ketuk ikon hati pada lagu mana saja untuk menyimpannya di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {likedSongs.map((track, idx) => (
                <TrackRow
                  key={getTrackKey(track)}
                  track={track}
                  index={idx}
                  queue={likedSongs}
                  onAddToPlaylist={onAddToPlaylist}
                  onRemove={() => toggleLike(track)}
                  removeLabel="Hapus dari disukai"
                  showSource
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Detail View: Specific Playlist
  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId);
  if (activePlaylist) {
    return (
      <div className="animate-fade-in space-y-6 pb-8">
        <button
          type="button"
          onClick={onBackToGrid}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-white/[0.12] hover:text-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Pustaka
        </button>

        <div
          className={`flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-gradient-to-br ${
            activePlaylist.gradient || 'from-emerald-500/25 to-[#151b26]'
          } p-6 sm:flex-row sm:items-end`}
        >
          {activePlaylist.coverUrl ? (
            <Artwork
              src={activePlaylist.coverUrl}
              alt={activePlaylist.name}
              className="h-36 w-36 rounded-2xl shadow-xl sm:h-44 sm:w-44"
              iconSize="h-14 w-14"
            />
          ) : (
            <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl bg-[#0b0f19]/60 shadow-xl ring-1 ring-white/10 sm:h-44 sm:w-44">
              <ListMusic className="h-16 w-16 text-accent/80" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              Playlist Lokal
            </span>
            <h1 className="truncate font-display text-3xl font-bold text-ink-primary sm:text-4xl">
              {activePlaylist.name}
            </h1>
            {activePlaylist.description && (
              <p className="text-sm text-ink-secondary">{activePlaylist.description}</p>
            )}
            <p className="text-xs text-ink-muted">{activePlaylist.tracks.length} lagu</p>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {activePlaylist.tracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => playTrack(activePlaylist.tracks[0], activePlaylist.tracks)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-[#062018] shadow-glow transition hover:scale-105 hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Putar Semua
                </button>
              )}
              <button
                type="button"
                onClick={() => onEditPlaylist(activePlaylist)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-ink-primary transition hover:bg-white/[0.12]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDeletePlaylist(activePlaylist)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus
              </button>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-2 sm:p-3">
          {activePlaylist.tracks.length === 0 ? (
            <div className="py-12 text-center">
              <ListMusic className="mx-auto h-10 w-10 text-ink-muted" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink-primary">Playlist ini masih kosong</p>
              <p className="mt-1 text-xs text-ink-muted">
                Cari lagu lalu ketuk tombol <strong>+</strong> untuk menambahkannya ke sini.
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {activePlaylist.tracks.map((track, idx) => (
                <TrackRow
                  key={getTrackKey(track)}
                  track={track}
                  index={idx}
                  queue={activePlaylist.tracks}
                  onRemove={() => removeTrackFromPlaylist(activePlaylist.id, getTrackKey(track))}
                  removeLabel="Hapus dari playlist"
                  showSource
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Overview Grid View
  return (
    <div className="animate-fade-in space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Pustaka Saya
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            Semua playlist & lagu favorit tersimpan lokal di perangkat (0 kuota server).
          </p>
        </div>

        <button
          type="button"
          onClick={onCreatePlaylist}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-[#062018] shadow-glow transition hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Playlist
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {/* Liked Songs Hero Card */}
        <button
          type="button"
          onClick={() => onSelectPlaylist('__liked__')}
          className="group col-span-2 flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/35 via-teal-600/25 to-indigo-800/35 p-5 text-left transition hover:-translate-y-0.5 hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-white shadow-md">
              <Heart className="h-6 w-6 fill-current" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-black/25 px-3 py-1 text-xs font-semibold text-white">
              {likedSongs.length} lagu
            </span>
          </div>
          <div className="mt-6">
            <h2 className="font-display text-2xl font-bold text-white">Lagu Disukai</h2>
            <p className="mt-1 line-clamp-1 text-xs text-white/80">
              {likedSongs.length > 0
                ? likedSongs
                    .slice(0, 3)
                    .map((s) => s.title)
                    .join(' • ')
                : 'Kumpulan lagu favoritmu'}
            </p>
          </div>
        </button>

        {/* User Playlists */}
        {playlists.map((pl) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => onSelectPlaylist(pl.id)}
            className="glass-card group flex flex-col rounded-2xl p-3 text-left transition hover:-translate-y-0.5 hover:border-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="mb-3 aspect-square w-full overflow-hidden rounded-xl">
              {pl.coverUrl ? (
                <Artwork
                  src={pl.coverUrl}
                  alt={pl.name}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  iconSize="h-10 w-10"
                />
              ) : (
                <div
                  className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${
                    pl.gradient || 'from-emerald-500/35 to-[#151b26]'
                  }`}
                >
                  <ListMusic className="h-10 w-10 text-ink-primary/80" aria-hidden="true" />
                </div>
              )}
            </div>
            <h3 className="truncate text-sm font-semibold text-ink-primary group-hover:text-accent">
              {pl.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-ink-muted">{pl.tracks.length} lagu</p>
          </button>
        ))}

        {/* Empty Create Slot */}
        <button
          type="button"
          onClick={onCreatePlaylist}
          className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center text-ink-muted transition hover:border-accent/50 hover:bg-accent/[0.05] hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Plus className="h-8 w-8" aria-hidden="true" />
          <span className="text-xs font-semibold">Playlist Baru</span>
        </button>
      </div>
    </div>
  );
}
