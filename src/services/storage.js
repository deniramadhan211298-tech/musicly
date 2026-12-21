import { APP_CONFIG } from '../config/sources';

const STORES = {
  playlists: 'playlists',
  likedSongs: 'likedSongs',
  history: 'history',
  searchCache: 'searchCache',
  streamCache: 'streamCache',
};

let dbPromise = null;

function openDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(APP_CONFIG.dbName, APP_CONFIG.dbVersion);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORES.playlists)) {
          db.createObjectStore(STORES.playlists, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.likedSongs)) {
          db.createObjectStore(STORES.likedSongs, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORES.history)) {
          db.createObjectStore(STORES.history, { keyPath: 'historyId' });
        }
        if (!db.objectStoreNames.contains(STORES.searchCache)) {
          db.createObjectStore(STORES.searchCache, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORES.streamCache)) {
          db.createObjectStore(STORES.streamCache, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet(storeName, key) {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAll(storeName) {
  const db = await openDB();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPut(storeName, value) {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(value);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(storeName, key) {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbClear(storeName) {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

// LocalStorage lightweight player state persistence
export function loadPlayerState() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.stateStorageKey);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function savePlayerState(patch) {
  try {
    const current = loadPlayerState();
    const next = { ...current, ...patch };
    localStorage.setItem(APP_CONFIG.stateStorageKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

// Domain storage helpers
export const storage = {
  // Playlists
  async getPlaylists() {
    const items = await idbGetAll(STORES.playlists);
    return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },
  savePlaylist(playlist) {
    return idbPut(STORES.playlists, playlist);
  },
  deletePlaylist(id) {
    return idbDelete(STORES.playlists, id);
  },

  // Liked Songs
  async getLikedSongs() {
    const items = await idbGetAll(STORES.likedSongs);
    return items.sort((a, b) => (b.likedAt || 0) - (a.likedAt || 0));
  },
  putLikedSong(entry) {
    return idbPut(STORES.likedSongs, entry);
  },
  deleteLikedSong(key) {
    return idbDelete(STORES.likedSongs, key);
  },

  // History
  async getHistory() {
    const items = await idbGetAll(STORES.history);
    return items.sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0));
  },
  putHistoryEntry(entry) {
    return idbPut(STORES.history, entry);
  },
  deleteHistoryEntry(historyId) {
    return idbDelete(STORES.history, historyId);
  },
  clearHistory() {
    return idbClear(STORES.history);
  },

  // Search Cache
  async getSearchCache(key) {
    const entry = await idbGet(STORES.searchCache, key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      idbDelete(STORES.searchCache, key);
      return null;
    }
    return entry;
  },
  setSearchCache(key, payload) {
    return idbPut(STORES.searchCache, {
      key,
      ...payload,
      fetchedAt: Date.now(),
      expiresAt: Date.now() + APP_CONFIG.searchCacheTtlMs,
    });
  },
  clearSearchCache() {
    return idbClear(STORES.searchCache);
  },

  // Stream Cache
  async getStreamCache(key) {
    const entry = await idbGet(STORES.streamCache, key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      idbDelete(STORES.streamCache, key);
      return null;
    }
    return entry;
  },
  setStreamCache(key, data) {
    return idbPut(STORES.streamCache, {
      key,
      ...data,
      fetchedAt: Date.now(),
      expiresAt: Date.now() + APP_CONFIG.streamCacheTtlMs,
    });
  },
  deleteStreamCache(key) {
    return idbDelete(STORES.streamCache, key);
  },
};
