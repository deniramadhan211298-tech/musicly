import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { APP_CONFIG, PLAYLIST_GRADIENTS } from '../config/sources';
import { storage } from '../services/storage';
import { createPlaylistId, getTrackKey } from '../utils/format';
import { useToast } from './ToastContext';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const { showToast } = useToast();
  const [playlists, setPlaylists] = useState([]);
  const [likedSongs, setLikedSongs] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [pl, liked, hist] = await Promise.all([
        storage.getPlaylists(),
        storage.getLikedSongs(),
        storage.getHistory(),
      ]);
      if (!active) return;
      setPlaylists(pl);
      setLikedSongs(liked);
      setHistory(hist);
      setIsLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const likedKeySet = useMemo(() => new Set(likedSongs.map((item) => item.key)), [likedSongs]);

  const isLiked = useCallback(
    (track) => {
      if (!track) return false;
      return likedKeySet.has(getTrackKey(track));
    },
    [likedKeySet]
  );

  // Optimistic UI toggle for Liked Songs
  const toggleLike = useCallback(
    async (track) => {
      if (!track || !track.id) return;
      const key = getTrackKey(track);
      const exists = likedKeySet.has(key);

      if (exists) {
        setLikedSongs((prev) => prev.filter((item) => item.key !== key));
        showToast(`Dihapus dari Lagu Disukai`, 'info');
        await storage.deleteLikedSong(key);
      } else {
        const entry = {
          ...track,
          key,
          likedAt: Date.now(),
        };
        setLikedSongs((prev) => [entry, ...prev.filter((item) => item.key !== key)]);
        showToast(`Ditambahkan ke Lagu Disukai`, 'success');
        await storage.putLikedSong(entry);
      }
    },
    [likedKeySet, showToast]
  );

  const createPlaylist = useCallback(
    async ({ name, description = '' }) => {
      const cleanName = String(name || '').trim();
      if (!cleanName) return null;
      const playlist = {
        id: createPlaylistId(),
        name: cleanName,
        description: String(description || '').trim(),
        gradient: PLAYLIST_GRADIENTS[Math.floor(Math.random() * PLAYLIST_GRADIENTS.length)],
        coverUrl: '',
        tracks: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setPlaylists((prev) => [playlist, ...prev]);
      await storage.savePlaylist(playlist);
      showToast(`Playlist "${cleanName}" dibuat`, 'success');
      return playlist;
    },
    [showToast]
  );

  const updatePlaylist = useCallback(
    async (id, { name, description }) => {
      const cleanName = String(name || '').trim();
      if (!cleanName) return;
      let updated = null;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== id) return pl;
          updated = {
            ...pl,
            name: cleanName,
            description: String(description || '').trim(),
            updatedAt: Date.now(),
          };
          return updated;
        })
      );
      if (updated) {
        await storage.savePlaylist(updated);
        showToast(`Playlist "${cleanName}" diperbarui`, 'success');
      }
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    async (id) => {
      const target = playlists.find((p) => p.id === id);
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      await storage.deletePlaylist(id);
      if (target) {
        showToast(`Playlist "${target.name}" dihapus`, 'info');
      }
    },
    [playlists, showToast]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId, track) => {
      if (!track || !track.id) return;
      const key = getTrackKey(track);
      let status = 'added';
      let updatedPl = null;

      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.tracks.some((t) => getTrackKey(t) === key)) {
            status = 'exists';
            return pl;
          }
          const nextTracks = [track, ...pl.tracks];
          updatedPl = {
            ...pl,
            tracks: nextTracks,
            coverUrl: pl.coverUrl || track.thumbnail || '',
            updatedAt: Date.now(),
          };
          return updatedPl;
        })
      );

      if (status === 'exists') {
        showToast('Lagu sudah ada di playlist ini', 'info');
        return;
      }

      if (updatedPl) {
        await storage.savePlaylist(updatedPl);
        showToast(`Ditambahkan ke "${updatedPl.name}"`, 'success');
      }
    },
    [showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId, trackKey) => {
      let updatedPl = null;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const nextTracks = pl.tracks.filter((t) => getTrackKey(t) !== trackKey);
          updatedPl = {
            ...pl,
            tracks: nextTracks,
            coverUrl: nextTracks[0]?.thumbnail || '',
            updatedAt: Date.now(),
          };
          return updatedPl;
        })
      );
      if (updatedPl) {
        await storage.savePlaylist(updatedPl);
        showToast('Lagu dihapus dari playlist', 'info');
      }
    },
    [showToast]
  );

  const recordHistory = useCallback(async (track) => {
    if (!track || !track.id) return;
    const key = getTrackKey(track);
    const historyId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry = { historyId, key, track, playedAt: Date.now() };

    let removedIds = [];
    setHistory((prev) => {
      // Remove duplicate of same track so History stays clean and recent-first
      const dupes = prev.filter((item) => item.key === key);
      removedIds = dupes.map((d) => d.historyId);
      const filtered = prev.filter((item) => item.key !== key);
      const next = [entry, ...filtered];
      if (next.length > APP_CONFIG.maxHistoryItems) {
        const overflow = next.slice(APP_CONFIG.maxHistoryItems);
        removedIds.push(...overflow.map((o) => o.historyId));
        return next.slice(0, APP_CONFIG.maxHistoryItems);
      }
      return next;
    });

    await storage.putHistoryEntry(entry);
    for (const oldId of removedIds) {
      storage.deleteHistoryEntry(oldId);
    }
  }, []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await storage.clearHistory();
    showToast('Riwayat pemutaran dibersihkan', 'info');
  }, [showToast]);

  const value = {
    playlists,
    likedSongs,
    history,
    isLoaded,
    isLiked,
    toggleLike,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    recordHistory,
    clearHistory,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within LibraryProvider');
  return ctx;
}
