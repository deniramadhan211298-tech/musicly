export const APP_CONFIG = {
  name: 'Musicly',
  appNameParam: 'Musicly',
  dbName: 'musicly_db',
  dbVersion: 1,
  stateStorageKey: 'musicly_state_v1',
  searchDebounceMs: 260,
  searchCacheTtlMs: 45 * 60 * 1000, // 45 minutes
  streamCacheTtlMs: 2 * 60 * 60 * 1000, // 2 hours
  maxHistoryItems: 100,
  pageSize: 12,
};

export const API_ENDPOINTS = {
  proxySearch: '/api/search',
  proxyStream: '/api/stream',
  audiusHosts: [
    'https://api.audius.co',
    'https://discoveryprovider.audius.co',
  ],
  pipedInstances: [
    'https://pipedapi.ducks.party',
    'https://pipedapi.kavin.rocks',
    'https://api.piped.private.coffee',
    'https://pipedapi.leptons.xyz',
    'https://pipedapi.r4fo.com',
  ],
  invidiousInstances: [
    'https://invidious.f5.si',
    'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de',
    'https://yt.artemislena.eu',
  ],
  itunesSearch: '', // Disabled: Musicly strictly serves full-length songs only (no 30s previews)
};

export const HOME_CATEGORIES = [
  { id: 'all', label: 'Semua', query: '' },
  { id: 'populer', label: 'Populer', query: 'popular hits' },
  { id: 'santai', label: 'Santai & Lo-Fi', query: 'chill lofi beats' },
  { id: 'elektronik', label: 'Elektronik', query: 'electronic dance' },
  { id: 'indie', label: 'Indie', query: 'indie alternative' },
  { id: 'akustik', label: 'Akustik', query: 'acoustic guitar' },
];

export const QUICK_SEARCH_MOODS = [
  { label: 'Lofi Santai', query: 'lofi chill' },
  { label: 'Electronic Mix', query: 'electronic remix' },
  { label: 'Indie Vibes', query: 'indie vibes' },
  { label: 'Pop Hits', query: 'pop hits' },
  { label: 'Jazz Malam', query: 'night jazz' },
  { label: 'Workout Beat', query: 'workout bass' },
];

export const PLAYLIST_GRADIENTS = [
  'from-emerald-500/40 via-teal-600/20 to-[#151b26]',
  'from-cyan-500/40 via-blue-700/25 to-[#151b26]',
  'from-violet-500/40 via-indigo-700/25 to-[#151b26]',
  'from-amber-500/35 via-orange-700/20 to-[#151b26]',
  'from-rose-500/35 via-pink-700/20 to-[#151b26]',
];
