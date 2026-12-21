import React, { memo } from 'react';
import { Pause, Play } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getSourceBadgeClass, getSourceLabel, getTrackKey } from '../utils/format';
import { Artwork } from './Artwork';

export const TrackCard = memo(function TrackCard({ track, queue, onPlay }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const isActive = getTrackKey(currentTrack) === getTrackKey(track);

  const handleClick = () => {
    if (isActive) {
      togglePlay();
    } else if (onPlay) {
      onPlay(track);
    } else {
      playTrack(track, queue);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className={`group flex cursor-pointer flex-col rounded-xl p-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        isActive
          ? 'glass-card border-accent/35 bg-[#1b2434]/90'
          : 'glass-card hover:-translate-y-0.5 hover:border-white/10 hover:bg-[#1c2433]/85'
      }`}
    >
      <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-[#0f1522] shadow-md">
        <Artwork
          src={track.thumbnail}
          alt={track.title}
          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
          iconSize="h-10 w-10"
        />
        <span
          className={`absolute bottom-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-accent text-[#062018] shadow-glow transition-all duration-200 ${
            isActive && isPlaying
              ? 'translate-y-0 opacity-100'
              : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100'
          }`}
          aria-hidden="true"
        >
          {isActive && isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          )}
        </span>
      </div>

      <h3
        className={`line-clamp-1 text-sm font-semibold transition-colors ${
          isActive ? 'text-accent' : 'text-ink-primary group-hover:text-white'
        }`}
      >
        {track.title}
      </h3>
      <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{track.artist}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${getSourceBadgeClass(
            track.source
          )}`}
        >
          {getSourceLabel(track.source)}
        </span>
      </div>
    </div>
  );
});
