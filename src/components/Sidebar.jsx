import React from 'react';
import {
  Clock,
  Heart,
  Home,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from './Artwork';

export function Sidebar({
  activeTab,
  selectedPlaylistId,
  collapsed,
  onToggleCollapse,
  onNavigate,
  onSelectPlaylist,
  onSelectLiked,
  onCreatePlaylist,
}) {
  const { playlists, likedSongs } = useLibrary();

  return (
    <aside
      aria-label="Navigasi Pustaka"
      className={`hidden shrink-0 flex-col gap-2 border-r border-white/[0.05] bg-[#0b0f19] p-2 transition-all duration-200 md:flex ${
        collapsed ? 'w-[76px]' : 'w-[260px]'
      }`}
    >
      {/* Top Library Header */}
      <div className="glass-card flex flex-col gap-1.5 rounded-xl p-2">
        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-2' : 'justify-between px-1.5 py-1'
          }`}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Perluas sidebar' : 'Ringkas sidebar'}
            className="flex items-center gap-2.5 rounded-lg p-1.5 text-ink-secondary transition hover:bg-white/[0.06] hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
                <span className="font-display text-sm font-semibold text-ink-primary">
                  Pustaka
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCreatePlaylist}
            title="Buat playlist baru"
            aria-label="Buat playlist baru"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-ink-secondary transition hover:bg-accent hover:text-[#062018] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        {/* Core nav shortcuts */}
        <nav className="flex flex-col gap-1">
          {[
            { id: 'home', label: 'Beranda', icon: Home },
            { id: 'search', label: 'Cari Lagu', icon: Search },
            { id: 'library', label: 'Pustaka Saya', icon: Library },
            { id: 'history', label: 'Riwayat', icon: Clock },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !selectedPlaylistId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`flex h-10 items-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-2.5'
                } ${
                  active
                    ? 'bg-accent/[0.12] text-accent font-semibold'
                    : 'text-ink-muted hover:bg-white/[0.06] hover:text-ink-primary'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate text-sm">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Playlists & Liked Songs Rail */}
      <div className="glass-card flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-xl p-2">
        {/* Liked Songs Pinned Item */}
        <button
          type="button"
          onClick={onSelectLiked}
          title={collapsed ? `Lagu Disukai (${likedSongs.length})` : undefined}
          className={`flex items-center rounded-lg p-1.5 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            collapsed ? 'justify-center' : 'gap-3'
          } ${selectedPlaylistId === '__liked__' ? 'bg-accent/[0.12] ring-1 ring-accent/30' : ''}`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 text-white shadow-md">
            <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
          </span>
          {!collapsed && (
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-semibold text-ink-primary">Lagu Disukai</p>
              <p className="truncate text-xs text-ink-muted">{likedSongs.length} lagu</p>
            </div>
          )}
        </button>

        {/* User Playlists */}
        {playlists.map((pl) => {
          const isSelected = selectedPlaylistId === pl.id;
          return (
            <button
              key={pl.id}
              type="button"
              onClick={() => onSelectPlaylist(pl.id)}
              title={collapsed ? pl.name : undefined}
              className={`flex items-center rounded-lg p-1.5 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                collapsed ? 'justify-center' : 'gap-3'
              } ${isSelected ? 'bg-accent/[0.12] ring-1 ring-accent/30' : ''}`}
            >
              {pl.coverUrl ? (
                <Artwork src={pl.coverUrl} alt={pl.name} className="h-11 w-11 rounded-lg" />
              ) : (
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${
                    pl.gradient || 'from-emerald-500/40 to-[#151b26]'
                  } text-sm font-bold text-ink-primary ring-1 ring-white/10`}
                >
                  {pl.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              {!collapsed && (
                <div className="min-w-0 text-left">
                  <p
                    className={`truncate text-sm font-medium ${
                      isSelected ? 'text-accent' : 'text-ink-primary'
                    }`}
                  >
                    {pl.name}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{pl.tracks.length} lagu</p>
                </div>
              )}
            </button>
          );
        })}

        {!collapsed && playlists.length === 0 && (
          <div className="mt-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-center">
            <p className="text-xs text-ink-muted">Belum ada playlist lokal.</p>
            <button
              type="button"
              onClick={onCreatePlaylist}
              className="mt-2 text-xs font-semibold text-accent hover:underline"
            >
              + Buat Playlist Pertama
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
