import { API_ENDPOINTS, APP_CONFIG } from '../config/sources';
import { deduplicateTracks, getTrackKey, normalizeQuery } from '../utils/format';
import { storage } from './storage';

// Session flags to avoid spamming unavailable proxy endpoints on static hosts / local Vite dev
let proxyStatus = 'unknown'; // 'unknown' | 'available' | 'unavailable'
const memorySearchCache = new Map();

function withTimeout(ms = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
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

async function fetchAudiusTrending(limit = 16, genre = '') {
  for (const host of API_ENDPOINTS.audiusHosts) {
    const t = withTimeout(6000);
    try {
      const genreQuery = genre ? `&genre=${encodeURIComponent(genre)}` : '';
      const url = `${host}/v1/tracks/trending?app_name=${APP_CONFIG.appNameParam}&limit=${limit}${genreQuery}`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) continue;
      const json = await res.json();
      const tracks = (json.data || [])
        .map((item) => normalizeAudiusTrack(item, host))
        .filter((tr) => tr && tr.duration > 0);
      if (tracks.length > 0) return { tracks, instance: host };
    } catch {
      t.clear();
    }
  }
  return { tracks: [], instance: null };
}

async function fetchAudiusSearch(query, limit = 16) {
  for (const host of API_ENDPOINTS.audiusHosts) {
    const t = withTimeout(5500);
    try {
      const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=${APP_CONFIG.appNameParam}&limit=${limit}`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) continue;
      const json = await res.json();
      const tracks = (json.data || [])
        .map((item) => normalizeAudiusTrack(item, host))
        .filter((tr) => tr && tr.duration > 0);
      if (tracks.length > 0) return { tracks, instance: host };
    } catch {
      t.clear();
    }
  }
  return { tracks: [], instance: null };
}

async function fetchPipedSearchDirect(query, limit = 10) {
  for (const host of API_ENDPOINTS.pipedInstances.slice(0, 3)) {
    const t = withTimeout(4000);
    try {
      const url = `${host}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const res = await fetch(url, { signal: t.signal });
      t.clear();
      if (!res.ok) continue;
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
            album: 'Streaming Track',
            duration: Number(item.duration) || 0,
            thumbnail: item.thumbnail || '',
            streamUrl: '',
            streamType: 'audio/mp4',
            sourceInstance: host,
          };
        })
        .filter(Boolean)
        .slice(0, limit);
      if (tracks.length > 0) return { tracks, instance: host };
    } catch {
      t.clear();
    }
  }
  return { tracks: [], instance: null };
}

async function fetchItunesSearch(query, limit = 12) {
  const t = withTimeout(5000);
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
        album: item.collectionName || 'Single',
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

async function tryProxySearch(query, mode, limit) {
  if (proxyStatus === 'unavailable') return null;
  const t = withTimeout(5000);
  try {
    const url = `${API_ENDPOINTS.proxySearch}?q=${encodeURIComponent(query)}&mode=${mode}&limit=${limit}`;
    const res = await fetch(url, { signal: t.signal });
    t.clear();
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      proxyStatus = 'unavailable';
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
    proxyStatus = 'unavailable';
    return null;
  }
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

  let tracks = [];
  if (categoryId === 'all' || !categoryQuery) {
    const audius = await fetchAudiusTrending(24);
    tracks = audius.tracks;
  } else {
    const audius = await fetchAudiusSearch(categoryQuery, 20);
    tracks = audius.tracks;
  }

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

export async function smartSearch(rawQuery, { mode = 'hybrid', limit = 24, forceRefresh = false } = {}) {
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
    const res = await fetchAudiusSearch(q, limit);
    tracks = res.tracks;
  } else {
    // 1. Try Vercel Serverless Proxy first (CORS-free Piped/Invidious + Audius hybrid)
    const proxyTracks = await tryProxySearch(q, mode, limit);
    if (proxyTracks && proxyTracks.length > 0) {
      tracks = proxyTracks;
    } else {
      // 2. Direct browser CORS-friendly hybrid fallback: Audius (guaranteed playable MP3) + Piped (optional)
      const [audiusRes, pipedRes] = await Promise.all([
        fetchAudiusSearch(q, Math.ceil(limit * 0.7)),
        mode === 'piped' ? fetchPipedSearchDirect(q, limit) : Promise.resolve({ tracks: [] }),
      ]);
      tracks = [...audiusRes.tracks, ...pipedRes.tracks];

      if (tracks.length === 0 && mode !== 'piped') {
        const directPiped = await fetchPipedSearchDirect(q, Math.ceil(limit * 0.6));
        tracks = directPiped.tracks;
      }
    }

    // 3. Final fallback: iTunes preview catalog so user always gets rich results
    if (tracks.length === 0) {
      const itunesRes = await fetchItunesSearch(q, limit);
      tracks = itunesRes.tracks;
    }
  }

  const deduped = deduplicateTracks(tracks);
  if (deduped.length > 0) {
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

  // Audius and iTunes direct URLs are already directly streamable with full HTTP Range support
  if (track.source === 'audius') {
    const host = track.sourceInstance || API_ENDPOINTS.audiusHosts[0];
    const url = `${host}/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=${APP_CONFIG.appNameParam}`;
    // If forceRefresh, rotate to alternate Audius host
    if (forceRefresh) {
      const altHost =
        API_ENDPOINTS.audiusHosts.find((h) => h !== host) || API_ENDPOINTS.audiusHosts[0];
      return {
        streamUrl: `${altHost}/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=${APP_CONFIG.appNameParam}`,
        mimeType: 'audio/mpeg',
        sourceInstance: altHost,
      };
    }
    return { streamUrl: url, mimeType: 'audio/mpeg', sourceInstance: host };
  }

  if (track.source === 'itunes' && track.streamUrl) {
    return {
      streamUrl: track.streamUrl,
      mimeType: 'audio/mp4',
      sourceInstance: 'https://itunes.apple.com',
    };
  }

  // Check cached stream URL for Piped/Invidious
  if (!forceRefresh) {
    const cached = await storage.getStreamCache(key);
    if (cached?.streamUrl) {
      return cached;
    }
  } else {
    await storage.deleteStreamCache(key);
  }

  // Try serverless proxy first
  if (proxyStatus !== 'unavailable') {
    const t = withTimeout(5500);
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

  // Direct browser multi-instance fallback: Piped
  const pipedHosts = [
    ...(track.sourceInstance?.includes('piped') ? [track.sourceInstance] : []),
    ...API_ENDPOINTS.pipedInstances.filter((h) => h !== track.sourceInstance),
  ];

  for (const host of pipedHosts) {
    const t = withTimeout(4500);
    try {
      const r = await fetch(`${host}/streams/${encodeURIComponent(track.id)}`, { signal: t.signal });
      t.clear();
      if (!r.ok) continue;
      const json = await r.json();
      const best = pickBestAudioStream(json.audioStreams || []);
      if (best?.url) {
        const result = {
          streamUrl: best.url,
          mimeType: best.mimeType || 'audio/mp4',
          sourceInstance: host,
        };
        await storage.setStreamCache(key, result);
        return result;
      }
    } catch {
      t.clear();
    }
  }

  // Direct fallback: Invidious
  for (const host of API_ENDPOINTS.invidiousInstances) {
    const t = withTimeout(4000);
    try {
      const r = await fetch(`${host}/api/v1/videos/${encodeURIComponent(track.id)}`, { signal: t.signal });
      t.clear();
      if (!r.ok) continue;
      const json = await r.json();
      const audioFormats = (json.adaptiveFormats || []).filter((f) =>
        String(f.type || '').startsWith('audio/')
      );
      const best = pickBestAudioStream(audioFormats);
      if (best?.url) {
        const result = {
          streamUrl: best.url,
          mimeType: String(best.type || 'audio/mp4').split(';')[0],
          sourceInstance: host,
        };
        await storage.setStreamCache(key, result);
        return result;
      }
    } catch {
      t.clear();
    }
  }

  return null;
}

// When a Piped/Invidious stream fails to play, seamlessly match an equivalent Audius full track
export async function findFallbackTrack(track) {
  if (!track) return null;
  const query = `${track.title} ${track.artist}`.replace(/\(.*?\)|\[.*?\]/g, '').trim();
  if (!query) return null;

  const audius = await fetchAudiusSearch(query, 5);
  if (audius.tracks.length > 0) {
    return audius.tracks[0];
  }

  const itunes = await fetchItunesSearch(query, 3);
  if (itunes.tracks.length > 0) {
    return itunes.tracks[0];
  }

  return null;
}

export function clearMemoryApiCache() {
  memorySearchCache.clear();
}
