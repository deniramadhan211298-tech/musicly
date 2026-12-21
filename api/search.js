// Zero-Cost Vercel Serverless Proxy: Hybrid Music Search (Audius + Piped + Invidious)
const PIPED_INSTANCES = [
  'https://pipedapi.ducks.party',
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.leptons.xyz',
  'https://pipedapi.r4fo.com',
];

const INVIDIOUS_INSTANCES = [
  'https://invidious.f5.si',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yt.artemislena.eu',
];

const AUDIUS_HOSTS = [
  'https://api.audius.co',
  'https://discoveryprovider.audius.co',
];

function withTimeout(ms = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

function extractVideoId(url = '') {
  const match = url.match(/[?&]v=([^&]+)/) || url.match(/\/watch\/([^?&/]+)/);
  return match ? match[1] : '';
}

async function searchAudius(query, limit = 15) {
  for (const host of AUDIUS_HOSTS) {
    const t = withTimeout(4500);
    try {
      const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=Musicly&limit=${limit}`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) continue;
      const json = await res.json();
      const items = (json.data || []).filter((item) => item && item.id && item.duration > 0);
      if (items.length === 0) continue;
      return {
        instance: host,
        tracks: items.map((item) => ({
          id: String(item.id),
          source: 'audius',
          title: item.title || 'Untitled',
          artist: item.user?.name || item.user?.handle || 'Unknown Artist',
          album: item.genre || 'Audius Single',
          duration: Number(item.duration) || 0,
          thumbnail:
            item.artwork?.['480x480'] ||
            item.artwork?.['1000x1000'] ||
            item.artwork?.['150x150'] ||
            '',
          streamUrl: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=Musicly`,
          streamType: 'audio/mpeg',
          sourceInstance: host,
        })),
      };
    } catch {
      t.clear();
    }
  }
  return { instance: null, tracks: [] };
}

async function searchPiped(query, limit = 15) {
  for (const host of PIPED_INSTANCES) {
    const t = withTimeout(4000);
    try {
      const url = `${host}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) continue;
      const json = await res.json();
      const raw = (json.items || []).filter((item) => item && item.url && item.type === 'stream');
      if (raw.length === 0) continue;
      const tracks = raw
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
      if (tracks.length > 0) return { instance: host, tracks };
    } catch {
      t.clear();
    }
  }
  return { instance: null, tracks: [] };
}

async function searchInvidious(query, limit = 15) {
  for (const host of INVIDIOUS_INSTANCES) {
    const t = withTimeout(4000);
    try {
      const url = `${host}/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) continue;
      const json = await res.json();
      if (!Array.isArray(json) || json.length === 0) continue;
      const tracks = json
        .filter((item) => item && item.videoId && item.lengthSeconds > 0 && item.lengthSeconds < 3600)
        .slice(0, limit)
        .map((item) => ({
          id: item.videoId,
          source: 'invidious',
          title: item.title || 'Untitled',
          artist: item.author || 'Unknown Artist',
          album: 'Streaming Track',
          duration: Number(item.lengthSeconds) || 0,
          thumbnail:
            item.videoThumbnails?.find((th) => th.quality === 'medium')?.url ||
            item.videoThumbnails?.[0]?.url ||
            '',
          streamUrl: '',
          streamType: 'audio/mp4',
          sourceInstance: host,
        }));
      if (tracks.length > 0) return { instance: host, tracks };
    } catch {
      t.clear();
    }
  }
  return { instance: null, tracks: [] };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = String(req.query.q || '').trim();
  const mode = String(req.query.mode || 'hybrid').toLowerCase();
  const limit = Math.min(30, Math.max(5, Number(req.query.limit) || 18));

  if (!q) {
    return res.status(400).json({ error: 'Query parameter q is required', tracks: [] });
  }

  try {
    if (mode === 'audius') {
      const audius = await searchAudius(q, limit);
      return res.status(200).json({
        source: audius.instance ? 'audius' : 'none',
        instance: audius.instance,
        tracks: audius.tracks,
      });
    }

    // Hybrid parallel fetch: Audius + (Piped or Invidious)
    const [audiusRes, pipedRes] = await Promise.all([
      searchAudius(q, Math.ceil(limit * 0.6)),
      searchPiped(q, Math.ceil(limit * 0.6)),
    ]);

    let mainstreamTracks = pipedRes.tracks;
    let mainstreamInstance = pipedRes.instance;

    if (mainstreamTracks.length === 0) {
      const invRes = await searchInvidious(q, Math.ceil(limit * 0.6));
      mainstreamTracks = invRes.tracks;
      mainstreamInstance = invRes.instance;
    }

    // Interleave Audius (instant playable) first for zero-friction iOS playback, plus mainstream results
    const combined = [];
    const maxLen = Math.max(audiusRes.tracks.length, mainstreamTracks.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (audiusRes.tracks[i]) combined.push(audiusRes.tracks[i]);
      if (mainstreamTracks[i]) combined.push(mainstreamTracks[i]);
    }

    return res.status(200).json({
      source: combined.length > 0 ? 'hybrid' : 'none',
      instances: {
        audius: audiusRes.instance,
        mainstream: mainstreamInstance,
      },
      tracks: combined.slice(0, limit),
    });
  } catch (err) {
    return res.status(502).json({
      error: err?.message || 'Upstream search failure',
      tracks: [],
    });
  }
}
