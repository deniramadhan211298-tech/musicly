import { API_ENDPOINTS, APP_CONFIG } from '../config/sources';
import { deduplicateTracks, getTrackKey, normalizeQuery } from '../utils/format';
import { storage } from './storage';

let proxyStatus = 'unknown'; // 'unknown' | 'available' | 'unavailable'
const memorySearchCache = new Map();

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
    duration: Number(item.duration) || 0,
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

// Race all healthy Audius hosts in parallel -> returns fastest response!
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
        .filter((tr) => tr && tr.duration >= 35);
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
        .filter((tr) => tr && tr.duration >= 35);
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

async function fetchPipedSearchDirect(query, limit = 10, externalSignal = null) {
  const tasks = API_ENDPOINTS.pipedInstances.slice(0, 3).map(async (host) => {
    const t = withTimeout(2800, externalSignal);
    try {
      const url = `${host}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const tracks = (json.items || [])
        .filter((item) => item && item.url && item.type === 'stream')
        .map((item) => {
          const videoId = extractVideoId(item.url);
          if (!videoId) return null;
          return {
            id: videoId,
            source: 'piped',
            title: item.title || 'Untitled',
            artist: item.uploaderName || 'Unknown Artist',
            album: 'Server Alternatif',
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

async function fetchItunesSearch(query, limit = 12, externalSignal = null) {
  const t = withTimeout(3800, externalSignal);
  try {
    const url = `${API_ENDPOINTS.itunesSearch}?term=${encodeURIComponent(query)}&entity=song&limit=${limit}`;
    const res = await fetch(url, { signal: t.signal });
    t.clear();
    if (!res.ok) return { tracks: [], instance: null };
    const json = await res.json();
    const tracks = (json.results || [])
      .filter((item) => item && item.trackId && item.previewUrl)
      .map((item) => ({
        id: String(item.trackId),
        source: 'itunes',
        title: item.trackName || 'Untitled',
        artist: item.artistName || 'Unknown Artist',
        album: item.collectionName || 'Preview 30s',
        duration: 30,
        thumbnail: (item.artworkUrl100 || '').replace('100x100', '480x480'),
        streamUrl: item.previewUrl,
        streamType: 'audio/mp4',
        sourceInstance: 'https://itunes.apple.com',
      }));
    return { tracks, instance: tracks.length > 0 ? 'https://itunes.apple.com' : null };
  } catch {
    t.clear();
    return { tracks: [], instance: null };
  }
}

async function tryProxySearch(query, mode, limit, externalSignal = null) {
  if (proxyStatus === 'unavailable') return null;
  const t = withTimeout(4000, externalSignal);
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
      return json.tracks;
    }
    return null;
  } catch {
    t.clear();
    return null;
  }
}

// Synchronous memory cache peek so SearchPage renders in 0ms without flashing a skeleton
export function peekSearchCache(rawQuery, mode = 'hybrid') {
  const q = normalizeQuery(rawQuery);
  if (!q) return null;
  return memorySearchCache.get(`search:${mode}:${q}`) || null;
}

export function peekHomeCache(categoryId = 'all') {
  return memorySearchCache.get(`home:${categoryId}`) || null;
}

export async function getHomeFeed(categoryId = 'all', categoryQuery = '', forceRefresh = false) {
  const cacheKey = `home:${categoryId}`;
  if (!forceRefresh && memorySearchCache.has(cacheKey)) {
    return { tracks: memorySearchCache.get(cacheKey), fromCache: true };
  }

  if (!forceRefresh) {
    const persisted = await storage.getSearchCache(cacheKey);
    if (persisted?.results?.length > 0) {
      memorySearchCache.set(cacheKey, persisted.results);
      return { tracks: persisted.results, fromCache: true };
    }
  }

  const res =
    categoryId === 'all' || !categoryQuery
      ? await fetchAudiusTrendingFast(24)
      : await fetchAudiusSearchFast(categoryQuery, 24);

  let tracks = res.tracks;
  if (tracks.length === 0) {
    const itunes = await fetchItunesSearch(categoryQuery || 'top hits', 16);
    tracks = itunes.tracks;
  }

  const deduped = deduplicateTracks(tracks);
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
    return { tracks: memorySearchCache.get(cacheKey), fromCache: true, source: 'memory' };
  }

  if (!forceRefresh) {
    const persisted = await storage.getSearchCache(cacheKey);
    if (persisted?.results?.length > 0) {
      memorySearchCache.set(cacheKey, persisted.results);
      return { tracks: persisted.results, fromCache: true, source: 'indexeddb' };
    }
  }

  let tracks = [];

  if (mode === 'audius') {
    // Fastest path: direct parallel Audius host racing (skips serverless cold start!)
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
    // Hybrid Full-Track First: race direct Audius (instant!) + proxy hybrid simultaneously!
    const [audiusDirect, proxyTracks] = await Promise.all([
      fetchAudiusSearchFast(q, Math.max(20, limit), signal),
      tryProxySearch(q, 'hybrid', limit, signal),
    ]);

    const audiusTracks = [
      ...audiusDirect.tracks,
      ...(proxyTracks || []).filter((t) => t.source === 'audius'),
    ];
    const altTracks = (proxyTracks || []).filter((t) => t.source !== 'audius');

    // FULL MP3 (Audius) always strictly FIRST, alternative servers AFTER!
    tracks = [...audiusTracks, ...altTracks];
  }

  // Only fall back to iTunes 30s preview when zero full tracks exist
  if (tracks.length === 0 && !signal?.aborted) {
    const itunesRes = await fetchItunesSearch(q, 12, signal);
    tracks = itunesRes.tracks;
  }

  const deduped = deduplicateTracks(tracks);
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
  if (!track || !track.id) return null;
  const key = getTrackKey(track);

  // Audius & iTunes direct stream URLs support native HTTP 206 range requests for iOS Safari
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

  if (track.source === 'itunes' && track.streamUrl) {
    return {
      streamUrl: track.streamUrl,
      mimeType: 'audio/mp4',
      sourceInstance: 'https://itunes.apple.com',
    };
  }

  if (!forceRefresh) {
    const cached = await storage.getStreamCache(key);
    if (cached?.streamUrl) return cached;
  } else {
    await storage.deleteStreamCache(key);
  }

  // Try serverless proxy first (fast timeout so fallback to Full MP3 Audius happens quickly!)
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

  // Race Piped direct instances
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

// SMART FULL-TRACK FALLBACK:
// 1. Search Audius by title + artist (full length >= 35s)
// 2. Search Audius by clean TITLE ONLY (catches exact song even when artist label differs!)
// 3. Only if zero full tracks exist anywhere on Audius, return iTunes 30s preview (marked honestly!)
export async function findFallbackTrack(track) {
  if (!track) return null;

  const cleanTitle = String(track.title || '')
    .replace(/\(.*?\)|\[.*?\]|\b(official|music|video|audio|lyric|lyrics|mv|hd|4k)\b/gi, '')
    .replace(/[-–|•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanArtist = String(track.artist || '')
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .trim();

  const fullQuery = `${cleanTitle} ${cleanArtist}`.trim();

  if (fullQuery) {
    const exactAudius = await fetchAudiusSearchFast(fullQuery, 6);
    if (exactAudius.tracks.length > 0) {
      return { track: exactAudius.tracks[0], isPreview: false };
    }
  }

  // Title-only Audius search -> prevents falling back to 30s iTunes when full MP3 exists!
  if (cleanTitle && cleanTitle !== fullQuery) {
    const titleAudius = await fetchAudiusSearchFast(cleanTitle, 8);
    if (titleAudius.tracks.length > 0) {
      return { track: titleAudius.tracks[0], isPreview: false };
    }
  }

  // Final resort: 30s iTunes preview (explicitly flagged so UI informs user honestly!)
  if (fullQuery || cleanTitle) {
    const itunes = await fetchItunesSearch(fullQuery || cleanTitle, 3);
    if (itunes.tracks.length > 0) {
      return { track: itunes.tracks[0], isPreview: true };
    }
  }

  return null;
}

export function clearMemoryApiCache() {
  memorySearchCache.clear();
}
