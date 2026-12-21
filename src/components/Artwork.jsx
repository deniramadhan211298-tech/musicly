import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';

export function Artwork({ src, alt = '', className = 'h-12 w-12 rounded-lg', iconSize = 'h-5 w-5' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-[#1d2a3a] via-[#151b26] to-[#0f172a] text-accent/70 ${className}`}
        aria-hidden="true"
      >
        <Disc3 className={iconSize} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`shrink-0 object-cover bg-[#151b26] ${className}`}
    />
  );
}
