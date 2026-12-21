// Zero-Cost Vercel Serverless Proxy: Resolve Audio-Only Stream (Safari MP4/M4A/MP3 Priority)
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

function withTimeout(ms = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

function pickBestAudioStream(streams = [], preferSafari = true) {
  const valid = streams.filter((s) => s && s.url && typeof s.url === 'string');
  if (valid.length === 0) return null;

  const score = (s) => {
    const mime = String(s.mimeType || s.type || '').toLowerCase();
    const bitrate = Number(s.bitrate) || 0;
    let pts = 0;
    if (mime.includes('audio/mp4') || mime.includes('m4a') || mime.includes('mp4a')) {
      pts += preferSafari ? 1000 : 800;
    } else if (mime.includes('audio/mpeg') || mime.includes('mp3')) {
      pts += 950;
    } else if (mime.includes('audio/aac')) {
      pts += 900;
    } else if (mime.includes('audio/webm') || mime.includes('opus')) {
      pts += preferSafari ? 150 : 750;
    }
    return pts + Math.min(320, bitrate / 1000);
  };

  return [...valid].sort((a, b) => score(b) - score(a))[0];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=1800');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const id = String(req.query.id || '').trim();
  const source = String(req.query.source || 'piped').toLowerCase();

  if (!id) {
    return res.status(400).json({ error: 'Track id is required' });
  }

  if (source === 'audius') {
    const url = `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=Musicly`;
    return res.status(200).json({
      streamUrl: url,
      mimeType: 'audio/mpeg',
      sourceInstance: 'https://api.audius.co',
    });
  }

  // Try Piped instances
  for (const host of PIPED_INSTANCES) {
    const t = withTimeout(4500);
    try {
      const r = await fetch(`${host}/streams/${encodeURIComponent(id)}`, {
        signal: t.signal,
        headers: { Accept: 'application/json' },
      });
      t.clear();
      if (!r.ok) continue;
      const json = await r.json();
      const best = pickBestAudioStream(json.audioStreams || [], true);
      if (best?.url) {
        return res.status(200).json({
          streamUrl: best.url,
          mimeType: best.mimeType || 'audio/mp4',
          bitrate: best.bitrate || 0,
          sourceInstance: host,
        });
      }
    } catch {
      t.clear();
    }
  }

  // Fallback to Invidious instances
  for (const host of INVIDIOUS_INSTANCES) {
    const t = withTimeout(4500);
    try {
      const r = await fetch(`${host}/api/v1/videos/${encodeURIComponent(id)}`, {
        signal: t.signal,
        headers: { Accept: 'application/json' },
      });
      t.clear();
      if (!r.ok) continue;
      const json = await r.json();
      const audioFormats = (json.adaptiveFormats || []).filter((f) =>
        String(f.type || '').startsWith('audio/')
      );
      const best = pickBestAudioStream(audioFormats, true);
      if (best?.url) {
        return res.status(200).json({
          streamUrl: best.url,
          mimeType: String(best.type || 'audio/mp4').split(';')[0],
          bitrate: Number(best.bitrate) || 0,
          sourceInstance: host,
        });
      }
    } catch {
      t.clear();
    }
  }

  return res.status(404).json({
    error: 'Tidak ada instance audio-only yang merespons untuk lagu ini.',
  });
}
