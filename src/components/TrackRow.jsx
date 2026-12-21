import React, { memo } from 'react';
import { Heart, ListPlus, Pause, Play, Trash2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration, getSourceBadgeClass, getSourceLabel, getTrackKey } from '../utils/format';
import { Artwork } from './Artwork';
import { Equalizer } from './Equalizer';

export const TrackRow = memo(function TrackRow({
  track,
  index,
  queue,
  onAddToPlaylist,
  onRemove,
  removeLabel = 'Hapus lagu',
  showSource = false,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const isActive = getTrackKey(currentTrack) === getTrackKey(track);
  const liked = isLiked(track);

  const handleRowPlay = () => {
    if (isActive) togglePlay();
    else playTrack(track, queue);
  };

  return (
    <div
      className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-150 sm:px-3 ${
        isActive
          ? 'bg-accent/[0.09] ring-1 ring-accent/25'
          : 'hover:bg-white/[0.06]'
      }`}
    >
      {/* Index / Equalizer / Play Button */}
      <button
        type="button"
        onClick={handleRowPlay}
        aria-label={isActive && isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
        className="flex h-9 w-7 shrink-0 items-center justify-center text-xs font-medium text-ink-muted transition hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-8"
      >
        {isActive ? (
          <>
            <span className="group-hover:hidden">
              <Equalizer playing={isPlaying} size="sm" />
            </span>
            <span className="hidden text-accent group-hover:inline">
              {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            </span>
          </>
        ) : (
          <>
            <span className="tabular-nums group-hover:hidden">{index + 1}</span>
            <span className="hidden text-ink-primary group-hover:inline">
              <Play className="h-4 w-4 fill-current" />
            </span>
          </>
        )}
      </button>

      {/* Thumbnail + Title/Artist clickable zone */}
      <button
        type="button"
        onClick={handleRowPlay}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
      >
        <Artwork
          src={track.thumbnail}
          alt={track.title}
          className="h-11 w-11 rounded-lg shadow-sm"
          iconSize="h-5 w-5"
        />
        <div className="min-w-0 flex-1">
          <p
            className={`truncate text-sm font-medium ${
              isActive ? 'text-accent' : 'text-ink-primary'
            }`}
          >
            {track.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
            <span className="truncate">{track.artist}</span>
            {showSource && (
              <span
                className={`hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold sm:inline ${getSourceBadgeClass(
                  track.source
                )}`}
              >
                {getSourceLabel(track.source)}
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Album name on large screens */}
      <div className="hidden max-w-[180px] truncate text-xs text-ink-muted lg:block">
        {track.album || 'Single'}
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <button
          type="button"
          onClick={() => toggleLike(track)}
          aria-label={liked ? 'Hapus dari disukai' : 'Sukai lagu'}
          aria-pressed={liked}
          className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            liked ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>

        {onAddToPlaylist && (
          <button
            type="button"
            onClick={() => onAddToPlaylist(track)}
            aria-label="Tambahkan ke playlist"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ListPlus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(track)}
            aria-label={removeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-rose-500/15 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <span className="hidden w-11 text-right text-xs text-ink-muted tabular-nums sm:inline">
          {formatDuration(track.duration)}
        </span>
      </div>
    </div>
  );
});
