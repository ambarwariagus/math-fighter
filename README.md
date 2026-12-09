# ✈️ Math Fighter — Game Edukasi Matematika TK–SD

**Math Fighter** adalah game web *vertical shooter* ramah anak untuk melatih kemampuan berhitung dari jenjang **TK (Fase Fondasi)** hingga **SD Kelas 6 (Fase C Kurikulum Merdeka)**. Seluruh aplikasi berjalan 100% di sisi browser (*static web app*) tanpa server dan siap dipublikasikan gratis di **GitHub Pages**.

## Fitur Utama

- **Profil Pilot & Pra-Terbang (*Pre-Flight Check*)**: Anak memasukkan nama, memilih jenjang & warna pesawat, lalu **wajib menyelesaikan soal awal** untuk mengisi tangki bahan bakar & amunisi sebelum pesawat lepas landas.
- **Soal sebagai Bahan Bakar & Amunisi**:
  - Bahan bakar berkurang perlahan saat terbang → habis → muncul **Stasiun Bahan Bakar** (soal matematika).
  - Amunisi berkurang saat menembak → habis → muncul **Stasiun Amunisi** (soal matematika).
  - Tanpa *game over* yang menghukum keras; perisai yang habis bisa diperbaiki lewat soal bengkel atau mendarat aman.
- **Misi Tak Terbatas (*Endless Mission*) & Kesulitan Adaptif**:
  - Gelombang sektor langit/angkasa tanpa batas lengkap dengan Mini-Boss berkala.
  - **Adaptive Math Engine (Level 1–12)** menyesuaikan tingkat kesulitan otomatis berdasarkan akurasi, *streak*, kecepatan jawab, serta *spaced review* untuk topik yang pernah salah.
  - Visual benda konkret SVG + fitur **Bacakan Soal (Suara Bahasa Indonesia)** untuk membantu anak TK.
- **Pengingat Waktu Layar Sehat (*Screen Time Guard*)** berbasis pedoman **WHO, IDAI, AAP, & Aturan Mata 20-20-20**:
  - Pengingat istirahat mata 20 detik setiap 15–20 menit.
  - Batas waktu harian sesuai kelompok usia (default 25–50 menit) + peringatan lembut 5 menit terakhir.
  - **Bedtime Guard** (kunci jam malam otomatis).
  - **Panel Orang Tua** terlindungi *Parental Gate* (PIN 4 digit atau soal dewasa) berisi laporan penguasaan materi & pengaturan batas waktu.
- **Kontrol Ganda**: Nyaman di **HP/Tablet** (seret jari + mode Auto-Fire ramah TK) maupun **Laptop/PC** (`WASD`/Panah + `Space`, angka `1–4` untuk jawab cepat).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Pengujian & Build

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Deploy ke GitHub Pages (`github.io`)

Proyek ini sudah dilengkapi workflow otomatis di `.github/workflows/deploy.yml` dan konfigurasi path relatif (`base: './'`) di `vite.config.ts`:

1. Push repositori ini ke GitHub pada branch `main`.
2. Buka **Settings → Pages** di repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap *push* ke `main` akan otomatis menjalankan `typecheck`, `vitest`, `build`, dan menerbitkan game ke `https://<username>.github.io/<nama-repo>/`.
