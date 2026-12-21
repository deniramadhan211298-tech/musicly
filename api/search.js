// Zero-Cost Vercel Serverless Proxy: Blazing-Fast Full-Track First Search (Audius + Piped Fallback)
const PIPED_INSTANCES = [
  'https://pipedapi.ducks.party',
  'https://api.piped.private.coffee',
  'https://pipedapi.kavin.rocks',
];

const INVIDIOUS_INSTANCES = [
  'https://invidious.f5.si',
  'https://inv.nadeko.net',
];

const AUDIUS_HOSTS = [
  'https://api.audius.co',
  'https://discoveryprovider.audius.co',
];

function withTimeout(ms = 3200) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

function extractVideoId(url = '') {
  const match = url.match(/[?&]v=([^&]+)/) || url.match(/\/watch\/([^?&/]+)/);
  return match ? match[1] : '';
}

function mapAudiusItem(item, host) {
  return {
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
    playCount: Number(item.play_count) || 0,
  };
}

// Race all healthy Audius discovery hosts in parallel and take the fastest response
async function searchAudiusFast(query, limit = 24) {
  const tasks = AUDIUS_HOSTS.map(async (host) => {
    const t = withTimeout(3200);
    try {
      const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=Musicly&limit=${limit}`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const items = (json.data || []).filter((item) => item && item.id && Number(item.duration) >= 45);
      if (items.length === 0) throw new Error('EMPTY');
      return {
        instance: host,
        tracks: items.map((item) => mapAudiusItem(item, host)),
      };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { instance: null, tracks: [] };
  }
}

async function searchPipedFast(query, limit = 10) {
  const tasks = PIPED_INSTANCES.map(async (host) => {
    const t = withTimeout(2600);
    try {
      const url = `${host}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      const raw = (json.items || []).filter(
        (item) => item && item.url && item.type === 'stream' && Number(item.duration) >= 45
      );
      const tracks = raw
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
      return { instance: host, tracks };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { instance: null, tracks: [] };
  }
}

async function searchInvidiousFast(query, limit = 8) {
  const tasks = INVIDIOUS_INSTANCES.map(async (host) => {
    const t = withTimeout(2400);
    try {
      const url = `${host}/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
      const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
      t.clear();
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const json = await res.json();
      if (!Array.isArray(json) || json.length === 0) throw new Error('EMPTY');
      const tracks = json
        .filter((item) => item && item.videoId && item.lengthSeconds >= 45 && item.lengthSeconds < 3600)
        .slice(0, limit)
        .map((item) => ({
          id: item.videoId,
          source: 'invidious',
          title: item.title || 'Untitled',
          artist: item.author || 'Unknown Artist',
          album: 'YouTube Exact',
          duration: Number(item.lengthSeconds) || 0,
          thumbnail:
            item.videoThumbnails?.find((th) => th.quality === 'medium')?.url ||
            item.videoThumbnails?.[0]?.url ||
            '',
          streamUrl: '',
          streamType: 'audio/mp4',
          sourceInstance: host,
        }));
      if (tracks.length === 0) throw new Error('EMPTY');
      return { instance: host, tracks };
    } catch (err) {
      t.clear();
      throw err;
    }
  });

  try {
    return await Promise.any(tasks);
  } catch {
    return { instance: null, tracks: [] };
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = String(req.query.q || '').trim();
  const mode = String(req.query.mode || 'hybrid').toLowerCase();
  const limit = Math.min(36, Math.max(5, Number(req.query.limit) || 24));

  if (!q) {
    return res.status(400).json({ error: 'Query parameter q is required', tracks: [] });
  }

  try {
    // Full-MP3 only mode (fastest possible path!)
    if (mode === 'audius') {
      const audius = await searchAudiusFast(q, limit);
      return res.status(200).json({
        source: audius.instance ? 'audius' : 'none',
        instances: { audius: audius.instance },
        tracks: audius.tracks,
      });
    }

    // Mainstream alternative mode
    if (mode === 'piped') {
      const piped = await searchPipedFast(q, limit);
      if (piped.tracks.length > 0) {
        return res.status(200).json({
          source: 'piped',
          instances: { mainstream: piped.instance },
          tracks: piped.tracks,
        });
      }
      const inv = await searchInvidiousFast(q, limit);
      return res.status(200).json({
        source: inv.tracks.length > 0 ? 'invidious' : 'none',
        instances: { mainstream: inv.instance },
        tracks: inv.tracks,
      });
    }

    // Hybrid Full-Track First: race Audius + Piped in parallel, put ALL Audius HQ Full MP3 tracks FIRST!
    const [audiusRes, pipedRes] = await Promise.all([
      searchAudiusFast(q, Math.max(12, Math.ceil(limit * 0.5))),
      searchPipedFast(q, Math.max(14, Math.ceil(limit * 0.6))),
    ]);

    let mainstreamTracks = pipedRes.tracks;
    let mainstreamInstance = pipedRes.instance;

    if (mainstreamTracks.length === 0 && audiusRes.tracks.length < 5) {
      const invRes = await searchInvidiousFast(q, 8);
      mainstreamTracks = invRes.tracks;
      mainstreamInstance = invRes.instance;
    }

    const combined = [...audiusRes.tracks, ...mainstreamTracks].slice(0, limit);

    return res.status(200).json({
      source: combined.length > 0 ? 'hybrid' : 'none',
      instances: {
        audius: audiusRes.instance,
        mainstream: mainstreamInstance,
      },
      tracks: combined,
    });
  } catch (err) {
    return res.status(502).json({
      error: err?.message || 'Upstream search failure',
      tracks: [],
    });
  }
}
