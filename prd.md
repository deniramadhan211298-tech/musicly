# PRD — Musicly (Zero-Cost Music Streaming PWA)

> **Dokumen ini mengikuti standar ZettBOT v4.1 (Format 2-Zona).**
> Zona Atas = Blueprint Produk | Zona Bawah = Master Context & Logika Sistem Terkini.

---

## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Problem Statement
- **Nama Projek:** Musicly
- **Masalah yang Diselesaikan:** Pengguna ingin mendengarkan musik streaming modern ala Spotify secara **100% gratis**, bebas iklan, tanpa menyimpan file MP3 yang memenuhi memori HP, tanpa menyalin tautan manual, dan tetap bisa memutar lagu di latar belakang (*background playback*) saat layar iPhone dimatikan melalui PWA (iOS Safari).

### 2. Peran Pengguna
- **Pendengar (Listener / Pengguna Tunggal di Perangkat):** Dapat mencari lagu secara otomatis, memutar audio bebas iklan, mengelola antrean putar, membuat/mengedit/menghapus playlist lokal, menandai lagu favorit (*Liked Songs*), serta melihat riwayat putar tanpa perlu registrasi akun atau kartu kredit.

### 3. Arsitektur & Lingkungan Kerja (Zero-Cost Stack)
- **Model Arsitektur:** Modular (React 18 + Vite + Tailwind CSS v3 + Serverless Proxy Opsional Vercel `/api/*`).
- **Hosting Target:** Vercel Free Tier (mendukung frontend statis + serverless proxy `/api/search` & `/api/stream` untuk bebas CORS), serta tetap kompatibel penuh dengan hosting statis murni (Netlify / Cloudflare Pages / dev lokal) lewat *automatic fallback* panggilan API langsung dari browser.
- **Penyimpanan Data Lokal (0 Server Database):**
  - `IndexedDB` (`musicly_db`): Cache metadata hasil pencarian, URL stream audio berbatas waktu (*TTL*), Playlist buatan pengguna, Liked Songs, dan History.
  - `LocalStorage` (`musicly_state_v1`): Volume terakhir, mute state, mode shuffle/repeat, lagu terakhir, antrean putar, filter kategori, dan status UI sidebar.
- **Mesin Sumber Audio Hybrid (100% Gratis Tanpa API Key Berbayar):**
  1. **Audius Public API (`api.audius.co` / `discoveryprovider.audius.co`):** Lagu penuh resmi berformat `audio/mpeg` (MP3), sangat stabil & native di iOS Safari, tanpa iklan, CORS terbuka.
  2. **Piped & Invidious Multi-Instance Fallback:** Katalog musik populer mirip YouTube Music dengan pemilihan otomatis stream **audio-only `audio/mp4` / `m4a` / `mpeg`** (diprioritaskan agar kompatibel penuh dengan background audio iOS Safari, bukan `.webm`/Opus yang sering gagal di Safari).
  3. **iTunes Search API (Cadangan Metadata & Preview 30 detik):** Hanya digunakan jika semua sumber full-track sedang tidak dapat diakses.

### 4. Alur Kerja Aplikasi (User Flow)
1. Pengguna membuka **Musicly** di browser Desktop atau iPhone (atau dari ikon Home Screen setelah *Add to Home Screen*).
2. Halaman **Home** otomatis memuat konten nyata (*Trending*, *Populer*, *Santai*, *Indie & Elektronik*) dari API publik gratis dan menampilkannya bersama *Baru Diputar* serta *Quick Access Grid*.
3. Pengguna mengetik judul lagu/artis di bilah pencarian atas (desktop/mobile) → input di-debounce `400ms` → aplikasi mengecek cache lokal IndexedDB → jika belum ada/kedaluwarsa, memanggil API hybrid (proxy `/api/search` → fallback direct CORS) sambil menampilkan *loading skeleton*.
4. Pengguna mengetuk lagu → mesin HTML5 `<audio playsInline>` langsung dipicu dari *gesture* klik/tap → `navigator.mediaSession` diperbarui dengan metadata & artwork untuk Lock Screen / Control Center iPhone.
5. Saat lagu aktif, sistem otomatis melakukan *pre-fetch* URL stream lagu berikutnya di antrean agar transisi otomatis saat layar iPhone mati berjalan mulus.
6. Jika URL stream error atau kedaluwarsa, mesin otomatis mencoba format/instance cadangan lalu beralih mencari lagu sepadan di sumber alternatif (*fallback Audius*). Jika seluruh sumber gagal, muncul *toast* informatif.

### 5. Desain Basis Data Lokal (IndexedDB & LocalStorage)
Tidak menggunakan karakter underscore (`_`) pada penamaan store utama sesuai standar kerapian:
- **Store `playlists`:** `{ id, name, description, coverUrl, tracks[], createdAt, updatedAt }`
- **Store `likedSongs`:** `{ id, source, title, artist, album, duration, thumbnail, streamUrl, streamType, sourceInstance, likedAt }`
- **Store `history`:** `{ historyId, track, playedAt }` (maks. 100 entri terbaru, deduplikasi berurutan)
- **Store `searchCache`:** `{ key, query, sourceFilter, results[], fetchedAt, expiresAt }` (TTL 30 menit)
- **Store `streamCache`:** `{ trackKey, streamUrl, mimeType, sourceInstance, fetchedAt, expiresAt }` (TTL 2 jam)
- **LocalStorage `musiclyState`:** `{ volume, isMuted, shuffle, repeat, lastTrack, queue, queueIndex, sidebarCollapsed, preferredSource }`

### 6. Aturan Validasi & Logika Khusus
- **iOS Safari Autoplay & Background Audio:** Elemen `<audio>` bersifat persisten (singleton React Context), memakai atribut `playsInline`, `preload="auto"`, `x-webkit-airplay="allow"`. Pemanggilan `audio.play()` dilakukan langsung dari konteks interaksi pengguna.
- **Format Audio Safari-Safe:** Urutan prioritas MIME: `audio/mp4` / `m4a` → `audio/mpeg` (MP3) → `audio/aac` → fallback terakhir `audio/webm` (hanya jika browser mendukung `canPlayType`).
- **Service Worker Safe Streaming:** File `sw.js` hanya melakukan caching aset statis UI (HTML/CSS/JS/ikon/manifest) dan **selalu melewati (bypass)** request stream audio & API agar HTTP `206 Partial Content` (*Range Request*) di iOS Safari tidak rusak.
- **Anti-Alert/Confirm Bawaan:** Seluruh konfirmasi hapus, buat/edit playlist, pilih playlist, panduan instalasi iPhone, dan notifikasi memakai **Custom Modal & Toast**.
- **Anti-Data Dummy:** Tidak ada lagu fiktif yang di-hardcode di frontend. Konten Home diambil langsung dari endpoint publik gratis.

### 7. Rencana Antarmuka (Adaptive Visual Design — Referensi Spotify + UI/UX Pro Max)
- **Palet Warna:** Base `#0b0f19`, Surface `#151b26`, Glass `rgba(21,27,38,0.72)` + blur `18px`, Accent Neon Green `#00ffaa`, Teks utama `#f8fafc`, Teks sekunder `#94a3b8`.
- **Tipografi:** `Plus Jakarta Sans` (utama) & `Outfit` (aksen merek/judul), `tabular-nums` untuk durasi & progres waktu.
- **Desktop Layout:**
  - Top Header bar dengan tombol navigasi mundur/maju, tombol Home bulat, bilah Search pil di tengah (*focus ring* `#00ffaa`), tombol Panduan Instal iOS/PWA.
  - Left Sidebar collapsible (compact icon-rail ala referensi Spotify ↔ expanded library dengan Liked Songs, Playlist, History).
  - Main Scrollable Content dengan filter kategori pil (`Semua`, `Populer`, `Santai`, `Elektronik`, `Indie`), Quick Access 2 baris, rak album horizontal/grid responsif, dan tabel lagu rapi dengan indikator equalizer animasi.
  - Bottom Fixed Glass Player Bar (full controls: Shuffle, Prev, Play/Pause `#00ffaa`, Next, Repeat, Seekbar interaktif, Like, Add to Playlist, Queue, Volume, Expand Now Playing).
- **Mobile Layout (iPhone PWA):**
  - Top bar ringkas dengan brand Musicly & pencarian instan.
  - Konten dengan padding bawah cukup agar tidak tertutup Mini Player + Bottom Navigation Bar.
  - Floating Mini Player di atas Bottom Nav (`Home`, `Cari`, `Pustaka`, `Riwayat`) + `env(safe-area-inset-bottom)`.
  - Full-Screen Now Playing Sheet saat Mini Player diketuk.
- **Ikonografi:** 100% vektor SVG bersih (`lucide-react`), nol emoji struktural.

### 8. Kriteria Pengujian (Checklist)
- [ ] Aplikasi terbuild sukses (`npm run build`) tanpa error TypeScript/JS/CSS.
- [ ] Home memuat lagu nyata dari API gratis dan tombol filter kategori berfungsi.
- [ ] Search menampilkan *loading skeleton* (debounced), mengambil dari cache saat diulang, dan menampilkan hasil akurat.
- [ ] Klik lagu memutar audio HTML5 tanpa iklan; perpindahan halaman SPA tidak memutus audio.
- [ ] Kontrol Play/Pause, Next, Prev, Shuffle, Repeat (off/all/one), Seekbar, dan Volume berjalan mulus.
- [ ] `navigator.mediaSession` terpasang lengkap untuk Lock Screen / Control Center iPhone.
- [ ] Create/Edit/Delete Playlist, Add/Remove lagu ke Playlist, Like toggle (*Optimistic UI*), dan History tersimpan setelah refresh.
- [ ] Custom modal & toast bekerja (tidak ada `alert()` / `confirm()`).
- [ ] `manifest.json`, ikon PNG (180/192/512/maskable), meta tag iOS, `viewport-fit=cover`, dan `sw.js` terdaftar bersih.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

- **Status Arsitektur & Lingkungan Aktif:** Aplikasi **Musicly** telah selesai dibangun penuh (React 18 + Vite 6 + Tailwind CSS v3 + Vercel Serverless Proxy `/api/search.js` & `/api/stream.js` + IndexedDB + LocalStorage + PWA lengkap untuk iOS Safari).
- **Skema Penyimpanan Aktif:** IndexedDB `musicly_db` (stores: `playlists`, `likedSongs`, `history`, `searchCache`, `streamCache`) + LocalStorage `musicly_state_v1` (volume, mute, shuffle, repeat, lastTrack, queue, queueIndex, sidebarCollapsed).
- **Logika Audio & Fallback Aktif (Hybrid Dual-Engine v4):**
  1. **Zero 30s Preview Policy:** Seluruh pemanggilan iTunes preview 30 detik telah dihapus total. Filter ketat `duration >= 45 detik` diterapkan di `api/search.js`, `musicApi.js`, dan pembersihan cache lokal.
  2. **Engine 1 — HTML5 `<audio playsInline>` (Audius `Full MP3 • BG`):** 100% bebas iklan, durasi penuh, synchronous fast-path, guard anti-berhenti (`onStalled` recovery + `visibilitychange` auto-resume), dan background playback penuh saat layar iPhone dikunci (`navigator.mediaSession`).
  3. **Engine 2 — Frameless Exact Full Player (`YouTubeEngine.jsx`, `controls=0&iv_load_policy=3`):** Tidak lagi memakai kotak popup pojok kanan bawah. Dipasang rapi tanpa reload di **Panel Kanan Spotify "Sedang Diputar"** (`NowPlayingPanel.jsx` desktop), di area artwork **Full-Screen `NowPlayingSheet`** (mobile), atau sebagai thumbnail mini rapi di dalam Mini Player saat ditutup.
  4. **Mobile iOS Edge Swipe-Back (`useSwipeNavigation.js`):** Geser jari dari tepi kiri ke kanan = kembali ke halaman sebelumnya / tutup overlay aktif (dengan indikator panah floating halus & anti-bentrok slider/scroll horizontal), ditambah swipe-down untuk menutup `NowPlayingSheet`.
  5. Service Worker `public/sw.js` (`musicly-shell-v5`) hanya meng-cache app shell statis dan melewati request audio/range/API.
- **Domain Produksi Aktif:** `https://musicly-pro.vercel.app` (alias cadangan: `https://musicly-tau.vercel.app`), GitHub: `https://github.com/deniramadhan211298-tech/musicly`.
- **Log Pembaruan Resmi:**
  - `2026-12-21`: Fix layout UI (`HomePage.jsx` & `Skeletons.jsx`): Quick Access & card grid memakai CSS fluid `auto-fill/minmax`, tombol Play hover di-overlay `absolute` agar teks judul tidak pernah kepotong, deduplikasi judul pada Quick Access, serta fade halus pada pill kategori (`musicly-shell-v5`).
  - `2026-12-21`: Revisi v4 diterapkan (Spotify Right Now Playing Panel, hapus popup YouTube, hapus total preview 30s, iOS edge swipe-back + swipe-down sheet, anti-stop audio guards).
  - `2026-12-21`: Revisi Hybrid Dual-Engine (`Exact` + `Full MP3 • BG`) diterapkan.
  - `2026-12-21`: Implementasi penuh Musicly & deploy produksi ke Vercel Hobby Free.
