import React, { useEffect, useState } from 'react';
import { Database, Search, Sparkles, X } from 'lucide-react';
import { TrackListSkeleton } from '../components/Skeletons';
import { TrackRow } from '../components/TrackRow';
import { APP_CONFIG, QUICK_SEARCH_MOODS } from '../config/sources';
import { useDebounce } from '../hooks/useDebounce';
import { smartSearch } from '../services/musicApi';
import { getTrackKey } from '../utils/format';

const SOURCE_MODES = [
  { id: 'hybrid', label: 'Hybrid (Otomatis)' },
  { id: 'audius', label: 'Audius HQ (MP3 Penuh)' },
  { id: 'piped', label: 'Piped / Populer' },
];

export function SearchPage({ query, onQueryChange, onAddToPlaylist }) {
  const debouncedQuery = useDebounce(query, APP_CONFIG.searchDebounceMs);
  const [sourceMode, setSourceMode] = useState('hybrid');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [searched, setSearched] = useState(false);
  const [visibleCount, setVisibleCount] = useState(APP_CONFIG.pageSize);

  useEffect(() => {
    const clean = debouncedQuery.trim();
    if (!clean) {
      setResults([]);
      setSearched(false);
      setFromCache(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setSearched(true);
      try {
        const res = await smartSearch(clean, { mode: sourceMode, limit: 24 });
        if (cancelled) return;
        setResults(res.tracks || []);
        setFromCache(Boolean(res.fromCache));
        setVisibleCount(APP_CONFIG.pageSize);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, sourceMode]);

  const visibleResults = results.slice(0, visibleCount);

  return (
    <div className="animate-fade-in space-y-6 pb-8">
      {/* Mobile-dedicated Search Input (Desktop also syncs via TopBar) */}
      <div className="space-y-3">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          Cari Musik
        </h1>

        <div className="relative md:hidden">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Judul lagu, artis, atau suasana..."
            aria-label="Cari lagu atau artis"
            className="h-12 w-full rounded-full border border-white/10 bg-[#151b26] pl-12 pr-11 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-white/10 hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Source Filter Chips */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {SOURCE_MODES.map((m) => {
            const active = sourceMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSourceMode(m.id)}
                className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? 'bg-accent text-[#062018]'
                    : 'bg-white/[0.06] text-ink-secondary hover:bg-white/[0.12] hover:text-ink-primary'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State: Quick Mood Triggers */}
      {!query.trim() && (
        <section className="space-y-4">
          <p className="text-sm text-ink-muted">
            Ketik nama artis atau judul lagu tanpa menyalin link manual. Pilih kata kunci cepat:
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {QUICK_SEARCH_MOODS.map((mood, idx) => {
              const hues = [
                'from-emerald-500/35 to-[#151b26]',
                'from-cyan-500/35 to-[#151b26]',
                'from-indigo-500/35 to-[#151b26]',
                'from-teal-500/35 to-[#151b26]',
                'from-sky-500/35 to-[#151b26]',
                'from-violet-500/35 to-[#151b26]',
              ];
              return (
                <button
                  key={mood.query}
                  type="button"
                  onClick={() => onQueryChange(mood.query)}
                  className={`flex h-24 items-end rounded-2xl border border-white/[0.07] bg-gradient-to-br ${
                    hues[idx % hues.length]
                  } p-3.5 text-left transition hover:-translate-y-0.5 hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
                >
                  <span className="font-display text-sm font-bold text-ink-primary">
                    {mood.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search Loading Skeleton */}
      {loading && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 animate-pulse text-accent" aria-hidden="true" />
            <span>Mencari lagu secara otomatis dari sumber gratis...</span>
          </div>
          <div className="glass-card rounded-2xl p-2 sm:p-3">
            <TrackListSkeleton count={7} />
          </div>
        </div>
      )}

      {/* Search Results */}
      {!loading && searched && results.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              Menampilkan <strong className="text-ink-primary">{results.length}</strong> hasil untuk{' '}
              <strong className="text-ink-primary">&ldquo;{debouncedQuery}&rdquo;</strong>
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
              <Database className="h-3 w-3 text-accent" aria-hidden="true" />
              {fromCache ? 'Dari Cache Lokal (Instan)' : 'Live API & Disimpan ke Cache'}
            </span>
          </div>

          <div className="glass-card rounded-2xl p-2 sm:p-3">
            <div className="space-y-0.5">
              {visibleResults.map((track, idx) => (
                <TrackRow
                  key={`sr-${getTrackKey(track)}`}
                  track={track}
                  index={idx}
                  queue={results}
                  onAddToPlaylist={onAddToPlaylist}
                  showSource
                />
              ))}
            </div>

            {visibleCount < results.length && (
              <div className="mt-3 flex justify-center pb-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + APP_CONFIG.pageSize)}
                  className="h-9 rounded-full border border-white/10 bg-white/[0.05] px-5 text-xs font-semibold text-ink-secondary transition hover:border-accent/40 hover:bg-accent/10 hover:text-accent"
                >
                  Muat Lebih Banyak ({results.length - visibleCount} lagi)
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* No Results */}
      {!loading && searched && query.trim() && results.length === 0 && (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
          <Search className="h-10 w-10 text-ink-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-ink-primary">
            Lagu tidak ditemukan untuk &ldquo;{debouncedQuery}&rdquo;
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Coba kata kunci lain atau ganti filter sumber di atas ke Hybrid / Audius HQ.
          </p>
        </div>
      )}
    </div>
  );
}
