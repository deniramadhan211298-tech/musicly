import React from 'react';
import { Trash2, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration, getTrackKey } from '../utils/format';
import { Artwork } from './Artwork';
import { Equalizer } from './Equalizer';

export function QueueDrawer() {
  const {
    queue,
    queueIndex,
    currentTrack,
    isPlaying,
    isQueueOpen,
    setIsQueueOpen,
    playTrack,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  if (!isQueueOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={() => setIsQueueOpen(false)}
        className="fixed inset-0 z-[55] bg-black/50 backdrop-blur-sm"
        aria-hidden="true"
      />
      <aside
        aria-label="Antrean Putar"
        className="glass-surface fixed inset-y-0 right-0 z-[60] flex w-full max-w-sm flex-col border-l border-white/10 bg-[#0f1522]/95 shadow-2xl"
      >
        <div className="pt-safe flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-ink-primary">Antrean Putar</h2>
            <p className="text-xs text-ink-muted">{queue.length} lagu dalam antrean</p>
          </div>
          <div className="flex items-center gap-1.5">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={clearQueue}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-white/10 hover:text-rose-400"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsQueueOpen(false)}
              aria-label="Tutup antrean"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="pb-safe flex-1 overflow-y-auto p-3">
          {queue.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-ink-muted">
              <p className="text-sm font-medium text-ink-secondary">Antrean masih kosong</p>
              <p className="mt-1 text-xs">Putar lagu untuk mengisi daftar putar otomatis.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {queue.map((track, idx) => {
                const isActive =
                  idx === queueIndex || getTrackKey(track) === getTrackKey(currentTrack);
                return (
                  <div
                    key={`${getTrackKey(track)}-${idx}`}
                    className={`group flex items-center gap-3 rounded-xl p-2 transition ${
                      isActive ? 'bg-accent/[0.12] ring-1 ring-accent/25' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playTrack(track, queue)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="relative shrink-0">
                        <Artwork src={track.thumbnail} alt={track.title} className="h-11 w-11 rounded-lg" />
                        {isActive && (
                          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/55">
                            <Equalizer playing={isPlaying} size="sm" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            isActive ? 'text-accent' : 'text-ink-primary'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="truncate text-xs text-ink-muted">{track.artist}</p>
                      </div>
                    </button>

                    <span className="text-[11px] text-ink-muted tabular-nums">
                      {formatDuration(track.duration)}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label={`Hapus ${track.title} dari antrean`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
