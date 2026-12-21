export function updateMediaSessionMetadata(track) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;

  try {
    const artworkList = track.thumbnail
      ? [
          { src: track.thumbnail, sizes: '96x96', type: 'image/jpeg' },
          { src: track.thumbnail, sizes: '192x192', type: 'image/jpeg' },
          { src: track.thumbnail, sizes: '512x512', type: 'image/jpeg' },
        ]
      : [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || 'Musicly Track',
      artist: track.artist || 'Unknown Artist',
      album: track.album || 'Musicly',
      artwork: artworkList,
    });
  } catch {
    // Ignore unsupported browsers
  }
}

export function updateMediaSessionPlaybackState(isPlaying) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  } catch {
    // Ignore
  }
}

export function updateMediaSessionPosition({ duration, position, playbackRate = 1 }) {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof navigator.mediaSession.setPositionState !== 'function'
  ) {
    return;
  }
  const safeDuration = Number(duration);
  const safePosition = Number(position);
  if (!Number.isFinite(safeDuration) || safeDuration <= 0) return;

  try {
    navigator.mediaSession.setPositionState({
      duration: safeDuration,
      playbackRate: playbackRate || 1,
      position: Math.max(0, Math.min(safeDuration, safePosition || 0)),
    });
  } catch {
    // Ignore position errors on iOS while loading
  }
}

export function registerMediaSessionHandlers(handlers) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return () => {};

  const actions = [
    ['play', handlers.onPlay],
    ['pause', handlers.onPause],
    ['previoustrack', handlers.onPrev],
    ['nexttrack', handlers.onNext],
    ['seekto', handlers.onSeekTo],
    ['seekbackward', handlers.onSeekBackward],
    ['seekforward', handlers.onSeekForward],
  ];

  actions.forEach(([action, fn]) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn || null);
    } catch {
      // Ignore unsupported actions
    }
  });

  return () => {
    actions.forEach(([action]) => {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {
        // Ignore
      }
    });
  };
}
