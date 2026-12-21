import { API_ENDPOINTS, APP_CONFIG } from '../config/sources';
import { deduplicateTracks, getTrackKey, normalizeQuery } from '../utils/format';
import { storage } from './storage';

let proxyStatus = 'unknown'; // 'unknown' | 'available' | 'unavailable'
const memorySearchCache = new Map();
const MIN_FULL_DURATION_SEC = 45; // Strict full-track filter — ZERO 30-second previews!

function withTimeout(ms = 3800, externalSignal = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
    },
  };
}

function extractVideoId(url = '') {
  const match = url.match(/[?&]v=([^&]+)/) || url.match(/\/watch\/([^?&/]+)/);
  return match ? match[1] : '';
}

function normalizeAudiusTrack(item, host) {
  if (!item || !item.id) return null;
  const duration = Number(item.duration) || 0;
  if (duration < MIN_FULL_DURATION_SEC) return null;

  const artwork =
    item.artwork?.['480x480'] ||
    item.artwork?.['1000x1000'] ||
    item.artwork?.['150x150'] ||
    '';

  return {
    id: String(item.id),
    source: 'audius',
    title: item.title || 'Untitled',
    artist: item.user?.name || item.user?.handle || 'Unknown Artist',
    album: item.genre || 'Audius',
    duration,
    thumbnail: artwork,
    streamUrl: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=${APP_CONFIG.appNameParam}`,
    streamType: 'audio/mpeg',
    sourceInstance: host,
    playCount: Number(item.play_count) || 0,
  };
}

function pickBestAudioStream(streams = []) {
  const valid = streams.filter((s) => s && s.url && typeof s.url === 'string');
  if (valid.length === 0) return null;
  const score = (s) => {
    const mime = String(s.mimeType || s.type || '').toLowerCase();
    const bitrate = Number(s.bitrate) || 0;
    let pts = 0;
    if (mime.includes('audio/mp4') || mime.includes('m4a') || mime.includes('mp4a')) pts += 1000;
    else if (mime.includes('audio/mpeg') || mime.includes('mp3')) pts += 950;
    else if (mime.includes('audio/aac')) pts += 900;
    else if (mime.includes('audio/webm') || mime.includes('opus')) pts += 200;
    return pts + Math.min(320, bitrate / 1000);
  };
  return [...valid].sort((a, b) => score(b) - score(a))[0];
}

// Filter out any legacy cached 30s iTunes previews
function filterFullTracksOnly(tracks = []) {
  return tracks.filter(
    (t) =>
      t &&
      t.id &&
      t.source !== 'itunes' &&
      (Number(t.duration) || 0) >= MIN_FULL_DURATION_SEC
  );
}

async function fetchAudiusTrendingFast(limit = 24, externalSignal = null) {
  const tasks = API_ENDPOINTS.audiusHosts.map(async (host) => {
    const t = withTimeout(4500, externalSignal);
    try {
      const url = `${host}/v1/tracks/trending?app_name=${APP_CONFIG.appNameParam}&limit=${limit}`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const tracks = (json.data || [])
        .map((item) => normalizeAudiusTrack(item, host))
        .filter(Boolean);
      if (tracks.length === 0) throw new Error('EMPTY');
      return { tracks, instance: host };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { tracks: [], instance: null };
  }
}

async function fetchAudiusSearchFast(query, limit = 24, externalSignal = null) {
  const tasks = API_ENDPOINTS.audiusHosts.map(async (host) => {
    const t = withTimeout(4000, externalSignal);
    try {
      const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=${APP_CONFIG.appNameParam}&limit=${limit}`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const tracks = (json.data || [])
        .map((item) => normalizeAudiusTrack(item, host))
        .filter(Boolean);
      if (tracks.length === 0) throw new Error('EMPTY');
      return { tracks, instance: host };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { tracks: [], instance: null };
  }
}

async function fetchPipedSearchDirect(query, limit = 14, externalSignal = null) {
  const tasks = API_ENDPOINTS.pipedInstances.slice(0, 3).map(async (host) => {
    const t = withTimeout(3000, externalSignal);
    try {
      const url = `${host}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const tracks = (json.items || [])
        .filter(
          (item) =>
            item &&
            item.url &&
            item.type === 'stream' &&
            (Number(item.duration) || 0) >= MIN_FULL_DURATION_SEC
        )
        .map((item) => {
          const videoId = extractVideoId(item.url);
          if (!videoId) return null;
          return {
            id: videoId,
            source: 'piped',
            title: item.title || 'Untitled',
            artist: item.uploaderName || 'Unknown Artist',
            album: 'YouTube Exact',
            duration: Number(item.duration) || 0,
            thumbnail: item.thumbnail || '',
            streamUrl: '',
            streamType: 'audio/mp4',
            sourceInstance: host,
          };
        })
        .filter(Boolean)
        .slice(0, limit);
      if (tracks.length === 0) throw new Error('EMPTY');
      return { tracks, instance: host };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { tracks: [], instance: null };
  }
}

async function tryProxySearch(query, mode, limit, externalSignal = null) {
  if (proxyStatus === 'unavailable') return null;
  const t = withTimeout(4200, externalSignal);
  try {
    const url = `${API_ENDPOINTS.proxySearch}?q=${encodeURIComponent(query)}&mode=${mode}&limit=${limit}`;
    const res = await fetch(url, { signal: t.signal });
    t.clear();
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      if (res.status === 404 && !ct.includes('application/json')) {
        proxyStatus = 'unavailable';
      }
      return null;
    }
    proxyStatus = 'available';
    const json = await res.json();
    if (Array.isArray(json.tracks) && json.tracks.length > 0) {
      return filterFullTracksOnly(json.tracks);
    }
    return null;
  } catch {
    t.clear();
    return null;
  }
}

export function peekSearchCache(rawQuery, mode = 'hybrid') {
  const q = normalizeQuery(rawQuery);
  if (!q) return null;
  const cached = memorySearchCache.get(`search:${mode}:${q}`);
  return cached ? filterFullTracksOnly(cached) : null;
}

export function peekHomeCache(categoryId = 'all') {
  const cached = memorySearchCache.get(`home:${categoryId}`);
  return cached ? filterFullTracksOnly(cached) : null;
}

export async function getHomeFeed(categoryId = 'all', categoryQuery = '', forceRefresh = false) {
  const cacheKey = `home:${categoryId}`;
  if (!forceRefresh && memorySearchCache.has(cacheKey)) {
    const clean = filterFullTracksOnly(memorySearchCache.get(cacheKey));
    if (clean.length > 0) return { tracks: clean, fromCache: true };
  }

  if (!forceRefresh) {
    const persisted = await storage.getSearchCache(cacheKey);
    const clean = filterFullTracksOnly(persisted?.results || []);
    if (clean.length > 0) {
      memorySearchCache.set(cacheKey, clean);
      return { tracks: clean, fromCache: true };
    }
  }

  const res =
    categoryId === 'all' || !categoryQuery
      ? await fetchAudiusTrendingFast(24)
      : await fetchAudiusSearchFast(categoryQuery, 24);

  const deduped = deduplicateTracks(filterFullTracksOnly(res.tracks));
  if (deduped.length > 0) {
    memorySearchCache.set(cacheKey, deduped);
    storage.setSearchCache(cacheKey, {
      query: categoryQuery || 'trending',
      sourceFilter: 'audius',
      results: deduped,
    });
  }

  return { tracks: deduped, fromCache: false };
}

export async function smartSearch(
  rawQuery,
  { mode = 'hybrid', limit = 28, forceRefresh = false, signal = null } = {}
) {
  const q = normalizeQuery(rawQuery);
  if (!q) return { tracks: [], fromCache: false, source: 'empty' };

  const cacheKey = `search:${mode}:${q}`;
  if (!forceRefresh && memorySearchCache.has(cacheKey)) {
    const clean = filterFullTracksOnly(memorySearchCache.get(cacheKey));
    if (clean.length > 0) {
      return { tracks: clean, fromCache: true, source: 'memory' };
    }
  }

  if (!forceRefresh) {
    const persisted = await storage.getSearchCache(cacheKey);
    const clean = filterFullTracksOnly(persisted?.results || []);
    if (clean.length > 0) {
      memorySearchCache.set(cacheKey, clean);
      return { tracks: clean, fromCache: true, source: 'indexeddb' };
    }
  }

  let tracks = [];

  if (mode === 'audius') {
    const res = await fetchAudiusSearchFast(q, limit, signal);
    tracks = res.tracks;
  } else if (mode === 'piped') {
    const proxyTracks = await tryProxySearch(q, 'piped', limit, signal);
    if (proxyTracks && proxyTracks.length > 0) {
      tracks = proxyTracks;
    } else {
      const direct = await fetchPipedSearchDirect(q, limit, signal);
      tracks = direct.tracks;
    }
  } else {
    const [audiusDirect, proxyTracks] = await Promise.all([
      fetchAudiusSearchFast(q, Math.max(16, limit), signal),
      tryProxySearch(q, 'hybrid', limit, signal),
    ]);

    const audiusTracks = [
      ...audiusDirect.tracks,
      ...(proxyTracks || []).filter((t) => t.source === 'audius'),
    ];
    const ytTracks = (proxyTracks || []).filter((t) => t.source !== 'audius');

    tracks = [...audiusTracks, ...ytTracks];
  }

  // STRICT FULL TRACKS ONLY — zero 30s previews!
  const deduped = deduplicateTracks(filterFullTracksOnly(tracks));
  if (deduped.length > 0 && !signal?.aborted) {
    memorySearchCache.set(cacheKey, deduped);
    storage.setSearchCache(cacheKey, {
      query: q,
      sourceFilter: mode,
      results: deduped,
    });
  }

  return {
    tracks: deduped,
    fromCache: false,
    source: deduped[0]?.source || 'none',
  };
}

export async function resolveStreamUrl(track, { forceRefresh = false } = {}) {
  if (!track || !track.id || track.source === 'itunes') return null;
  const key = getTrackKey(track);

  if (track.source === 'audius') {
    const host = track.sourceInstance || API_ENDPOINTS.audiusHosts[0];
    if (forceRefresh) {
      const altHost =
        API_ENDPOINTS.audiusHosts.find((h) => h !== host) || API_ENDPOINTS.audiusHosts[0];
      return {
        streamUrl: `${altHost}/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=${APP_CONFIG.appNameParam}`,
        mimeType: 'audio/mpeg',
        sourceInstance: altHost,
      };
    }
    return {
      streamUrl:
        track.streamUrl ||
        `${host}/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=${APP_CONFIG.appNameParam}`,
      mimeType: 'audio/mpeg',
      sourceInstance: host,
    };
  }

  if (!forceRefresh) {
    const cached = await storage.getStreamCache(key);
    if (cached?.streamUrl) return cached;
  } else {
    await storage.deleteStreamCache(key);
  }

  if (proxyStatus !== 'unavailable') {
    const t = withTimeout(3800);
    try {
      const url = `${API_ENDPOINTS.proxyStream}?id=${encodeURIComponent(track.id)}&source=${encodeURIComponent(track.source || 'piped')}`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        proxyStatus = 'available';
        const data = await res.json();
        if (data?.streamUrl) {
          await storage.setStreamCache(key, data);
          return data;
        }
      } else if (res.status === 404 && !ct.includes('application/json')) {
        proxyStatus = 'unavailable';
      }
    } catch {
      t.clear();
    }
  }

  const pipedTasks = API_ENDPOINTS.pipedInstances.slice(0, 3).map(async (host) => {
    const t = withTimeout(3000);
    try {
      const r = await fetch(`${host}/streams/${encodeURIComponent(track.id)}`, { signal: t.signal });
      t.clear();
      if (!r.ok) throw new Error('HTTP_' + r.status);
      const json = await r.json();
      const best = pickBestAudioStream(json.audioStreams || []);
      if (!best?.url) throw new Error('NO_AUDIO');
      return {
        streamUrl: best.url,
        mimeType: best.mimeType || 'audio/mp4',
        sourceInstance: host,
      };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    const result = await Promise.any(pipedTasks);
    await storage.setStreamCache(key, result);
    return result;
  } catch {
    return null;
  }
}

export function clearMemoryApiCache() {
  memorySearchCache.clear();
}
