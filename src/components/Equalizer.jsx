import React from 'react';

export function Equalizer({ playing = true, size = 'sm' }) {
  const h = size === 'sm' ? 'h-3.5' : 'h-4';
  const w = size === 'sm' ? 'w-[3px]' : 'w-[3.5px]';

  return (
    <span
      className={`inline-flex items-end gap-[2px] ${h}`}
      aria-label={playing ? 'Sedang diputar' : 'Dijeda'}
    >
      <span
        className={`${w} origin-bottom rounded-full bg-accent transition-transform ${
          playing ? 'h-full animate-eq-1' : 'h-1/3'
        }`}
      />
      <span
        className={`${w} origin-bottom rounded-full bg-accent transition-transform ${
          playing ? 'h-full animate-eq-2' : 'h-2/3'
        }`}
      />
      <span
        className={`${w} origin-bottom rounded-full bg-accent transition-transform ${
          playing ? 'h-full animate-eq-3' : 'h-1/2'
        }`}
      />
    </span>
  );
}
