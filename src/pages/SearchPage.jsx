import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Database, Search, Sparkles, X } from 'lucide-react';
import { TrackListSkeleton } from '../components/Skeletons';
import { TrackRow } from '../components/TrackRow';
import { APP_CONFIG, QUICK_SEARCH_MOODS } from '../config/sources';
import { useDebounce } from '../hooks/useDebounce';
import { peekSearchCache, smartSearch } from '../services/musicApi';
import { getTrackKey } from '../utils/format';

const SOURCE_MODES = [
  { id: 'hybrid', label: 'Hybrid (Otomatis)' },
  { id: 'audius', label: 'Full MP3 (Audius HQ)' },
  { id: 'piped', label: 'Server Alternatif' },
];

export function SearchPage({ query, onQueryChange, onAddToPlaylist }) {
  const debouncedQuery = useDebounce(query, APP_CONFIG.searchDebounceMs);
  const [sourceMode, setSourceMode] = useState('hybrid');
  const [fullOnly, setFullOnly] = useState(true);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [searched, setSearched] = useState(false);
  const [visibleCount, setVisibleCount] = useState(APP_CONFIG.pageSize);
  const abortRef = useRef(null);

  useEffect(() => {
    const clean = debouncedQuery.trim();
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (!clean) {
      setResults([]);
      setSearched(false);
      setFromCache(false);
      setLoading(false);
      return;
    }

    // 0ms instant memory cache hit — skips loading skeleton completely!
    const instant = peekSearchCache(clean, sourceMode);
    if (instant && instant.length > 0) {
      setResults(instant);
      setFromCache(true);
      setSearched(true);
      setLoading(false);
      setVisibleCount(APP_CONFIG.pageSize);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    (async () => {
      setLoading(true);
      setSearched(true);
      try {
        const res = await smartSearch(clean, {
          mode: sourceMode,
          limit: 28,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setResults(res.tracks || []);
        setFromCache(Boolean(res.fromCache));
        setVisibleCount(APP_CONFIG.pageSize);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => {
      controller.abort();
    };
  }, [debouncedQuery, sourceMode]);

  // Apply "Hanya Lagu Penuh" filter (auto-relaxes if no full MP3 exists so user never sees blank screen)
  const filteredResults = useMemo(() => {
    if (!fullOnly || sourceMode === 'piped') return results;
    const full = results.filter((t) => t.source === 'audius');
    return full.length > 0 ? full : results;
  }, [results, fullOnly, sourceMode]);

  const showingFallbackOnly =
    fullOnly &&
    sourceMode !== 'piped' &&
    results.length > 0 &&
    !results.some((t) => t.source === 'audius');

  const visibleResults = filteredResults.slice(0, visibleCount);

  return (
    <div className="animate-fade-in space-y-6 pb-8">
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

        {/* Source Filter Chips + Full MP3 Only Toggle */}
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

          {sourceMode !== 'piped' && (
            <button
              type="button"
              onClick={() => setFullOnly((prev) => !prev)}
              aria-pressed={fullOnly}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                fullOnly
                  ? 'border-accent/40 bg-accent/15 text-accent'
                  : 'border-white/10 bg-white/[0.04] text-ink-muted hover:text-ink-primary'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Hanya Lagu Penuh
            </button>
          )}
        </div>
      </div>

      {/* Empty State: Quick Mood Triggers */}
      {!query.trim() && (
        <section className="space-y-4">
          <p className="text-sm text-ink-muted">
            Semua lagu berlabel <span className="font-semibold text-accent">Full MP3</span>{' '}
            langsung diputar penuh secara instan tanpa buffering lama di iPhone.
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
            <span>Mencari lagu Full MP3 tercepat...</span>
          </div>
          <div className="glass-card rounded-2xl p-2 sm:p-3">
            <TrackListSkeleton count={7} />
          </div>
        </div>
      )}

      {/* Search Results */}
      {!loading && searched && filteredResults.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              Menampilkan <strong className="text-ink-primary">{filteredResults.length}</strong> hasil
              untuk <strong className="text-ink-primary">&ldquo;{debouncedQuery}&rdquo;</strong>
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
              <Database className="h-3 w-3 text-accent" aria-hidden="true" />
              {fromCache ? 'Dari Cache Lokal (0 ms)' : 'Live API & Di-cache'}
            </span>
          </div>

          {showingFallbackOnly && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              Versi Full MP3 tidak ditemukan untuk kata kunci ini — menampilkan hasil cadangan yang
              tersedia.
            </div>
          )}

          <div className="glass-card rounded-2xl p-2 sm:p-3">
            <div className="space-y-0.5">
              {visibleResults.map((track, idx) => (
                <TrackRow
                  key={`sr-${getTrackKey(track)}`}
                  track={track}
                  index={idx}
                  queue={filteredResults}
                  onAddToPlaylist={onAddToPlaylist}
                  showSource
                />
              ))}
            </div>

            {visibleCount < filteredResults.length && (
              <div className="mt-3 flex justify-center pb-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + APP_CONFIG.pageSize)}
                  className="h-9 rounded-full border border-white/10 bg-white/[0.05] px-5 text-xs font-semibold text-ink-secondary transition hover:border-accent/40 hover:bg-accent/10 hover:text-accent"
                >
                  Muat Lebih Banyak ({filteredResults.length - visibleCount} lagi)
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* No Results */}
      {!loading && searched && query.trim() && filteredResults.length === 0 && (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
          <Search className="h-10 w-10 text-ink-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-ink-primary">
            Lagu tidak ditemukan untuk &ldquo;{debouncedQuery}&rdquo;
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Coba kata kunci lebih singkat (misal judul lagunya saja) atau matikan filter Hanya Lagu
            Penuh.
          </p>
        </div>
      )}
    </div>
  );
}
