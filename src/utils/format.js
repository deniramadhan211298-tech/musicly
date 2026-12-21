export function formatDuration(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return '0:00';
  const total = Math.floor(s);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getTrackKey(track) {
  if (!track) return '';
  return `${track.source || 'audius'}:${track.id}`;
}

export function normalizeQuery(q = '') {
  return String(q).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function deduplicateTracks(tracks = []) {
  const seen = new Set();
  const out = [];
  for (const track of tracks) {
    if (!track || !track.id) continue;
    const key = getTrackKey(track);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(track);
  }
  return out;
}

export function getSourceLabel(source) {
  switch (source) {
    case 'audius':
      return 'Full MP3 • BG';
    case 'piped':
    case 'invidious':
    case 'youtube':
      return 'YouTube Exact';
    case 'itunes':
      return 'Preview 30s';
    default:
      return 'Stream';
  }
}

export function getSourceBadgeClass(source) {
  switch (source) {
    case 'audius':
      return 'bg-accent/15 text-accent border border-accent/25';
    case 'piped':
    case 'invidious':
    case 'youtube':
      return 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30';
    case 'itunes':
      return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
    default:
      return 'bg-white/[0.06] text-ink-muted border border-white/[0.08]';
  }
}

export function isYouTubeSource(source) {
  return source === 'piped' || source === 'invidious' || source === 'youtube';
}

export function isSafariOrIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  return isIOS || isSafari;
}

export function isStandalonePWA() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function createPlaylistId() {
  return `pl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
