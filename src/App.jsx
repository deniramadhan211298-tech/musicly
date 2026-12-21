import React, { useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import {
  AddToPlaylistModal,
  ConfirmModal,
  InstallGuideModal,
  PlaylistFormModal,
} from './components/Modals';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { PlayerBar } from './components/PlayerBar';
import { QueueDrawer } from './components/QueueDrawer';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { SearchPage } from './pages/SearchPage';
import { loadPlayerState, savePlayerState } from './services/storage';

function AppShell() {
  const { showToast } = useToast();
  const {
    playlists,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    clearHistory,
  } = useLibrary();
  const { currentTrack } = usePlayer();

  // Navigation stack for Spotify-like back/forward buttons
  const initialTab = (() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    return ['home', 'search', 'library', 'history'].includes(param) ? param : 'home';
  })();

  const [navStack, setNavStack] = useState([initialTab]);
  const [navIndex, setNavIndex] = useState(0);
  const activeTab = navStack[navIndex];

  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    const saved = loadPlayerState();
    return typeof saved.sidebarCollapsed === 'boolean' ? saved.sidebarCollapsed : true;
  });

  // Modals state
  const [playlistModal, setPlaylistModal] = useState(null); // null | { mode: 'create' | 'edit', playlist? }
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState(null);
  const [confirmState, setConfirmState] = useState(null); // { title, message, onConfirm }
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // Android/Desktop beforeinstallprompt event
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setShowInstallGuide(true);
      return;
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      showToast('Musicly berhasil dipasang!', 'success');
    }
    setDeferredPrompt(null);
  };

  const navigate = (tab) => {
    if (tab !== 'library') setSelectedPlaylistId(null);
    if (tab === activeTab) return;
    const nextStack = [...navStack.slice(0, navIndex + 1), tab];
    setNavStack(nextStack);
    setNavIndex(nextStack.length - 1);
  };

  const goBack = () => {
    if (navIndex > 0) {
      setNavIndex(navIndex - 1);
      setSelectedPlaylistId(null);
    }
  };

  const goForward = () => {
    if (navIndex < navStack.length - 1) {
      setNavIndex(navIndex + 1);
      setSelectedPlaylistId(null);
    }
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      savePlayerState({ sidebarCollapsed: next });
      return next;
    });
  };

  const handleOpenPlaylist = (id) => {
    setSelectedPlaylistId(id);
    if (activeTab !== 'library') navigate('library');
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0b0f19]">
      {/* Subtle OLED Ambient Top Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-emerald-500/[0.08] via-cyan-500/[0.03] to-transparent"
      />

      <TopBar
        activeTab={activeTab}
        onNavigate={navigate}
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navStack.length - 1}
        onGoBack={goBack}
        onGoForward={goForward}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenInstallGuide={() => setShowInstallGuide(true)}
        canInstallPrompt={Boolean(deferredPrompt)}
        onInstallClick={handleInstallClick}
      />

      {/* Middle Area: Sidebar + Scrollable Main Content */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          selectedPlaylistId={selectedPlaylistId}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
          onNavigate={navigate}
          onSelectPlaylist={handleOpenPlaylist}
          onSelectLiked={() => handleOpenPlaylist('__liked__')}
          onCreatePlaylist={() => setPlaylistModal({ mode: 'create' })}
        />

        <main
          className={`min-h-0 flex-1 overflow-y-auto px-4 pt-4 sm:px-6 sm:pt-5 md:pb-8 ${
            currentTrack
              ? 'pb-[calc(150px+env(safe-area-inset-bottom))]'
              : 'pb-[calc(88px+env(safe-area-inset-bottom))]'
          }`}
        >
          <div className="mx-auto w-full max-w-[1440px]">
            {activeTab === 'home' && <HomePage onAddToPlaylist={setAddToPlaylistTrack} />}
            {activeTab === 'search' && (
              <SearchPage
                query={searchQuery}
                onQueryChange={setSearchQuery}
                onAddToPlaylist={setAddToPlaylistTrack}
              />
            )}
            {activeTab === 'library' && (
              <LibraryPage
                selectedPlaylistId={selectedPlaylistId}
                onSelectPlaylist={setSelectedPlaylistId}
                onBackToGrid={() => setSelectedPlaylistId(null)}
                onCreatePlaylist={() => setPlaylistModal({ mode: 'create' })}
                onEditPlaylist={(pl) => setPlaylistModal({ mode: 'edit', playlist: pl })}
                onDeletePlaylist={(pl) =>
                  setConfirmState({
                    title: 'Hapus Playlist?',
                    message: `Playlist "${pl.name}" beserta susunan lagunya akan dihapus permanen dari browser ini.`,
                    onConfirm: () => {
                      deletePlaylist(pl.id);
                      if (selectedPlaylistId === pl.id) setSelectedPlaylistId(null);
                    },
                  })
                }
                onAddToPlaylist={setAddToPlaylistTrack}
              />
            )}
            {activeTab === 'history' && (
              <HistoryPage
                onAddToPlaylist={setAddToPlaylistTrack}
                onRequestClearHistory={() =>
                  setConfirmState({
                    title: 'Bersihkan Riwayat?',
                    message: 'Seluruh daftar lagu yang baru saja diputar akan dihapus dari riwayat lokal.',
                    onConfirm: clearHistory,
                  })
                }
              />
            )}
          </div>
        </main>
      </div>

      {/* Persistent Player Bar (Desktop Fixed Bottom + Mobile Floating Mini Player) */}
      <PlayerBar onAddToPlaylist={setAddToPlaylistTrack} />

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab={activeTab} onNavigate={navigate} />

      {/* Overlays & Drawers */}
      <NowPlayingSheet onAddToPlaylist={setAddToPlaylistTrack} />
      <QueueDrawer />

      {/* Custom Modals */}
      {playlistModal && (
        <PlaylistFormModal
          initial={playlistModal.mode === 'edit' ? playlistModal.playlist : null}
          onSubmit={(data) => {
            if (playlistModal.mode === 'edit' && playlistModal.playlist) {
              updatePlaylist(playlistModal.playlist.id, data);
            } else {
              createPlaylist(data);
            }
          }}
          onClose={() => setPlaylistModal(null)}
        />
      )}

      {addToPlaylistTrack && (
        <AddToPlaylistModal
          track={addToPlaylistTrack}
          playlists={playlists}
          onSelect={addTrackToPlaylist}
          onCreateNew={() => setPlaylistModal({ mode: 'create' })}
          onClose={() => setAddToPlaylistTrack(null)}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          onConfirm={confirmState.onConfirm}
          onClose={() => setConfirmState(null)}
        />
      )}

      {showInstallGuide && <InstallGuideModal onClose={() => setShowInstallGuide(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <LibraryProvider>
        <PlayerProvider>
          <AppShell />
        </PlayerProvider>
      </LibraryProvider>
    </ToastProvider>
  );
}
