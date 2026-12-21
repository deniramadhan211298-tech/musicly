import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  registerMediaSessionHandlers,
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPosition,
} from '../services/mediaSession';
import { findFallbackTrack, resolveStreamUrl } from '../services/musicApi';
import { loadPlayerState, savePlayerState } from '../services/storage';
import { getTrackKey } from '../utils/format';
import { useLibrary } from './LibraryContext';
import { useToast } from './ToastContext';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { showToast } = useToast();
  const { recordHistory } = useLibrary();

  const initial = useRef(loadPlayerState()).current;
  const audioRef = useRef(null);
  const recoveryRef = useRef({ key: '', attempts: 0 });
  const prefetchedRef = useRef(new Set());
  const playRequestIdRef = useRef(0);

  const [currentTrack, setCurrentTrack] = useState(initial.lastTrack || null);
  const [queue, setQueue] = useState(Array.isArray(initial.queue) ? initial.queue : []);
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
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  // Sync latest refs for media session / audio event handlers
  const stateRef = useRef({});
  stateRef.current = { currentTrack, queue, queueIndex, shuffle, repeat, isPlaying, volume, isMuted };

  // Persist lightweight state to LocalStorage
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

  // Apply volume & mute to HTML5 audio element
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume));
    audioRef.current.muted = isMuted;
  }, [volume, isMuted]);

  // Pre-fetch next track stream URL for instant iOS locked-screen track transition
  const prefetchNext = useCallback((list, idx) => {
    if (!Array.isArray(list) || list.length <= 1) return;
    const nextIdx = (idx + 1) % list.length;
    const nextTrack = list[nextIdx];
    if (!nextTrack) return;
    const key = getTrackKey(nextTrack);
    if (prefetchedRef.current.has(key) || nextTrack.source === 'audius') return;
    prefetchedRef.current.add(key);
    resolveStreamUrl(nextTrack).catch(() => {});
  }, []);

  const loadAndPlay = useCallback(
    async (track, { forceRefresh = false, record = true } = {}) => {
      if (!track || !track.id || !audioRef.current) return;
      const reqId = ++playRequestIdRef.current;
      const audio = audioRef.current;
      const key = getTrackKey(track);

      if (!forceRefresh) {
        recoveryRef.current = { key, attempts: 0 };
      }

      setCurrentTrack(track);
      setIsLoading(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      updateMediaSessionMetadata(track);

      try {
        const resolved = await resolveStreamUrl(track, { forceRefresh });
        if (reqId !== playRequestIdRef.current) return;

        if (!resolved?.streamUrl) {
          throw new Error('NO_STREAM');
        }

        const updatedTrack = {
          ...track,
          streamUrl: resolved.streamUrl,
          streamType: resolved.mimeType || track.streamType,
          sourceInstance: resolved.sourceInstance || track.sourceInstance,
        };
        setCurrentTrack(updatedTrack);

        audio.src = resolved.streamUrl;
        audio.load();
        await audio.play();

        if (reqId !== playRequestIdRef.current) return;
        setIsPlaying(true);
        setIsLoading(false);
        updateMediaSessionPlaybackState(true);

        if (record) recordHistory(updatedTrack);
        prefetchNext(stateRef.current.queue, stateRef.current.queueIndex);
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;

        // Autoplay blocked by browser policy
        if (err?.name === 'NotAllowedError') {
          setIsLoading(false);
          setIsPlaying(false);
          showToast('Ketuk tombol Play untuk mulai memutar audio di perangkat ini.', 'info');
          return;
        }

        // Recovery attempt 1: refresh stream / alternate instance
        if (recoveryRef.current.key === key && recoveryRef.current.attempts < 1) {
          recoveryRef.current.attempts += 1;
          showToast('Mencoba server audio cadangan...', 'info', 2500);
          return loadAndPlay(track, { forceRefresh: true, record });
        }

        // Recovery attempt 2: find matching playable Audius/iTunes fallback track
        if (recoveryRef.current.attempts < 2 && track.source !== 'itunes') {
          recoveryRef.current.attempts = 2;
          const fallback = await findFallbackTrack(track);
          if (reqId !== playRequestIdRef.current) return;
          if (fallback && getTrackKey(fallback) !== key) {
            showToast(`Sumber utama sibuk, beralih ke ${fallback.source === 'audius' ? 'Audius HQ' : 'Preview'}`, 'info');
            return loadAndPlay(fallback, { forceRefresh: false, record: true });
          }
        }

        setIsLoading(false);
        setIsPlaying(false);
        updateMediaSessionPlaybackState(false);
        showToast('Semua sumber audio sedang sibuk untuk lagu ini. Coba lagu lain.', 'error', 4500);
      }
    },
    [prefetchNext, recordHistory, showToast]
  );

  const playTrack = useCallback(
    (track, newQueue = null) => {
      if (!track) return;
      const targetKey = getTrackKey(track);

      if (newQueue && Array.isArray(newQueue) && newQueue.length > 0) {
        setQueue(newQueue);
        const idx = newQueue.findIndex((t) => getTrackKey(t) === targetKey);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        const existingIdx = queue.findIndex((t) => getTrackKey(t) === targetKey);
        if (existingIdx >= 0) {
          setQueueIndex(existingIdx);
        } else {
          const nextQueue = [track, ...queue];
          setQueue(nextQueue);
          setQueueIndex(0);
        }
      }

      loadAndPlay(track);
    },
    [loadAndPlay, queue]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    const active = stateRef.current.currentTrack;
    if (!audio || !active) return;

    if (!audio.src) {
      await loadAndPlay(active, { record: false });
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        updateMediaSessionPlaybackState(true);
      } catch {
        await loadAndPlay(active, { forceRefresh: true, record: false });
      }
    } else {
      audio.pause();
      setIsPlaying(false);
      updateMediaSessionPlaybackState(false);
    }
  }, [loadAndPlay]);

  const playNext = useCallback(() => {
    const { queue: list, queueIndex: idx, shuffle: isShuffle, repeat: rep } = stateRef.current;
    if (!list || list.length === 0) return;

    if (rep === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }

    let nextIdx = idx + 1;
    if (isShuffle && list.length > 1) {
      let rand = idx;
      while (rand === idx) {
        rand = Math.floor(Math.random() * list.length);
      }
      nextIdx = rand;
    } else if (nextIdx >= list.length) {
      if (rep === 'all') {
        nextIdx = 0;
      } else {
        setIsPlaying(false);
        updateMediaSessionPlaybackState(false);
        return;
      }
    }

    setQueueIndex(nextIdx);
    loadAndPlay(list[nextIdx]);
  }, [loadAndPlay]);

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    const { queue: list, queueIndex: idx } = stateRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (!list || list.length === 0) return;
    const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
    setQueueIndex(prevIdx);
    loadAndPlay(list[prevIdx]);
  }, [loadAndPlay]);

  const seekTo = useCallback((time) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) ? audio.duration : stateRef.current.currentTrack?.duration || 0;
    const safe = Math.max(0, Math.min(max || 0, Number(time) || 0));
    audio.currentTime = safe;
    setCurrentTime(safe);
    updateMediaSessionPosition({ duration: max, position: safe });
  }, []);

  const setVolume = useCallback((val) => {
    const v = Math.max(0, Math.min(1, Number(val)));
    setVolumeState(v);
    if (v > 0 && isMuted) setIsMuted(false);
  }, [isMuted]);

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
    showToast('Memuat ulang stream audio...', 'info');
    loadAndPlay(active, { forceRefresh: true, record: false });
  }, [loadAndPlay]);

  // Register Media Session API handlers for iOS Lock Screen / Control Center / AirPods
  useEffect(() => {
    return registerMediaSessionHandlers({
      onPlay: () => {
        if (audioRef.current?.paused) togglePlay();
      },
      onPause: () => {
        if (audioRef.current && !audioRef.current.paused) togglePlay();
      },
      onPrev: () => playPrev(),
      onNext: () => playNext(),
      onSeekTo: (details) => {
        if (details && typeof details.seekTime === 'number') {
          seekTo(details.seekTime);
        }
      },
      onSeekBackward: (details) => {
        const step = details?.seekOffset || 10;
        seekTo((audioRef.current?.currentTime || 0) - step);
      },
      onSeekForward: (details) => {
        const step = details?.seekOffset || 10;
        seekTo((audioRef.current?.currentTime || 0) + step);
      },
    });
  }, [playNext, playPrev, seekTo, togglePlay]);

  // Audio Element event bindings
  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime || 0);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      updateMediaSessionPosition({
        duration: audio.duration,
        position: audio.currentTime,
      });
    }
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
  };

  const handleEnded = () => {
    const { repeat: rep, queue: list, queueIndex: idx } = stateRef.current;
    if (rep === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (list.length > 1 || rep === 'all') {
      playNext();
    } else {
      setIsPlaying(false);
      updateMediaSessionPlaybackState(false);
      if (idx === list.length - 1) setCurrentTime(0);
    }
  };

  const handleError = () => {
    const active = stateRef.current.currentTrack;
    if (!active || !audioRef.current?.src) return;
    const key = getTrackKey(active);
    if (recoveryRef.current.key === key && recoveryRef.current.attempts < 2) {
      recoveryRef.current.attempts += 1;
      loadAndPlay(active, { forceRefresh: true, record: false });
    } else {
      setIsLoading(false);
      setIsPlaying(false);
      showToast('Koneksi audio terputus. Coba ketuk ulang atau ganti server.', 'error');
    }
  };

  const value = {
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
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
  };

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* Persistent singleton HTML5 Audio element — never unmounts across SPA navigation.
          playsInline + x-webkit-airplay ensure iOS Safari background audio compatibility. */}
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        x-webkit-airplay="allow"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={() => {
          setIsPlaying(true);
          setIsLoading(false);
          updateMediaSessionPlaybackState(true);
        }}
        onPause={() => {
          setIsPlaying(false);
          updateMediaSessionPlaybackState(false);
        }}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onEnded={handleEnded}
        onError={handleError}
        className="hidden"
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
