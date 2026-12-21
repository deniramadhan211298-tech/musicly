import React, { useCallback, useEffect, useState } from 'react';
import { Pause, Play, RefreshCw, WifiOff } from 'lucide-react';
import { Artwork } from '../components/Artwork';
import { CardGridSkeleton, QuickGridSkeleton, TrackListSkeleton } from '../components/Skeletons';
import { TrackCard } from '../components/TrackCard';
import { TrackRow } from '../components/TrackRow';
import { APP_CONFIG, HOME_CATEGORIES } from '../config/sources';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { getHomeFeed, peekHomeCache } from '../services/musicApi';
import { getTrackKey } from '../utils/format';

export function HomePage({ onAddToPlaylist }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const { history } = useLibrary();

  const [categoryId, setCategoryId] = useState('all');
  const [tracks, setTracks] = useState(() => peekHomeCache('all') || []);
  const [loading, setLoading] = useState(() => !peekHomeCache('all'));
  const [error, setError] = useState('');
  const [visibleCount, setVisibleCount] = useState(APP_CONFIG.pageSize);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (catId, force = false) => {
    const cat = HOME_CATEGORIES.find((c) => c.id === catId) || HOME_CATEGORIES[0];
    if (force) {
      setRefreshing(true);
    } else {
      const instant = peekHomeCache(cat.id);
      if (instant && instant.length > 0) {
        setTracks(instant);
        setLoading(false);
        setError('');
        setVisibleCount(APP_CONFIG.pageSize);
        return;
      }
      setLoading(true);
    }
    setError('');

    try {
      const res = await getHomeFeed(cat.id, cat.query, force);
      setTracks(res.tracks || []);
      setVisibleCount(APP_CONFIG.pageSize);
      if (!res.tracks || res.tracks.length === 0) {
        setError('Belum berhasil mengambil daftar lagu. Periksa koneksi internet Anda.');
      }
    } catch {
      setError('Gagal terhubung ke server musik gratis. Coba muat ulang sebentar lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeed(categoryId, false);
  }, [categoryId, loadFeed]);

  // Quick Access Grid (8 unique tiles — dedupe by key AND normalized title so no duplicates appear!)
  const quickItems = (() => {
    const seenKeys = new Set();
    const seenTitles = new Set();
    const out = [];
    const addIfUnique = (track) => {
      if (!track || out.length >= 8) return;
      const key = getTrackKey(track);
      const titleKey = String(track.title || '').trim().toLowerCase();
      if (seenKeys.has(key) || (titleKey && seenTitles.has(titleKey))) return;
      seenKeys.add(key);
      if (titleKey) seenTitles.add(titleKey);
      out.push(track);
    };
    for (const h of history.slice(0, 6)) addIfUnique(h.track);
    for (const t of tracks) addIfUnique(t);
    return out;
  })();

  const recentTracks = history.map((h) => h.track).slice(0, 6);
  const shelfTracks = tracks.slice(0, 6);
  const listTracks = tracks.slice(0, visibleCount);

  return (
    <div className="animate-fade-in space-y-8 pb-8">
      {/* Category Filter Pills (Spotify Desktop style with soft edge fade) */}
      <div className="flex items-center gap-2.5">
        <div className="relative min-w-0 flex-1">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 pr-6">
            {HOME_CATEGORIES.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
                    active
                      ? 'bg-ink-primary text-[#0b0f19] shadow-sm'
                      : 'bg-white/[0.08] text-ink-secondary hover:bg-white/[0.14] hover:text-ink-primary'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0b0f19] to-transparent"
          />
        </div>

        <button
          type="button"
          onClick={() => loadFeed(categoryId, true)}
          disabled={refreshing}
          aria-label="Segarkan rekomendasi"
          title="Refresh data"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary transition hover:bg-white/[0.12] hover:text-accent disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Quick Access Fluid Grid — never crushes titles even when both sidebars are open! */}
      <section aria-label="Akses Cepat">
        {loading ? (
          <QuickGridSkeleton count={8} />
        ) : quickItems.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-3">
            {quickItems.map((track) => {
              const isActive = getTrackKey(currentTrack) === getTrackKey(track);
              return (
                <button
                  key={getTrackKey(track)}
                  type="button"
                  onClick={() => (isActive ? togglePlay() : playTrack(track, tracks))}
                  className={`group relative flex h-14 min-w-0 items-center gap-2.5 overflow-hidden rounded-lg pr-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-[60px] sm:gap-3 ${
                    isActive
                      ? 'bg-accent/[0.16] ring-1 ring-accent/40'
                      : 'bg-white/[0.06] hover:bg-white/[0.12]'
                  }`}
                >
                  <Artwork
                    src={track.thumbnail}
                    alt={track.title}
                    className="h-14 w-14 shrink-0 rounded-none sm:h-[60px] sm:w-[60px]"
                    iconSize="h-5 w-5"
                  />
                  <span
                    className={`line-clamp-2 min-w-0 flex-1 break-words text-xs font-semibold leading-snug sm:text-sm ${
                      isActive ? 'text-accent' : 'text-ink-primary'
                    }`}
                  >
                    {track.title}
                  </span>
                  <span
                    className={`absolute right-2.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-[#062018] shadow-glow transition-all duration-200 sm:flex ${
                      isActive && isPlaying
                        ? 'scale-100 opacity-100'
                        : 'pointer-events-none scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100'
                    }`}
                    aria-hidden="true"
                  >
                    {isActive && isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Error State */}
      {!loading && error && (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-8 text-center">
          <WifiOff className="h-10 w-10 text-ink-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-ink-primary">{error}</p>
          <button
            type="button"
            onClick={() => loadFeed(categoryId, true)}
            className="mt-4 h-10 rounded-full bg-accent px-5 text-sm font-bold text-[#062018] transition hover:bg-accent-hover"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* Recently Played Shelf ("Baru Diputar") */}
      {recentTracks.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
              Putar Terakhir
            </h2>
            <span className="text-xs font-medium text-ink-muted">Riwayat lokal</span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]">
            {recentTracks.map((track) => (
              <TrackCard key={`recent-${getTrackKey(track)}`} track={track} queue={recentTracks} />
            ))}
          </div>
        </section>
      )}

      {/* Trending & Recommended Shelf ("Lompat Kembali / Sedang Populer") */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
            {categoryId === 'all' ? 'Trending & Populer' : `Pilihan ${HOME_CATEGORIES.find((c) => c.id === categoryId)?.label}`}
          </h2>
          <span className="text-xs font-medium text-accent">Streaming Gratis</span>
        </div>
        {loading ? (
          <CardGridSkeleton count={6} />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]">
            {shelfTracks.map((track) => (
              <TrackCard key={`shelf-${getTrackKey(track)}`} track={track} queue={tracks} />
            ))}
          </div>
        )}
      </section>

      {/* More of what you like — Interactive Table with Lazy Pagination */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
            Daftar Rekomendasi
          </h2>
          {!loading && tracks.length > 0 && (
            <span className="text-xs text-ink-muted tabular-nums">{tracks.length} lagu tersedia</span>
          )}
        </div>

        {loading ? (
          <TrackListSkeleton count={6} />
        ) : (
          <div className="glass-card rounded-2xl p-2 sm:p-3">
            <div className="space-y-0.5">
              {listTracks.map((track, idx) => (
                <TrackRow
                  key={`list-${getTrackKey(track)}`}
                  track={track}
                  index={idx}
                  queue={tracks}
                  onAddToPlaylist={onAddToPlaylist}
                  showSource
                />
              ))}
            </div>

            {visibleCount < tracks.length && (
              <div className="mt-3 flex justify-center pb-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + APP_CONFIG.pageSize)}
                  className="h-9 rounded-full border border-white/10 bg-white/[0.05] px-5 text-xs font-semibold text-ink-secondary transition hover:border-accent/40 hover:bg-accent/10 hover:text-accent"
                >
                  Muat Lebih Banyak ({tracks.length - visibleCount} lagi)
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
