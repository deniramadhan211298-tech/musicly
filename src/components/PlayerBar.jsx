import React from 'react';
import {
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Maximize2,
  PanelRightOpen,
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
import { formatDuration, getSourceBadgeClass, getSourceLabel } from '../utils/format';
import { Artwork } from './Artwork';

export function PlayerBar({ onAddToPlaylist }) {
  const { currentTime, duration } = usePlaybackProgress();
  const {
    currentTrack,
    isPlaying,
    isLoading,
    engineMode,
    isNowPlayingPanelOpen,
    setIsNowPlayingPanelOpen,
    volume,
    isMuted,
    shuffle,
    repeat,
    isQueueOpen,
    setIsQueueOpen,
    setIsNowPlayingOpen,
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

  const liked = isLiked(currentTrack);
  const safeDuration = duration > 0 ? duration : 0;
  const progressPct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;

  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;

  return (
    <>
      {/* MOBILE FLOATING MINI PLAYER (right above BottomNav with iOS safe-area clearance) */}
      {currentTrack && (
        <div className="fixed inset-x-2.5 bottom-[calc(70px+env(safe-area-inset-bottom))] z-40 md:hidden">
          <div className="glass-surface relative overflow-hidden rounded-2xl border border-white/10 shadow-player">
            {/* Subtle top-edge neon progress bar */}
            <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
              <div
                className="h-full bg-accent transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center gap-2.5 p-2 pr-2.5">
              <button
                type="button"
                onClick={() => setIsNowPlayingOpen(true)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl"
              >
                {engineMode === 'youtube' ? (
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-[#070a12]" aria-hidden="true" />
                ) : (
                  <Artwork
                    src={currentTrack.thumbnail}
                    alt={currentTrack.title}
                    className="h-11 w-11 rounded-xl shadow-md"
                    iconSize="h-5 w-5"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {currentTrack.title}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{currentTrack.artist}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Hapus dari disukai' : 'Sukai lagu'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                  liked ? 'text-accent' : 'text-ink-muted'
                }`}
              >
                <Heart className={`h-5 w-5 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-[#062018] shadow-glow transition active:scale-90"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP FIXED BOTTOM PLAYER BAR */}
      <footer
        aria-label="Pemutar Musik"
        className="glass-player z-40 hidden h-[88px] shrink-0 grid-cols-[minmax(220px,1fr)_minmax(340px,1.5fr)_minmax(200px,1fr)] items-center gap-4 px-5 md:grid"
      >
        {/* Left: Current Track Info */}
        <div className="flex min-w-0 items-center gap-3">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => setIsNowPlayingOpen(true)}
                className="group relative shrink-0 overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                title="Buka tampilan penuh"
              >
                <Artwork
                  src={currentTrack.thumbnail}
                  alt={currentTrack.title}
                  className="h-14 w-14 rounded-lg shadow-md"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition group-hover:opacity-100">
                  <Maximize2 className="h-4 w-4 text-white" aria-hidden="true" />
                </span>
              </button>

              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setIsNowPlayingOpen(true)}
                  className="block max-w-full truncate text-left text-sm font-semibold text-ink-primary hover:underline"
                >
                  {currentTrack.title}
                </button>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="truncate text-xs text-ink-muted">{currentTrack.artist}</span>
                  <span
                    className={`hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold lg:inline ${getSourceBadgeClass(
                      currentTrack.source
                    )}`}
                  >
                    {getSourceLabel(currentTrack.source)}
                  </span>
                </div>
              </div>

              <div className="ml-1 flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => toggleLike(currentTrack)}
                  aria-label={liked ? 'Hapus dari disukai' : 'Sukai lagu'}
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    liked ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onAddToPlaylist?.(currentTrack)}
                  aria-label="Tambahkan ke playlist"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ListPlus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 text-ink-muted">
              <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-white/10 bg-white/[0.02]">
                <img src="/favicon.svg" alt="" className="h-6 w-6 opacity-50" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink-secondary">Siap memutar musik</p>
                <p className="text-xs text-ink-muted">Pilih lagu dari Beranda atau Cari</p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Playback Controls + Seekbar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Acak antrean"
              aria-pressed={shuffle}
              title="Shuffle"
              className={`relative flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                shuffle ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              {shuffle && (
                <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={playPrev}
              disabled={!currentTrack}
              aria-label="Lagu sebelumnya"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary transition hover:text-ink-primary disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <SkipBack className="h-5 w-5 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Jeda lagu' : 'Putar lagu'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-[#062018] shadow-glow transition hover:scale-105 hover:bg-accent-hover active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              disabled={!currentTrack}
              aria-label="Lagu berikutnya"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary transition hover:text-ink-primary disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <SkipForward className="h-5 w-5 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Ulangi: ${repeat}`}
              title={`Repeat: ${repeat === 'off' ? 'Mati' : repeat === 'all' ? 'Semua' : 'Satu Lagu'}`}
              className={`relative flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                repeat !== 'off' ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <RepeatIcon className="h-4 w-4" aria-hidden="true" />
              {repeat !== 'off' && (
                <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-accent" />
              )}
            </button>
          </div>

          <div className="flex w-full max-w-lg items-center gap-2.5">
            <span className="w-10 text-right text-[11px] text-ink-muted tabular-nums">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={safeDuration || 100}
              step={0.5}
              value={Math.min(currentTime, safeDuration || 100)}
              disabled={!currentTrack || !safeDuration}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Posisi pemutaran lagu"
              className="musicly-slider"
              style={{
                background: `linear-gradient(to right, #00ffaa ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%)`,
              }}
            />
            <span className="w-10 text-[11px] text-ink-muted tabular-nums">
              {formatDuration(safeDuration)}
            </span>
          </div>
        </div>

        {/* Right: Utility Controls (Now Playing Panel, Reload Stream, Queue, Volume, Fullscreen) */}
        <div className="flex items-center justify-end gap-2">
          {currentTrack && (
            <button
              type="button"
              onClick={() => setIsNowPlayingPanelOpen(!isNowPlayingPanelOpen)}
              title="Tampilkan / sembunyikan panel Sedang Diputar"
              aria-label="Panel Sedang Diputar"
              aria-pressed={isNowPlayingPanelOpen}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isNowPlayingPanelOpen ? 'bg-accent/15 text-accent' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {currentTrack && (
            <button
              type="button"
              onClick={retryCurrentStream}
              title="Muat ulang / ganti server audio"
              aria-label="Muat ulang stream audio"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsQueueOpen(!isQueueOpen)}
            aria-label="Tampilkan antrean putar"
            aria-pressed={isQueueOpen}
            title="Antrean"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isQueueOpen ? 'bg-accent/15 text-accent' : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <ListMusic className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted || volume === 0 ? 'Bunyikan' : 'Bisukan'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="w-24">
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
                background: `linear-gradient(to right, #00ffaa ${effectiveVolume * 100}%, rgba(255,255,255,0.16) ${effectiveVolume * 100}%)`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => currentTrack && setIsNowPlayingOpen(true)}
            disabled={!currentTrack}
            aria-label="Tampilan layar penuh"
            title="Now Playing"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </>
  );
}
