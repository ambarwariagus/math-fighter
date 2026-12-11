# ✈️ Math Fighter

**Game edukasi matematika *vertical shooter* ramah anak untuk jenjang TK hingga SD Kelas 6.**

[![Deploy to GitHub Pages](https://github.com/ambarwariagus/math-fighter/actions/workflows/deploy.yml/badge.svg)](https://github.com/ambarwariagus/math-fighter/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-39%20Tests-6E9F18?logo=vitest&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-22C55E)

🚀 **Mainkan Langsung:** [https://ambarwariagus.github.io/math-fighter/](https://ambarwariagus.github.io/math-fighter/)

---

**Math Fighter** mengubah latihan berhitung menjadi petualangan pesawat angkasa yang menyenangkan tanpa *game over* menghukum. Soal matematika menjadi sumber **Bahan Bakar**, **Amunisi**, dan **Perisai** pesawat — dilengkapi mesin kesulitan adaptif **Level 1–12** berstandar internasional, petunjuk *mental math* non-spoiler ala Singapore Math & olimpiade SD, serta **penjaga waktu layar sehat** berbasis pedoman WHO, IDAI, AAP, dan aturan mata 20-20-20.

Berjalan **100% di browser** (*zero runtime dependencies*, tanpa server, tanpa iklan, tanpa pelacakan) dan siap dimainkan di **HP, iPad/Tablet, maupun Laptop/PC**.

---

## ✨ Fitur Utama

- **Matematika sebagai Energi Permainan:** Tahap *Pra-Terbang* 2 langkah (Bahan Bakar → Amunisi), isi ulang otomatis maupun proaktif, dan *Bengkel Perisai* ramah anak tanpa hukuman keras.
- **Kurikulum Adaptif Level 1–12 Berstandar Internasional:** Diselaraskan dengan **Singapore Math**, **Common Core (CCSS-M K–6)**, **Cambridge Primary**, **UK National Curriculum**, dan **Kurikulum Merdeka**, lengkap dengan *spaced repetition* (24 jam → 3 hari → 7 hari) dan rotasi topik anti-kembar.
- **Petunjuk *Mental Math* Non-Spoiler:** Strategi kontekstual sesuai pola angka (*Make 10*, *Bridge Through 10*, *Place Value Split*, *Shopkeeper*, *Angka Cantik*, sifat distributif, dan *benchmark percentages*) disertai visual konkret SVG serta pembacaan suara Bahasa Indonesia.
- **Misi Tak Terbatas, Evolusi Musuh, & Progresi Hanggar:** 5 siklus langit siang→malam, Mini-Boss & UFO dengan tembakan ber-tanda peringatan (*telegraphed*), Drone *Seeker*, Asteroid *Splitter*, **Star Power** (Laser Kembar), **Magnet Bintang**, **7 Pangkat Pilot**, dan **7 Pesawat** yang dapat dibuka.
- **Kesehatan Layar & Panel Orang Tua:** Batas waktu harian per kelompok usia (reset otomatis setiap ganti hari), pengingat **Jeda Mata 20-20-20** 3 langkah dengan panduan audio otomatis untuk semua jenjang, **Kunci Jam Malam**, serta **Panel Orang Tua** ber-PIN/verifikasi dengan laporan penguasaan per materi.
- **Aksesibel, Responsif, & Siap Install (PWA Offline):** Mendukung instalasi langsung dari browser HP Android (**"📲 Pasang Aplikasi"**) dan **iPad/iPhone Safari** (*Tambah ke Layar Utama*) dengan mode layar penuh *standalone* dan dukungan main offline, plus kontrol sentuh *multi-touch* dan keyboard penuh (`WASD`/Panah, `Spasi`, `1–4`, `Tab`, `Esc`).

---

## 📚 Ringkasan Jenjang & Kurikulum

| Jenjang | Usia | Level | Materi Utama |
|---|---|---|---|
| **TK / PAUD** | 4–6 thn | Lv 1–2 | Membilang visual 1–10, perbandingan banyak/sedikit, `+`/`−` bergambar hingga 10 (*number bonds*) |
| **SD Kelas 1–2** | 6–8 thn | Lv 3–5 | `+`/`−` hingga 20 & 100, pasangan 10, `< = >`, perkalian `×2, ×3, ×4, ×5, ×10`, pembagian dasar, soal cerita 1 langkah |
| **SD Kelas 3–4** | 9–10 thn | Lv 6–8 | Perkalian & pembagian hingga `12×12`, ratusan–ribuan, pecahan visual/senilai/penyebut sama, soal cerita 2 langkah, urutan operasi |
| **SD Kelas 5–6** | 11–12 thn | Lv 9–12 | Pecahan penyebut berbeda & `pecahan × bulat`, desimal & persen (konversi), aljabar 1–2 langkah, bilangan negatif, pangkat dua, KPK, FPB, rata-rata |

👉 Lihat pemetaan lengkap, contoh soal, dan tabel strategi *mental math* di **[docs/curriculum.md](./docs/curriculum.md)**.

---

## 📖 Dokumentasi Lengkap

Seluruh penjelasan mendalam tersedia di folder [`docs/`](./docs/README.md):

| Dokumen | Isi |
|---|---|
| [Kurikulum & Pedagogi](./docs/curriculum.md) | Pemetaan Level 1–12, standar internasional, strategi petunjuk olimpiade SD, mesin adaptif, & *spaced repetition* |
| [Gameplay & Progresi](./docs/gameplay-and-progression.md) | Mekanika bahan bakar/amunisi, sektor & Mini-Boss, Star Power, 7 Pangkat Pilot, & 7 Pesawat Hanggar |
| [Kesehatan Layar & Orang Tua](./docs/wellbeing-and-parents.md) | Pedoman WHO/IDAI/AAP, Jeda Mata 20-20-20, reset kuota harian, Panel Orang Tua, & privasi anak |
| [Arsitektur & Pengujian](./docs/architecture.md) | Struktur kode, diagram arsitektur, keputusan desain UI/UX & aksesibilitas, unit test, & CI/CD |

---

## 📲 Pasang di HP Android & iPad (PWA Offline)

Math Fighter mendukung **Progressive Web App (PWA)** sehingga dapat dipasang langsung dari browser tanpa Play Store/App Store dan tetap berjalan **offline**:

- **Android (Google Chrome / Edge):** Buka [https://ambarwariagus.github.io/math-fighter/](https://ambarwariagus.github.io/math-fighter/) → ketuk tombol **`📲 Pasang Aplikasi`** di halaman utama (atau menu `⋮` → **Tambahkan ke layar utama** → **Instal**).
- **iPad / iPhone (Safari):** Buka tautan di Safari → ketuk tombol **Bagikan** (`↑`) → pilih **Tambahkan ke Layar Utama** (*Add to Home Screen*).

---

## 🎮 Kontrol Permainan

| Aksi | HP / iPad / Tablet | Laptop / PC |
|---|---|---|
| Gerak Pesawat | Seret jari (*drag*) atau ketuk tujuan (*tap-to-glide*) | `WASD` atau Panah (`↑ ↓ ← →`) |
| Tembak Roket | Tombol **`🚀 Tembak`** (*multi-touch*) | `Spasi` atau klik **`🚀 Tembak`** |
| Jawab Soal | Ketuk pilihan jawaban | Angka **`1`–`4`**, Panah + `Enter`, atau `Tab` |
| Jeda / Kembali | Tombol **`⏸️`** | **`P`** atau **`Esc`** |

---

## 🚀 Memulai Secara Lokal

### Prasyarat
- **Node.js** `>= 20` (direkomendasikan Node.js 22 LTS)
- **npm** `>= 10`

### Instalasi & Menjalankan

```bash
git clone https://github.com/ambarwariagus/math-fighter.git
cd math-fighter
npm install
npm run dev
```

### Daftar Perintah

| Perintah | Deskripsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan lokal (Vite HMR) |
| `npm run typecheck` | Memeriksa tipe TypeScript secara ketat (`tsc --noEmit`) |
| `npm test` | Menjalankan seluruh unit test sekali (`vitest run`) |
| `npm run test:watch` | Menjalankan Vitest dalam mode *watch* |
| `npm run build` | Menjalankan `typecheck` dan membangun bundle produksi ke `./dist` |
| `npm run preview` | Menjalankan pratinjau lokal hasil build produksi |

---

## 🌐 Deploy ke GitHub Pages

Repositori ini telah dilengkapi workflow otomatis di [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) dan konfigurasi path relatif (`base: './'`) di [`vite.config.ts`](./vite.config.ts):

1. Pastikan branch utama di-push ke `main`.
2. Di GitHub, buka **Settings → Pages → Build and deployment → Source** dan pilih **GitHub Actions**.
3. Setiap *push* ke `main` akan otomatis menjalankan `typecheck` → `test` → `build` → deploy ke GitHub Pages.

---

## 🔒 Privasi & Keamanan Anak

Math Fighter berjalan **100% lokal di browser** (`localStorage`). Tidak ada pembuatan akun online, tidak ada data anak yang dikirim ke server, tidak ada analitik pihak ketiga, dan tidak ada iklan.

---

## 📄 Lisensi

Dirilis di bawah lisensi [MIT](./LICENSE).
