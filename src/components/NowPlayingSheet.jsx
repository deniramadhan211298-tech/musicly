import React from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlaybackProgress, usePlayer } from '../context/PlayerContext';
import { formatDuration, getSourceLabel } from '../utils/format';
import { Artwork } from './Artwork';

export function NowPlayingSheet({ onAddToPlaylist }) {
  const { currentTime, duration } = usePlaybackProgress();
  const {
    currentTrack,
    isPlaying,
    isLoading,
    volume,
    isMuted,
    shuffle,
    repeat,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    setIsQueueOpen,
    togglePlay,
    playNext,
    playPrev,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    retryCurrentStream,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  if (!isNowPlayingOpen || !currentTrack) return null;

  const liked = isLiked(currentTrack);
  const safeDuration = duration > 0 ? duration : 0;
  const progressPct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sedang Diputar"
      className="fixed inset-0 z-[70] flex animate-sheet-up flex-col overflow-hidden bg-[#0b0f19]"
    >
      {/* Dynamic ambient blurred backdrop */}
      {currentTrack.thumbnail && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-125 bg-cover bg-center opacity-25 blur-3xl"
          style={{ backgroundImage: `url(${currentTrack.thumbnail})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b0f19]/60 via-[#0b0f19]/85 to-[#0b0f19]"
      />

      {/* Safe-area content */}
      <div className="pt-safe pb-safe relative flex h-full flex-col px-6 py-4">
        {/* Header */}
        <div className="flex items-center justify-between py-2">
          <button
            type="button"
            onClick={() => setIsNowPlayingOpen(false)}
            aria-label="Tutup tampilan penuh"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] text-ink-primary transition hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronDown className="h-6 w-6" aria-hidden="true" />
          </button>

          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Sedang Diputar
            </p>
            <p className="mt-0.5 text-xs font-medium text-accent">
              {getSourceLabel(currentTrack.source)} • Bebas Iklan
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsNowPlayingOpen(false);
              setIsQueueOpen(true);
            }}
            aria-label="Buka antrean putar"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] text-ink-primary transition hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ListMusic className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Center Artwork */}
        <div className="flex flex-1 flex-col items-center justify-center py-4">
          <div className="w-full max-w-[320px] sm:max-w-[360px]">
            <Artwork
              src={currentTrack.thumbnail}
              alt={currentTrack.title}
              className={`aspect-square w-full rounded-3xl shadow-2xl ring-1 ring-white/15 transition-transform duration-500 ${
                isPlaying ? 'scale-100' : 'scale-95 opacity-90'
              }`}
              iconSize="h-20 w-20"
            />
          </div>
        </div>

        {/* Track Title & Controls */}
        <div className="mx-auto w-full max-w-md space-y-5 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate font-display text-2xl font-bold text-ink-primary">
                {currentTrack.title}
              </h2>
              <p className="mt-1 truncate text-sm text-ink-secondary">{currentTrack.artist}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onAddToPlaylist?.(currentTrack)}
                aria-label="Tambahkan ke playlist"
                className="flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition hover:bg-white/10 hover:text-ink-primary"
              >
                <ListPlus className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Hapus dari disukai' : 'Sukai lagu'}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/10 ${
                  liked ? 'text-accent' : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Heart className={`h-6 w-6 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Seekbar */}
          <div>
            <input
              type="range"
              min={0}
              max={safeDuration || 100}
              step={0.5}
              value={Math.min(currentTime, safeDuration || 100)}
              disabled={!safeDuration}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Posisi pemutaran lagu"
              className="musicly-slider always-thumb"
              style={{
                background: `linear-gradient(to right, #00ffaa ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
              }}
            />
            <div className="mt-2 flex items-center justify-between text-xs text-ink-muted tabular-nums">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(safeDuration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Acak antrean"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                shuffle ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Shuffle className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="flex h-12 w-12 items-center justify-center rounded-full text-ink-primary transition active:scale-90"
            >
              <SkipBack className="h-7 w-7 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Jeda' : 'Putar'}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-[#062018] shadow-glow transition hover:scale-105 active:scale-95"
            >
              {isLoading ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" aria-hidden="true" />
              ) : (
                <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu berikutnya"
              className="flex h-12 w-12 items-center justify-center rounded-full text-ink-primary transition active:scale-90"
            >
              <SkipForward className="h-7 w-7 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Ulangi: ${repeat}`}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                repeat !== 'off' ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <RepeatIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Bottom bar: Volume (desktop) + Retry Stream */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="hidden flex-1 items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Bunyikan' : 'Bisukan'}
                className="text-ink-muted hover:text-ink-primary"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={effectiveVolume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="musicly-slider"
                style={{
                  background: `linear-gradient(to right, #00ffaa ${effectiveVolume * 100}%, rgba(255,255,255,0.2) ${effectiveVolume * 100}%)`,
                }}
              />
            </div>

            <button
              type="button"
              onClick={retryCurrentStream}
              className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-white/[0.12] hover:text-ink-primary sm:mx-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Ganti Server Stream
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
