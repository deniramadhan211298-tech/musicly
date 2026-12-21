import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

let ytApiPromise = null;

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('NO_WINDOW'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      ytApiPromise = null;
      reject(new Error('YT_API_LOAD_FAILED'));
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

/**
 * Clean frameless YouTube Exact engine docked smoothly inside:
 * 1) Desktop Spotify Right "Now Playing" Panel (when panel is open & sheet closed)
 * 2) Full-screen Spotify NowPlayingSheet (when sheet is open)
 * 3) Clean rounded mini artwork slot on bottom-left of Mobile Mini Player (when collapsed)
 *
 * ZERO cramped corner popup, ZERO YouTube red seekbar clutter, ZERO CC button!
 */
export const YouTubeEngine = forwardRef(function YouTubeEngine(
  { active, track, isSheetOpen, isPanelOpen, onStateChange, onError, onOpenSheet },
  ref
) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const readyRef = useRef(false);
  const pendingVideoRef = useRef(null);
  const [apiError, setApiError] = useState(false);

  const callbacksRef = useRef({ onStateChange, onError });
  callbacksRef.current = { onStateChange, onError };

  useEffect(() => {
    if (!active || playerRef.current) return;
    let cancelled = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || playerRef.current) return;
        const mount = document.createElement('div');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(mount);

        playerRef.current = new YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: pendingVideoRef.current?.id || track?.id || undefined,
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            controls: 0, // Clean Spotify-style: Musicly Bottom Player Bar controls playback!
            iv_load_policy: 3, // No annotations / cards
            disablekb: 1,
            fs: 0,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              readyRef.current = true;
              const pending = pendingVideoRef.current;
              if (pending) {
                try {
                  if (typeof pending.volume === 'number') {
                    e.target.setVolume(Math.round(pending.volume * 100));
                  }
                  if (pending.muted) e.target.mute();
                  else e.target.unMute();
                  e.target.loadVideoById(pending.id);
                  e.target.playVideo();
                } catch {
                  // Ignore init race
                }
                pendingVideoRef.current = null;
              } else {
                e.target.playVideo?.();
              }
            },
            onStateChange: (e) => {
              callbacksRef.current.onStateChange?.(e.data, e.target);
            },
            onError: (e) => {
              callbacksRef.current.onError?.(e.data);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setApiError(true);
          callbacksRef.current.onError?.(-1);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  useImperativeHandle(ref, () => ({
    loadVideo(id, { volume = 0.85, muted = false } = {}) {
      if (!id) return;
      if (playerRef.current && readyRef.current && typeof playerRef.current.loadVideoById === 'function') {
        try {
          playerRef.current.setVolume(Math.round(volume * 100));
          if (muted) playerRef.current.mute();
          else playerRef.current.unMute();
          playerRef.current.loadVideoById(id);
          playerRef.current.playVideo();
        } catch {
          pendingVideoRef.current = { id, volume, muted };
        }
      } else {
        pendingVideoRef.current = { id, volume, muted };
      }
    },
    play() {
      try {
        playerRef.current?.playVideo?.();
      } catch {
        // Ignore
      }
    },
    pause() {
      try {
        playerRef.current?.pauseVideo?.();
      } catch {
        // Ignore
      }
    },
    stop() {
      try {
        playerRef.current?.stopVideo?.();
      } catch {
        // Ignore
      }
    },
    seekTo(sec) {
      try {
        playerRef.current?.seekTo?.(Math.max(0, Number(sec) || 0), true);
      } catch {
        // Ignore
      }
    },
    setVolume(vol, muted = false) {
      if (!playerRef.current || !readyRef.current) return;
      try {
        playerRef.current.setVolume(Math.round(Math.max(0, Math.min(1, vol)) * 100));
        if (muted) playerRef.current.mute();
        else playerRef.current.unMute();
      } catch {
        // Ignore
      }
    },
    getCurrentTime() {
      try {
        return Number(playerRef.current?.getCurrentTime?.()) || 0;
      } catch {
        return 0;
      }
    },
    getDuration() {
      try {
        return Number(playerRef.current?.getDuration?.()) || 0;
      } catch {
        return 0;
      }
    },
  }));

  if (!active) return null;

  // Seamless CSS positioning — NEVER unmounts the iframe so playback NEVER stops across tabs!
  let placementClass = '';
  if (isSheetOpen) {
    // Centered inside the Full-Screen Spotify NowPlayingSheet artwork zone
    placementClass =
      'fixed z-[75] left-1/2 top-[calc(env(safe-area-inset-top)+104px)] -translate-x-1/2 w-[min(calc(100vw-48px),400px)] aspect-video rounded-2xl shadow-2xl ring-1 ring-white/15';
  } else if (isPanelOpen) {
    // Pixel-aligned at top of Desktop Spotify Right Panel; on mobile sits cleanly inside Mini Player thumbnail slot
    placementClass =
      'fixed z-[46] left-[19px] bottom-[calc(80px+env(safe-area-inset-bottom))] h-[44px] w-[44px] rounded-xl md:left-auto md:bottom-auto md:right-6 md:top-[128px] md:h-auto md:w-[272px] xl:w-[308px] md:aspect-video md:rounded-2xl md:shadow-xl md:ring-1 md:ring-white/10';
  } else {
    // Panel collapsed -> clean compact thumbnail inside Mini Player (mobile) / unobtrusive mini badge (desktop)
    placementClass =
      'fixed z-[46] left-[19px] bottom-[calc(80px+env(safe-area-inset-bottom))] h-[44px] w-[44px] rounded-xl md:left-auto md:right-5 md:bottom-[98px] md:h-[58px] md:w-[104px] md:rounded-xl md:shadow-lg md:ring-1 md:ring-white/10';
  }

  return (
    <div
      className={`overflow-hidden bg-[#0b0f19] transition-all duration-300 ease-out ${placementClass}`}
      onClick={() => {
        if (!isSheetOpen && window.innerWidth < 768) {
          onOpenSheet?.();
        }
      }}
    >
      {apiError ? (
        <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] text-rose-300">
          Error
        </div>
      ) : (
        <div ref={containerRef} className="h-full w-full" />
      )}
    </div>
  );
});
