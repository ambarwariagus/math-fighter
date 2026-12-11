# Gameplay, Kontrol, & Sistem Progresi

Math Fighter memadukan permainan pesawat tempur vertikal (*vertical arcade shooter*) dengan latihan berhitung secara alami: **matematika adalah sumber energi pesawat**, bukan pop-up yang mengganggu.

---

## 1. Siklus Permainan Inti

1. **Pra-Terbang (*Pre-Flight Check* — 2 Tahap):**
   - Sebelum lepas landas dari landasan, pilot menyelesaikan 2 soal singkat dengan indikator progres visual:
     1. **Tahap 1/2 — Bahan Bakar** → mengisi tangki bahan bakar awal ke `100%`.
     2. **Tahap 2/2 — Amunisi** → mengisi `30` roket awal, lalu pesawat lepas landas!
2. **Terbang & Kumpulkan Bintang:**
   - Hancurkan asteroid, drone, UFO, dan Mini-Boss untuk mengumpulkan bintang (`⭐`) serta bonus *drop* bahan bakar (`⛽ +10%`) dan amunisi (`⚡ +4`).
3. **Stasiun Isi Ulang (Otomatis & Proaktif):**
   - **Bahan Bakar (`0–100%`)**: berkurang perlahan selama terbang. Saat menyentuh `0%`, **Stasiun Bahan Bakar** muncul (1 soal benar = isi penuh `100%`). Pilot juga dapat mengetuk bar Bahan Bakar lebih awal bila `< 95%`.
   - **Amunisi (`0–30 roket`)**: berkurang saat menembak. Saat habis, **Stasiun Amunisi** muncul (1 soal benar = isi penuh `30` roket).
   - **Bengkel Perisai (`3 Perisai`)**: tidak ada *game over* yang menghukum keras. Jika seluruh perisai habis, pesawat masuk ke **Bengkel Perisai** — 1 soal benar memulihkan `3/3` perisai dan memberi masa kebal sementara (*invulnerability*), atau pilot bisa memilih **Mendarat & Simpan Skor**.

---

## 2. Laju Konsumsi Bahan Bakar per Jenjang

Dirancang untuk menjaga *flow state* anak sesuai kelompok usia (sumber: `src/game/constants.ts`):

| Jenjang | Konsumsi Diam (`/detik`) | Konsumsi Bergerak (`/detik`) | Estimasi Durasi per Tangki |
|---|---|---|---|
| **TK** | `1,20%` | `1,40%` | ~71–83 detik |
| **SD 1–2** | `1,45%` | `1,70%` | ~59–69 detik |
| **SD 3–4** | `1,65%` | `1,90%` | ~53–61 detik |
| **SD 5–6** | `1,85%` | `2,15%` | ~47–54 detik |

---

## 3. Sektor Tak Terbatas & Mini-Boss

Misi berjalan tanpa batas (*endless mission*) dengan transisi langit siang→malam yang halus (`src/game/skyTransition.ts` & `src/game/missionDirector.ts`):

- **5 Tema Siklus Langit:** *Langit Pagi* → *Siang Cerah* → *Senja Jingga* → *Malam Berbintang* → *Galaksi Angkasa* (berulang dengan nomor siklus dan intensitas meningkat).
- **Mini-Boss:** Muncul di akhir setiap **sektor genap** (Sektor 2, 4, 6, ...), dengan HP yang disesuaikan jenjang dan nomor sektor (`base 5` TK, `7` SD 1–2, `9` SD 3–6, ditambah `+2` tiap 2 sektor hingga batas maksimum).
- **Kecepatan Musuh Adaptif:** Faktor kecepatan `0,72×` (TK), `0,86×` (SD 1–2), `1,00×` (SD 3–4), dan `1,12×` (SD 5–6) agar anak usia dini tetap nyaman mengendalikan pesawat.

---

## 4. Star Power, Pangkat Pilot, & Hanggar Pesawat

Sumber: `src/game/starRewards.ts` & `src/storage/profileStore.ts`.

### Star Power (Laser Kembar)
- Setiap mengumpulkan kelipatan **`250` skor** dalam satu misi, **Star Power** aktif otomatis:
  - **Laser Kembar (`⚡2x`)** selama **8 detik**.
  - Memulihkan **`+1 Perisai`** bila perisai belum penuh.

### 7 Pangkat Pilot
Pangkat naik ketika pilot memenuhi **kedua syarat** (total bintang akumulatif & rekor sektor tertinggi):

| Pangkat | Syarat Bintang (`⭐`) | Syarat Sektor |
|---|---:|---:|
| 🌱 **Kadet Langit** | `0` | Sektor 1 |
| 🌤️ **Pilot Awan** | `3.000` | Sektor 3 |
| ✈️ **Penerbang Ulung** | `7.500` | Sektor 6 |
| 🚀 **Kapten Stratosfer** | `15.000` | Sektor 9 |
| 🌙 **Penjelajah Bulan** | `25.000` | Sektor 12 |
| 🌌 **Laksamana Galaksi** | `40.000` | Sektor 15 |
| 👑 **Legenda Angkasa** | `65.000` | Sektor 20 |

### 7 Pesawat di Hanggar
Semua pilot memulai dengan pesawat **Matahari**, lalu membuka 6 pesawat lainnya lewat progres bintang & sektor:

| Pesawat | Syarat Bintang (`⭐`) | Syarat Sektor | Efek Visual |
|---|---:|---:|---|
| **Matahari** *(Starter)* | `0` | Sektor 1 | Kuning–oranye cerah |
| **Langit Biru** | `5.000` | Sektor 4 | Biru langit |
| **Stroberi** | `8.000` | Sektor 6 | Merah muda–magenta |
| **Zamrud** | `12.000` | Sektor 8 | Hijau zamrud |
| **Galaksi** | `18.000` | Sektor 10 | Ungu galaksi + dekorasi bintang |
| **Pelangi** | `26.000` | Sektor 12 | Gradasi pelangi penuh |
| **Emas** | `40.000` | Sektor 15 | Emas + dekorasi bintang |

---

## 5. Panduan Kontrol

| Aksi | HP / iPad / Tablet (Sentuh) | Laptop / PC (Keyboard & Mouse) |
|---|---|---|
| **Gerakkan Pesawat** | Seret jari di layar (*relative drag*) atau ketuk titik tujuan (*tap-to-glide*) | `WASD` atau tombol Panah (`↑ ↓ ← →`) |
| **Tembak Roket** | Tekan / tahan tombol **`🚀 Tembak`** (mendukung *multi-touch* sambil menggeser pesawat) | `Spasi` atau klik tombol **`🚀 Tembak`** |
| **Isi Ulang Proaktif** | Ketuk bar **`⛽ Bahan Bakar`** atau **`⚡ Amunisi`** | Klik bar atau fokus dengan `Tab` |
| **Jawab Soal Cepat** | Ketuk pilihan jawaban | Angka **`1`–`4`**, tombol Panah + `Enter`, atau `Tab` |
| **Jeda / Tutup Modal** | Ketuk tombol **`⏸️`** | **`P`** atau **`Esc`** |
| **Suara** | Ketuk **`🔊` / `🔇`** | Klik **`🔊` / `🔇`** |

---

Kembali ke [Indeks Dokumentasi](./README.md) · [README Utama](../README.md).
