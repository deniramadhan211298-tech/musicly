import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { YouTubeEngine } from '../components/YouTubeEngine';
import {
  registerMediaSessionHandlers,
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPosition,
} from '../services/mediaSession';
import { resolveStreamUrl } from '../services/musicApi';
import { loadPlayerState, savePlayerState } from '../services/storage';
import { getTrackKey, isYouTubeSource } from '../utils/format';
import { useLibrary } from './LibraryContext';
import { useToast } from './ToastContext';

const PlayerContext = createContext(null);
const PlaybackProgressContext = createContext({ currentTime: 0, duration: 0 });

const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;

export function PlayerProvider({ children }) {
  const { showToast } = useToast();
  const { recordHistory } = useLibrary();

  const initial = useRef(loadPlayerState()).current;
  const audioRef = useRef(null);
  const ytRef = useRef(null);
  const recoveryRef = useRef({ key: '', attempts: 0 });
  const prefetchedRef = useRef(new Set());
  const playRequestIdRef = useRef(0);
  const lastMediaSyncRef = useRef(0);
  const intendedPlayingRef = useRef(false);
  const stallTimerRef = useRef(null);

  const [currentTrack, setCurrentTrack] = useState(
    initial.lastTrack?.source === 'itunes' ? null : initial.lastTrack || null
  );
  const [engineMode, setEngineMode] = useState(() =>
    isYouTubeSource(initial.lastTrack?.source) ? 'youtube' : 'html5'
  );
  const [ytActive, setYtActive] = useState(false);
  const [queue, setQueue] = useState(
    Array.isArray(initial.queue) ? initial.queue.filter((t) => t && t.source !== 'itunes') : []
  );
  const [queueIndex, setQueueIndex] = useState(
    Number.isInteger(initial.queueIndex) ? initial.queueIndex : -1
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initial.lastTrack?.duration || 0);
  const [volume, setVolumeState] = useState(
    typeof initial.volume === 'number' ? initial.volume : 0.85
  );
  const [isMuted, setIsMuted] = useState(Boolean(initial.isMuted));
  const [shuffle, setShuffle] = useState(Boolean(initial.shuffle));
  const [repeat, setRepeat] = useState(
    ['off', 'all', 'one'].includes(initial.repeat) ? initial.repeat : 'off'
  );
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isNowPlayingPanelOpen, setIsNowPlayingPanelOpen] = useState(true);
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  const stateRef = useRef({});
  stateRef.current = {
    currentTrack,
    engineMode,
    queue,
    queueIndex,
    shuffle,
    repeat,
    isPlaying,
    volume,
    isMuted,
  };

  useEffect(() => {
    savePlayerState({
      lastTrack: currentTrack,
      queue: queue.slice(0, 60),
      queueIndex,
      volume,
      isMuted,
      shuffle,
      repeat,
    });
  }, [currentTrack, queue, queueIndex, volume, isMuted, shuffle, repeat]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume));
      audioRef.current.muted = isMuted;
    }
    if (ytRef.current) {
      ytRef.current.setVolume(volume, isMuted);
    }
  }, [volume, isMuted]);

  // Smooth progress polling for Exact mode
  useEffect(() => {
    if (engineMode !== 'youtube' || !isPlaying) return undefined;
    const timer = setInterval(() => {
      if (!ytRef.current) return;
      const t = ytRef.current.getCurrentTime();
      const d = ytRef.current.getDuration();
      setCurrentTime(t);
      if (d > 0) {
        setDuration(d);
        const now = Date.now();
        if (now - lastMediaSyncRef.current > 1000) {
          lastMediaSyncRef.current = now;
          updateMediaSessionPosition({ duration: d, position: t });
        }
      }
    }, 300);
    return () => clearInterval(timer);
  }, [engineMode, isPlaying]);

  // ANTI-STOP MOBILE PLAYBACK GUARD:
  // If audio drops unexpectedly during mobile background/foreground switch, auto-resume cleanly
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (!intendedPlayingRef.current || !stateRef.current.currentTrack) return;

      if (stateRef.current.engineMode === 'html5' && audioRef.current?.paused) {
        audioRef.current.play().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    };
  }, []);

  const clearStallTimer = () => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  };

  const stopHtml5 = useCallback(() => {
    clearStallTimer();
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch {
      // Ignore
    }
  }, []);

  const stopYouTube = useCallback(() => {
    try {
      ytRef.current?.pause();
      ytRef.current?.stop();
    } catch {
      // Ignore
    }
  }, []);

  const prefetchNext = useCallback((list, idx) => {
    if (!Array.isArray(list) || list.length <= 1) return;
    const nextIdx = (idx + 1) % list.length;
    const nextTrack = list[nextIdx];
    if (!nextTrack || isYouTubeSource(nextTrack.source)) return;
    const key = getTrackKey(nextTrack);
    if (prefetchedRef.current.has(key)) return;
    prefetchedRef.current.add(key);

    if (nextTrack.source === 'audius' && nextTrack.streamUrl) {
      fetch(nextTrack.streamUrl, { headers: { Range: 'bytes=0-1' }, mode: 'cors' }).catch(() => {});
    }
  }, []);

  const loadAndPlay = useCallback(
    async (track, { forceRefresh = false, record = true } = {}) => {
      if (!track || !track.id) return;
      const reqId = ++playRequestIdRef.current;
      const key = getTrackKey(track);

      if (!forceRefresh) {
        recoveryRef.current = { key, attempts: 0 };
      }

      clearStallTimer();
      intendedPlayingRef.current = true;
      setCurrentTrack(track);
      setIsLoading(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      updateMediaSessionMetadata(track);

      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
        setIsNowPlayingPanelOpen(true);
      }

      // Engine 1: Exact Full Version (clean frameless YouTube inside Spotify Panel / Sheet)
      if (isYouTubeSource(track.source)) {
        stopHtml5();
        setEngineMode('youtube');
        setYtActive(true);
        ytRef.current?.loadVideo(track.id, {
          volume: stateRef.current.volume,
          muted: stateRef.current.isMuted,
        });
        if (record) recordHistory(track);
        return;
      }

      // Engine 2: HTML5 <audio playsInline> (Audius Full MP3 — Ad-Free + iOS Lock-Screen BG Play!)
      stopYouTube();
      setEngineMode('html5');
      setYtActive(false);

      const audio = audioRef.current;
      if (!audio) return;

      try {
        let resolvedUrl = null;
        let resolvedMime = track.streamType;
        let resolvedInstance = track.sourceInstance;

        if (!forceRefresh && track.source === 'audius' && track.streamUrl) {
          resolvedUrl = track.streamUrl;
        } else {
          const resolved = await resolveStreamUrl(track, { forceRefresh });
          if (reqId !== playRequestIdRef.current) return;
          if (!resolved?.streamUrl) throw new Error('NO_STREAM');
          resolvedUrl = resolved.streamUrl;
          resolvedMime = resolved.mimeType || resolvedMime;
          resolvedInstance = resolved.sourceInstance || resolvedInstance;
        }

        const updatedTrack = {
          ...track,
          streamUrl: resolvedUrl,
          streamType: resolvedMime,
          sourceInstance: resolvedInstance,
        };

        if (audio.src !== resolvedUrl) {
          audio.src = resolvedUrl;
          audio.load();
        }
        await audio.play();

        if (reqId !== playRequestIdRef.current) return;
        setCurrentTrack(updatedTrack);
        setIsPlaying(true);
        setIsLoading(false);
        updateMediaSessionPlaybackState(true);

        if (record) recordHistory(updatedTrack);
        prefetchNext(stateRef.current.queue, stateRef.current.queueIndex);
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;

        if (err?.name === 'NotAllowedError') {
          intendedPlayingRef.current = false;
          setIsLoading(false);
          setIsPlaying(false);
          showToast('Ketuk tombol Play untuk mulai memutar audio di perangkat ini.', 'info');
          return;
        }

        if (recoveryRef.current.key === key && recoveryRef.current.attempts < 1) {
          recoveryRef.current.attempts += 1;
          showToast('Menyambung ke server Audius cadangan...', 'info', 2200);
          return loadAndPlay(track, { forceRefresh: true, record });
        }

        intendedPlayingRef.current = false;
        setIsLoading(false);
        setIsPlaying(false);
        updateMediaSessionPlaybackState(false);
        showToast('Stream Full MP3 sedang sibuk. Coba ketuk ulang.', 'error', 4000);
      }
    },
    [prefetchNext, recordHistory, showToast, stopHtml5, stopYouTube]
  );

  // When switching from html5 -> youtube, trigger load on newly mounted engine
  useEffect(() => {
    if (ytActive && engineMode === 'youtube' && currentTrack && isYouTubeSource(currentTrack.source)) {
      ytRef.current?.loadVideo(currentTrack.id, {
        volume: stateRef.current.volume,
        muted: stateRef.current.isMuted,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytActive]);

  const playTrack = useCallback(
    (track, newQueue = null) => {
      if (!track) return;
      const targetKey = getTrackKey(track);

      if (newQueue && Array.isArray(newQueue) && newQueue.length > 0) {
        setQueue(newQueue);
        const idx = newQueue.findIndex((t) => getTrackKey(t) === targetKey);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        setQueue((prev) => {
          const existingIdx = prev.findIndex((t) => getTrackKey(t) === targetKey);
          if (existingIdx >= 0) {
            setQueueIndex(existingIdx);
            return prev;
          }
          setQueueIndex(0);
          return [track, ...prev];
        });
      }

      loadAndPlay(track);
    },
    [loadAndPlay]
  );

  const togglePlay = useCallback(async () => {
    const active = stateRef.current.currentTrack;
    if (!active) return;

    if (stateRef.current.engineMode === 'youtube') {
      if (!ytActive) {
        loadAndPlay(active, { record: false });
        return;
      }
      if (stateRef.current.isPlaying) {
        intendedPlayingRef.current = false;
        ytRef.current?.pause();
        setIsPlaying(false);
        updateMediaSessionPlaybackState(false);
      } else {
        intendedPlayingRef.current = true;
        ytRef.current?.play();
        setIsPlaying(true);
        updateMediaSessionPlaybackState(true);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.src) {
      await loadAndPlay(active, { record: false });
      return;
    }
    if (audio.paused) {
      intendedPlayingRef.current = true;
      try {
        await audio.play();
        setIsPlaying(true);
        updateMediaSessionPlaybackState(true);
      } catch {
        await loadAndPlay(active, { forceRefresh: true, record: false });
      }
    } else {
      intendedPlayingRef.current = false;
      audio.pause();
      setIsPlaying(false);
      updateMediaSessionPlaybackState(false);
    }
  }, [loadAndPlay, ytActive]);

  const playNext = useCallback(() => {
    const { queue: list, queueIndex: idx, shuffle: isShuffle, repeat: rep } = stateRef.current;
    if (!list || list.length === 0) return;

    if (rep === 'one') {
      if (stateRef.current.engineMode === 'youtube') {
        ytRef.current?.seekTo(0);
        ytRef.current?.play();
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    let nextIdx = idx + 1;
    if (isShuffle && list.length > 1) {
      let rand = idx;
      while (rand === idx) rand = Math.floor(Math.random() * list.length);
      nextIdx = rand;
    } else if (nextIdx >= list.length) {
      if (rep === 'all') nextIdx = 0;
      else {
        intendedPlayingRef.current = false;
        setIsPlaying(false);
        updateMediaSessionPlaybackState(false);
        return;
      }
    }

    setQueueIndex(nextIdx);
    loadAndPlay(list[nextIdx]);
  }, [loadAndPlay]);

  const playPrev = useCallback(() => {
    const cur =
      stateRef.current.engineMode === 'youtube'
        ? ytRef.current?.getCurrentTime() || 0
        : audioRef.current?.currentTime || 0;

    if (cur > 3) {
      if (stateRef.current.engineMode === 'youtube') ytRef.current?.seekTo(0);
      else if (audioRef.current) audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const { queue: list, queueIndex: idx } = stateRef.current;
    if (!list || list.length === 0) return;
    const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
    setQueueIndex(prevIdx);
    loadAndPlay(list[prevIdx]);
  }, [loadAndPlay]);

  const seekTo = useCallback((time) => {
    const safeMax =
      stateRef.current.engineMode === 'youtube'
        ? ytRef.current?.getDuration() || stateRef.current.currentTrack?.duration || 0
        : Number.isFinite(audioRef.current?.duration)
        ? audioRef.current.duration
        : stateRef.current.currentTrack?.duration || 0;

    const safe = Math.max(0, Math.min(safeMax || 0, Number(time) || 0));
    if (stateRef.current.engineMode === 'youtube') {
      ytRef.current?.seekTo(safe);
    } else if (audioRef.current) {
      audioRef.current.currentTime = safe;
    }
    setCurrentTime(safe);
    updateMediaSessionPosition({ duration: safeMax, position: safe });
  }, []);

  const setVolume = useCallback(
    (val) => {
      const v = Math.max(0, Math.min(1, Number(val)));
      setVolumeState(v);
      if (v > 0 && isMuted) setIsMuted(false);
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => setIsMuted((prev) => !prev), []);
  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);
  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (track) => {
      if (!track) return;
      setQueue((prev) => {
        if (prev.some((t) => getTrackKey(t) === getTrackKey(track))) {
          showToast('Lagu sudah ada di antrean', 'info');
          return prev;
        }
        showToast('Ditambahkan ke antrean putar', 'success');
        return [...prev, track];
      });
    },
    [showToast]
  );

  const removeFromQueue = useCallback((index) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
    setQueueIndex((prevIdx) => {
      if (index < prevIdx) return prevIdx - 1;
      if (index === prevIdx) return Math.max(0, prevIdx - 1);
      return prevIdx;
    });
  }, []);

  const clearQueue = useCallback(() => {
    const active = stateRef.current.currentTrack;
    if (active) {
      setQueue([active]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(-1);
    }
    showToast('Antrean dibersihkan', 'info');
  }, [showToast]);

  const retryCurrentStream = useCallback(() => {
    const active = stateRef.current.currentTrack;
    if (!active) return;
    showToast('Memuat ulang lagu yang sama...', 'info');
    loadAndPlay(active, { forceRefresh: true, record: false });
  }, [loadAndPlay]);

  useEffect(() => {
    return registerMediaSessionHandlers({
      onPlay: () => {
        if (!stateRef.current.isPlaying) togglePlay();
      },
      onPause: () => {
        if (stateRef.current.isPlaying) togglePlay();
      },
      onPrev: () => playPrev(),
      onNext: () => playNext(),
      onSeekTo: (details) => {
        if (details && typeof details.seekTime === 'number') seekTo(details.seekTime);
      },
      onSeekBackward: (details) => {
        const cur =
          stateRef.current.engineMode === 'youtube'
            ? ytRef.current?.getCurrentTime() || 0
            : audioRef.current?.currentTime || 0;
        seekTo(cur - (details?.seekOffset || 10));
      },
      onSeekForward: (details) => {
        const cur =
          stateRef.current.engineMode === 'youtube'
            ? ytRef.current?.getCurrentTime() || 0
            : audioRef.current?.currentTime || 0;
        seekTo(cur + (details?.seekOffset || 10));
      },
    });
  }, [playNext, playPrev, seekTo, togglePlay]);

  const handleYtStateChange = useCallback(
    (state, target) => {
      if (stateRef.current.engineMode !== 'youtube') return;
      if (state === YT_PLAYING) {
        setIsPlaying(true);
        setIsLoading(false);
        const d = Number(target?.getDuration?.()) || 0;
        if (d > 0) setDuration(d);
        updateMediaSessionPlaybackState(true);
      } else if (state === YT_PAUSED) {
        setIsPlaying(false);
        setIsLoading(false);
        updateMediaSessionPlaybackState(false);
      } else if (state === YT_BUFFERING) {
        setIsLoading(true);
      } else if (state === YT_ENDED) {
        if (stateRef.current.repeat === 'one') {
          target?.seekTo?.(0, true);
          target?.playVideo?.();
        } else if (stateRef.current.queue.length > 1 || stateRef.current.repeat === 'all') {
          playNext();
        } else {
          intendedPlayingRef.current = false;
          setIsPlaying(false);
          updateMediaSessionPlaybackState(false);
        }
      }
    },
    [playNext]
  );

  const handleYtError = useCallback(
    (code) => {
      if (stateRef.current.engineMode !== 'youtube') return;
      setIsLoading(false);
      setIsPlaying(false);
      intendedPlayingRef.current = false;
      if (code === 101 || code === 150) {
        showToast(
          'Pemilik video membatasi pemutaran di luar YouTube. Coba pilih versi lain dari daftar!',
          'error',
          5000
        );
      } else {
        showToast('Video gagal dimuat. Coba ketuk ulang atau pilih versi lain.', 'error', 4000);
      }
    },
    [showToast]
  );

  const handleTimeUpdate = () => {
    if (stateRef.current.engineMode !== 'html5') return;
    clearStallTimer();
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime || 0);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      const now = Date.now();
      if (now - lastMediaSyncRef.current > 1000) {
        lastMediaSyncRef.current = now;
        updateMediaSessionPosition({
          duration: audio.duration,
          position: audio.currentTime,
        });
      }
    }
  };

  // Anti-stall soft recovery: if network hiccups on mobile, gently nudge play after 6s
  const handleStalled = () => {
    if (stateRef.current.engineMode !== 'html5' || !intendedPlayingRef.current) return;
    setIsLoading(true);
    clearStallTimer();
    stallTimerRef.current = setTimeout(() => {
      const audio = audioRef.current;
      if (audio && intendedPlayingRef.current && audio.readyState < 3) {
        audio.play().catch(() => {});
      }
    }, 6000);
  };

  const handleLoadedMetadata = () => {
    if (stateRef.current.engineMode !== 'html5') return;
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
  };

  const handleEnded = () => {
    if (stateRef.current.engineMode !== 'html5') return;
    const { repeat: rep, queue: list, queueIndex: idx } = stateRef.current;
    if (rep === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (list.length > 1 || rep === 'all') {
      playNext();
    } else {
      intendedPlayingRef.current = false;
      setIsPlaying(false);
      updateMediaSessionPlaybackState(false);
      if (idx === list.length - 1) setCurrentTime(0);
    }
  };

  const handleError = () => {
    if (stateRef.current.engineMode !== 'html5') return;
    const active = stateRef.current.currentTrack;
    if (!active || !audioRef.current?.src) return;
    const key = getTrackKey(active);
    if (recoveryRef.current.key === key && recoveryRef.current.attempts < 1) {
      recoveryRef.current.attempts += 1;
      loadAndPlay(active, { forceRefresh: true, record: false });
    } else {
      intendedPlayingRef.current = false;
      setIsLoading(false);
      setIsPlaying(false);
      showToast('Koneksi audio terputus. Coba ketuk ulang.', 'error');
    }
  };

  const value = useMemo(
    () => ({
      currentTrack,
      engineMode,
      ytActive,
      queue,
      queueIndex,
      isPlaying,
      isLoading,
      volume,
      isMuted,
      shuffle,
      repeat,
      isNowPlayingOpen,
      setIsNowPlayingOpen,
      isNowPlayingPanelOpen,
      setIsNowPlayingPanelOpen,
      isQueueOpen,
      setIsQueueOpen,
      playTrack,
      togglePlay,
      playNext,
      playPrev,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      removeFromQueue,
      clearQueue,
      retryCurrentStream,
    }),
    [
      currentTrack,
      engineMode,
      ytActive,
      queue,
      queueIndex,
      isPlaying,
      isLoading,
      volume,
      isMuted,
      shuffle,
      repeat,
      isNowPlayingOpen,
      isNowPlayingPanelOpen,
      isQueueOpen,
      playTrack,
      togglePlay,
      playNext,
      playPrev,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      removeFromQueue,
      clearQueue,
      retryCurrentStream,
    ]
  );

  const progressValue = useMemo(() => ({ currentTime, duration }), [currentTime, duration]);

  return (
    <PlayerContext.Provider value={value}>
      <PlaybackProgressContext.Provider value={progressValue}>
        {children}
      </PlaybackProgressContext.Provider>

      {/* Engine 1: Persistent HTML5 <audio playsInline> — Ad-Free + iOS Lock-Screen BG Play */}
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        x-webkit-airplay="allow"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onStalled={handleStalled}
        onPlay={() => {
          if (stateRef.current.engineMode !== 'html5') return;
          clearStallTimer();
          setIsPlaying(true);
          setIsLoading(false);
          updateMediaSessionPlaybackState(true);
        }}
        onPause={() => {
          if (stateRef.current.engineMode !== 'html5') return;
          setIsPlaying(false);
          updateMediaSessionPlaybackState(false);
        }}
        onWaiting={() => {
          if (stateRef.current.engineMode === 'html5') setIsLoading(true);
        }}
        onCanPlay={() => {
          if (stateRef.current.engineMode === 'html5') {
            clearStallTimer();
            setIsLoading(false);
          }
        }}
        onEnded={handleEnded}
        onError={handleError}
        className="hidden"
      />

      {/* Engine 2: Frameless Exact Full Player docked cleanly in Spotify Panel / Sheet / Mini Thumbnail */}
      <YouTubeEngine
        ref={ytRef}
        active={ytActive}
        track={engineMode === 'youtube' ? currentTrack : null}
        isSheetOpen={isNowPlayingOpen}
        isPanelOpen={isNowPlayingPanelOpen}
        onOpenSheet={() => setIsNowPlayingOpen(true)}
        onStateChange={handleYtStateChange}
        onError={handleYtError}
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}

export function usePlaybackProgress() {
  return useContext(PlaybackProgressContext);
}
