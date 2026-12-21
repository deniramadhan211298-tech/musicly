import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Library,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export function TopBar({
  activeTab,
  onNavigate,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  searchQuery,
  onSearchChange,
  onOpenInstallGuide,
  canInstallPrompt,
  onInstallClick,
}) {
  const handleSearchFocus = () => {
    if (activeTab !== 'search') onNavigate('search');
  };

  return (
    <header className="pt-safe z-30 flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.05] bg-[#0b0f19]/90 px-3 backdrop-blur-xl sm:h-16 sm:px-5">
      {/* Left: Brand (mobile) or History Arrows + Brand (desktop) */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 rounded-lg py-1 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#151b26] ring-1 ring-accent/40">
            <img src="/favicon.svg" alt="" className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-ink-primary">
            Musicly
          </span>
        </button>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            aria-label="Kembali"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary transition hover:bg-white/[0.12] hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            aria-label="Maju"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary transition hover:bg-white/[0.12] hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Center: Spotify-style Home circle + Wide Pill Search Bar */}
      <div className="hidden max-w-xl flex-1 items-center gap-2.5 md:flex">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Beranda"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            activeTab === 'home'
              ? 'bg-[#1c2433] text-accent ring-1 ring-accent/30'
              : 'bg-[#151b26] text-ink-secondary hover:bg-[#1e2738] hover:text-ink-primary'
          }`}
        >
          <Home className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative flex flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-4 h-[18px] w-[18px] text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={handleSearchFocus}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeTab !== 'search') onNavigate('search');
            }}
            placeholder="Apa yang ingin kamu dengarkan?"
            aria-label="Cari lagu atau artis"
            className="h-11 w-full rounded-full border border-white/[0.07] bg-[#151b26] pl-11 pr-20 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-accent/60 focus:bg-[#1a2230] focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus kata kunci"
              className="absolute right-12 flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/10 hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <span className="absolute right-10 h-5 w-px bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onNavigate('library')}
            aria-label="Buka Pustaka"
            title="Pustaka Saya"
            className={`absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/10 ${
              activeTab === 'library' ? 'text-accent' : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Library className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right: Install PWA / iOS Guide + Free Badge */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={canInstallPrompt ? onInstallClick : onOpenInstallGuide}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 text-xs font-semibold text-accent transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Pasang iPhone / App</span>
          <span className="sm:hidden">Instal</span>
        </button>

        <div
          className="hidden h-9 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#151b26] px-3 text-xs font-medium text-ink-secondary lg:inline-flex"
          title="100% Gratis & Bebas Iklan"
        >
          <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Gratis</span>
        </div>
      </div>
    </header>
  );
}
