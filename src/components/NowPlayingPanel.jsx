import React from 'react';
import { Heart, ListMusic, ListPlus, PanelRightClose, Play, RefreshCw } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration, getSourceBadgeClass, getSourceLabel, getTrackKey, isYouTubeSource } from '../utils/format';
import { Artwork } from './Artwork';

/**
 * Spotify Desktop Signature Right "Now Playing View" Panel
 * Displays HD album artwork (or clean embedded YouTube slot), metadata, Like/Playlist actions,
 * and clickable "Berikutnya di Antrean" card.
 */
export function NowPlayingPanel({ onAddToPlaylist }) {
  const {
    currentTrack,
    queue,
    queueIndex,
    isNowPlayingPanelOpen,
    setIsNowPlayingPanelOpen,
    setIsQueueOpen,
    playTrack,
    retryCurrentStream,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  if (!isNowPlayingPanelOpen || !currentTrack) return null;

  const liked = isLiked(currentTrack);
  const isYT = isYouTubeSource(currentTrack.source);
  const nextTrack =
    queue.length > 1 && queueIndex >= 0
      ? queue[(queueIndex + 1) % queue.length]
      : null;

  return (
    <aside
      aria-label="Sedang Diputar"
      className="hidden shrink-0 flex-col gap-3 border-l border-white/[0.05] bg-[#0b0f19] p-2 md:flex md:w-[320px] xl:w-[356px]"
    >
      <div className="glass-card relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl p-4">
        {/* Subtle ambient artwork glow */}
        {currentTrack.thumbnail && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-cover bg-center opacity-20 blur-3xl"
            style={{ backgroundImage: `url(${currentTrack.thumbnail})` }}
          />
        )}

        {/* Header */}
        <div className="relative mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-ink-primary">Sedang Diputar</h2>
          <button
            type="button"
            onClick={() => setIsNowPlayingPanelOpen(false)}
            aria-label="Tutup panel sedang diputar"
            title="Tutup panel"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
          >
            <PanelRightClose className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Artwork Slot (HTML5 Audius shows crisp large square cover; YouTube Exact reserves exact aspect-video slot for YouTubeEngine) */}
        <div className="relative mb-4 w-full">
          {isYT ? (
            <div className="aspect-video w-full rounded-2xl bg-[#070a12]" aria-hidden="true" />
          ) : (
            <Artwork
              src={currentTrack.thumbnail}
              alt={currentTrack.title}
              className="aspect-square w-full rounded-2xl shadow-2xl ring-1 ring-white/10"
              iconSize="h-16 w-16"
            />
          )}
        </div>

        {/* Title, Artist & Actions */}
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-display text-xl font-bold leading-tight text-ink-primary">
              {currentTrack.title}
            </h3>
            <p className="mt-1 truncate text-sm text-ink-secondary">{currentTrack.artist}</p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => toggleLike(currentTrack)}
              aria-label={liked ? 'Hapus dari disukai' : 'Sukai lagu'}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 ${
                liked ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Heart className={`h-5 w-5 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onAddToPlaylist?.(currentTrack)}
              aria-label="Tambahkan ke playlist"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
            >
              <ListPlus className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Quality / Mode Info Pill */}
        <div className="relative mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getSourceBadgeClass(
              currentTrack.source
            )}`}
          >
            {getSourceLabel(currentTrack.source)}
          </span>
          <span className="text-[11px] text-ink-muted tabular-nums">
            Durasi {formatDuration(currentTrack.duration)}
          </span>
          <button
            type="button"
            onClick={retryCurrentStream}
            title="Muat ulang lagu"
            aria-label="Muat ulang lagu"
            className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Spotify-style Info Box */}
        <div className="relative mt-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 text-xs leading-relaxed text-ink-muted">
          {isYT
            ? 'Memutar versi & durasi asli yang kamu pilih. Kontrol Play/Pause/Seek dari Player Bar bawah.'
            : 'Audio HTML5 Full MP3 bebas iklan — tetap berputar saat layar iPhone dikunci (Lock Screen).'}
        </div>

        {/* Next in Queue Card (Spotify signature!) */}
        {nextTrack && getTrackKey(nextTrack) !== getTrackKey(currentTrack) && (
          <div className="relative mt-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-ink-primary">Berikutnya di antrean</span>
              <button
                type="button"
                onClick={() => setIsQueueOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted transition hover:text-accent"
              >
                <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
                Buka
              </button>
            </div>

            <button
              type="button"
              onClick={() => playTrack(nextTrack, queue)}
              className="group flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition hover:bg-white/[0.08]"
            >
              <div className="relative shrink-0">
                <Artwork src={nextTrack.thumbnail} alt={nextTrack.title} className="h-11 w-11 rounded-lg" />
                <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 opacity-0 transition group-hover:opacity-100">
                  <Play className="ml-0.5 h-4 w-4 fill-white text-white" aria-hidden="true" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-primary group-hover:text-accent">
                  {nextTrack.title}
                </p>
                <p className="truncate text-xs text-ink-muted">{nextTrack.artist}</p>
              </div>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {formatDuration(nextTrack.duration)}
              </span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
