# Arsitektur Teknis, Aksesibilitas, & Pengujian

Math Fighter dibangun sebagai aplikasi web statis yang ringan, cepat, dan bebas ketergantungan *runtime* pihak ketiga (**zero runtime dependencies**).

---

## 1. Tech Stack

| Lapisan | Teknologi | Catatan |
|---|---|---|
| Bahasa | **TypeScript 5.7** (`strict` mode) | Tipe ketat di seluruh engine, matematika, dan UI |
| Bundler & PWA | **Vite 6** (`base: './'`) + **`vite-plugin-pwa`** | Path relatif GitHub Pages, *manifest*, ikon `192/512/maskable/180`, & Service Worker *auto-update* offline |
| Rendering Game | **HTML5 Canvas 2D** | Resolusi virtual `480×760` dengan *DPR scaling* hingga `2×` |
| Audio & Suara | **Web Audio API** + **Web Speech API** | Efek suara disintesis real-time (tanpa file MP3 eksternal) + pembacaan `id-ID` |
| Penyimpanan | **Web `localStorage`** | Skema terversi (`schemaVersion: 2`) dengan migrasi & pemulihan JSON rusak |
| Pengujian | **Vitest 3** | 10 suite pengujian terautomasi (39 unit test) |
| CI/CD | **GitHub Actions → GitHub Pages** | Otomatis jalankan `typecheck`, `test`, `build`, dan deploy setiap push ke `main` |

---

## 2. Struktur Direktori

```text
math-fighter/
├── .github/workflows/deploy.yml  # Pipeline CI/CD otomatis ke GitHub Pages
├── docs/                         # Dokumentasi lengkap (kurikulum, gameplay, wellbeing, arsitektur)
├── public/
│   ├── favicon.svg               # Ikon SVG aplikasi
│   └── icons/                    # Ikon PNG PWA (192, 512, maskable 512, apple-touch 180)
├── index.html                    # Entry HTML + font Lexend, Andika, Fredoka
├── src/
│   ├── main.ts                   # Bootstrap aplikasi
│   ├── audio/
│   │   └── soundSynth.ts         # Synthesizer Web Audio API & Web Speech API
│   ├── game/
│   │   ├── constants.ts          # Konstanta arena, clearance HUD, fuel drain per jenjang
│   │   ├── engine.ts             # Loop gameplay, fisika, tabrakan, star power, efek
│   │   ├── input.ts              # Input hybrid (drag, tap-to-glide, multi-touch, keyboard)
│   │   ├── missionDirector.ts    # Tema sektor, scaling kecepatan, spawner, HP Mini-Boss
│   │   ├── renderer.ts           # Renderer Canvas 2D (langit, pesawat, musuh, pil peringatan)
│   │   ├── skyTransition.ts      # Interpolasi halus palet langit siang→malam
│   │   ├── starRewards.ts        # Pangkat pilot, aturan buka pesawat, Star Power
│   │   └── types.ts              # Definisi tipe entitas & HUD snapshot
│   ├── math/
│   │   ├── adaptiveEngine.ts     # Skill level kontinu, spaced repetition, anti-repeat
│   │   ├── curriculum.ts         # Generator soal Level 1–12 + petunjuk mental math
│   │   └── types.ts              # Preset jenjang, topik, tipe soal & visual aid
│   ├── pwa/
│   │   └── installManager.ts     # Pengelola beforeinstallprompt & deteksi mode standalone
│   ├── storage/
│   │   └── profileStore.ts       # Multi-profil, sanitasi data, migrasi skema v1→v2
│   ├── styles/
│   │   └── main.css              # Design system, responsif HP/iPad/Desktop, safe-area, a11y
│   ├── ui/
│   │   ├── appController.ts      # Orkestrator layar (Welcome, HUD, Pause, Modal)
│   │   ├── dialogFocus.ts        # Focus trap keyboard, auto-focus aman, tombol Esc
│   │   ├── escapeHtml.ts         # Sanitasi XSS untuk nama profil & pesan dinamis
│   │   ├── hudSync.ts            # Diff-based HUD updater (hindari mutasi DOM berulang)
│   │   ├── mathModal.ts          # Modal soal, stepper pra-terbang, feedback 1,6 detik
│   │   ├── parentPanel.ts        # Gerbang Orang Tua & Dashboard 3 tab (WAI-ARIA tabs)
│   │   ├── visualAidSvg.ts       # Generator SVG konkret (benda, perbandingan, pecahan, grid)
│   │   └── wellbeingModals.ts    # Modal Jeda Mata 20-20-20, Batas Harian, & Jam Malam
│   └── wellbeing/
│       ├── guidelines.ts         # Konfigurasi default WHO/IDAI/AAP
│       ├── parentalGate.ts       # Soal verifikasi dewasa & hashing PIN 4 digit
│       └── screenTimeManager.ts  # Evaluasi kuota, jeda mata, jam malam, & reset harian
└── tests/                        # 10 suite pengujian Vitest (39 test)
```

---

## 3. Alur Arsitektur

```mermaid
flowchart TD
    App["AppController (UI & Alur Layar)"] --> Engine["MathFighterEngine (Canvas 2D Loop)"]
    App --> Adaptive["AdaptiveEngine + Curriculum (Lv 1–12)"]
    App --> Wellbeing["ScreenTimeManager & ParentalGate"]
    App --> Store["ProfileStore (localStorage)"]
    App --> Modals["MathModal / WellbeingModals / ParentPanel"]
    Engine --> HudSync["HudDomSync (Diff-Based HUD)"]
    Engine --> Input["GameInputController (Touch & Keyboard)"]
    Engine --> Renderer["GameRenderer (Canvas 2D)"]
    Modals --> Focus["DialogFocus (Focus Trap & A11y)"]
    Modals --> Audio["SoundSynth (Web Audio & Speech)"]
```

---

## 4. Keputusan Desain Utama

1. **Zero Runtime Dependencies & 100% Static:**
   - Memastikan waktu muat sangat cepat (~40 kB gzip JS + ~6 kB gzip CSS), bekerja lancar di perangkat kelas rendah/tablet sekolah, dan bebas biaya hosting (GitHub Pages).
2. **Diff-Based HUD (`HudDomSync`):**
   - Pembaruan HUD membandingkan nilai baru dengan *snapshot* sebelumnya dan hanya menyentuh DOM ketika nilainya benar-benar berubah, sehingga *frame rate* gameplay tetap stabil.
3. **Aksesibilitas & Game UI/UX (`WCAG 2.1 AA`):**
   - *Focus trap* pada seluruh modal (`dialogFocus.ts`), atribut `inert` + `aria-hidden` pada HUD saat overlay terbuka, ring `:focus-visible` kontras tinggi, tombol profil semantik (`<button aria-pressed>`), WAI-ARIA `tablist/tab/tabpanel`, `aria-live="polite"`, dukungan *pinch-zoom*, dan sinyal non-warna (`✓`/`✕`).
4. **Tipografi Adaptif & Konsisten:**
   - Seluruh antarmuka memakai **Lexend** agar konsisten lintas profil (termasuk saat berpindah antara pilot TK dan SD), sementara font ramah pemula **Andika** (*single-storey `a` & `g`*) diterapkan khusus pada konten soal matematika jenjang TK.
5. **Pengamanan Layout & Sentuh Safari iPadOS/iOS:**
   - *Safe-area inset* 4 sisi (`env(safe-area-inset-*)`), pembatasan aturan `:hover` hanya untuk perangkat mouse (`@media (hover: hover) and (pointer: fine)`) untuk mencegah *sticky hover* antar-modal, reset `firePointerId` otomatis saat modal terbuka, dan grid `minmax(0, 1fr)` + gaya WebKit untuk `<input type="time">`.

---

## 5. Pengujian & CI/CD

### Suite Pengujian (`npm test`)
Terdapat **10 file pengujian (39 unit test)** di folder `tests/`:
- `curriculum.test.ts` — stress test ~2.500+ soal lintas 12 level, akurasi matematis pecahan beda penyebut (`gcd === 1`), non-spoiler hints, dan strategi *mental math* olimpiade.
- `adaptiveEngine.test.ts` — progresi kesulitan bertahap, kunci rentang jenjang, *spaced repetition* 24h/3d/7d, anti-pengulangan topik berturut-turut, dan kasus *interleaved review* Kelas 3.
- `hudSync.test.ts` — verifikasi *diff-based HUD* dan status aksesibilitas/peringatan non-warna.
- `screenTimeManager.test.ts` & `parentalGate.test.ts` — kuota harian, reset ganti hari, jam malam melewati tengah malam, PIN & verifikasi dewasa.
- `profileStore.test.ts` — multi-profil, migrasi skema v1→v2, pemulihan JSON rusak.
- `missionDirector.test.ts`, `skyTransition.test.ts`, `starRewards.test.ts` — tema sektor, kurva perlawanan musuh & *bullet cap* Sektor 1–15+, interpolasi langit, pangkat pilot, & pembukaan pesawat.
- `installManager.test.ts` — pengelolaan `beforeinstallprompt`, deteksi mode *standalone*, dan pembersihan status setelah instalasi PWA.

### Pipeline Deploy (`.github/workflows/deploy.yml`)
Setiap *push* ke branch `main` otomatis menjalankan:
1. `npm ci`
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm test` (`vitest run`)
4. `npm run build` (`vite build`)
5. Deploy artefak `./dist` ke **GitHub Pages**.

---

Kembali ke [Indeks Dokumentasi](./README.md) · [README Utama](../README.md).
