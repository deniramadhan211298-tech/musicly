import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Tv2, X } from 'lucide-react';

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

export const YouTubeEngine = forwardRef(function YouTubeEngine(
  { active, track, visible, minimized, onToggleMinimized, onClose, onStateChange, onError },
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
            controls: 1,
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

  // Keep player mounted and visible (NOT display:none) so YouTube & iOS Safari never throttle playback!
  const isCompactCorner = !visible || minimized;

  return (
    <div
      className={`fixed z-[52] overflow-hidden rounded-2xl border border-white/15 bg-[#0f1522]/95 shadow-2xl backdrop-blur-xl transition-all duration-200 ${
        isCompactCorner
          ? 'bottom-[calc(142px+env(safe-area-inset-bottom))] right-3 w-[168px] md:bottom-[98px] md:right-4 md:w-[220px]'
          : 'bottom-[calc(142px+env(safe-area-inset-bottom))] right-3 left-3 sm:left-auto sm:w-[340px] md:bottom-[98px] md:right-5 md:w-[360px]'
      }`}
    >
      {/* Slim Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#151b26]/90 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Tv2 className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <span className="truncate text-[11px] font-semibold text-ink-primary">
            {track?.title || 'YouTube Exact'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleMinimized}
            aria-label={isCompactCorner ? 'Perbesar pemutar' : 'Perkecil pemutar'}
            className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
          >
            {isCompactCorner ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hentikan & tutup pemutar YouTube"
            className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted transition hover:bg-rose-500/20 hover:text-rose-300"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Actual YouTube IFrame container */}
      <div className="relative aspect-video w-full bg-black">
        {apiError ? (
          <div className="flex h-full items-center justify-center p-2 text-center text-[11px] text-rose-300">
            Gagal memuat YouTube Player. Periksa koneksi / ad-blocker.
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}
      </div>
    </div>
  );
});
