import React from 'react';
import { Clock, Play, Trash2 } from 'lucide-react';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export function HistoryPage({ onAddToPlaylist, onRequestClearHistory }) {
  const { history } = useLibrary();
  const { playTrack } = usePlayer();
  const tracks = history.map((h) => h.track);

  return (
    <div className="animate-fade-in space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Riwayat Putar
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            {tracks.length} lagu terakhir yang kamu putar di perangkat ini
          </p>
        </div>

        {tracks.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playTrack(tracks[0], tracks)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-xs font-bold text-[#062018] shadow-glow transition hover:bg-accent-hover sm:text-sm"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Putar Semua
            </button>
            <button
              type="button"
              onClick={onRequestClearHistory}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-4 text-xs font-semibold text-ink-secondary transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Bersihkan
            </button>
          </div>
        )}
      </div>

      <div className="glass-card rounded-2xl p-2 sm:p-3">
        {tracks.length === 0 ? (
          <div className="py-16 text-center">
            <Clock className="mx-auto h-10 w-10 text-ink-muted" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-ink-primary">Belum ada riwayat putar</p>
            <p className="mt-1 text-xs text-ink-muted">
              Lagu yang kamu putar akan muncul otomatis di halaman ini.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {history.map((entry, idx) => (
              <TrackRow
                key={entry.historyId}
                track={entry.track}
                index={idx}
                queue={tracks}
                onAddToPlaylist={onAddToPlaylist}
                showSource
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
