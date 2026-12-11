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

## 3. Sektor Tak Terbatas, Evolusi Musuh, & Mini-Boss

Misi berjalan tanpa batas (*endless mission*) dengan transisi langit siang→malam yang halus (`src/game/skyTransition.ts` & `src/game/missionDirector.ts`):

- **5 Tema Siklus Langit:** *Langit Pagi* → *Siang Cerah* → *Senja Jingga* → *Malam Berbintang* → *Galaksi Angkasa* (berulang dengan nomor siklus).
- **Durasi & Kuota Sektor Tahan Lama:** Dimulai dari `13` musuh (Sektor 1), naik `+3` per sektor hingga batas `45` musuh (Sektor 12+), sehingga setiap sektor berdurasi ~35–75 detik dan selaras dengan siklus Jeda Mata 15 menit.
- **Mini-Boss:** Muncul di akhir setiap **sektor genap** (Sektor 2, 4, 6, ...), dengan HP substansial sesuai jenjang & sektor (TK `18–42 HP`, SD 1–2 `23–53 HP`, SD 3–4 `28–64 HP`, SD 5–6 `32–68 HP`), serta **Fase 2** saat HP ≤ 50% (notifikasi `⚡ Bos Fase 2!`, visor menyala oranye, & gerak lebih lincah).
- **Kecepatan Musuh Adaptif:** Faktor kecepatan `0,72×` (TK), `0,86×` (SD 1–2), `1,00×` (SD 3–4), dan `1,12×` (SD 5–6).

### Kurva Perlawanan Musuh Bertahap (Sektor 1 – 15+)

Perlawanan musuh meningkat secara landai mengikuti sektor dan jenjang agar perjalanan menuju **Pesawat Emas (Sektor 15)** terasa seru, tahan lama lintas sesi harian, sekaligus tetap adil:

| Sektor | Evolusi Musuh & Pola Serangan |
|---|---|
| **Sektor 1–3** | Pemanasan (Asteroid & Drone standar; UFO naik ke 2 HP di S3). Mini-Boss Sektor 2 menembakkan **1 bola energi pelan** dengan peringatan kedip `0,55–0,7 detik`. |
| **Sektor 4–5** | **Formasi Berpasangan** (2 musuh dengan celah menghindar lebar) & **UFO Penembak** (1 bola plasma pelan). Mini-Boss Fase 2 mulai memakai pola 2 bola lebar (SD 1–6). |
| **Sektor 6–9** | **Drone Pengejar Lembut (*Seeker*, S6+)** bercincin oranye, **Drone Berlapis (2 HP, S7+)** bercincin biru es, & **UFO 3 HP (S8+)**. |
| **Sektor 10–14** | **Asteroid Pecah (*Splitter*, 3 HP)** ber-retak kuning terbelah jadi 2 pecahan kecil saat hancur. Mini-Boss Fase 2 (SD 3–6) memakai kipas 3 bola lebar & pelan. |
| **Sektor 15+** | **Batas Aman (*Asymptotic Cap*)**: kecepatan bola energi, HP bos, dan kuota sektor berhenti naik agar Sektor 15–20+ tetap bisa ditaklukkan. |

### Pengaman *Fair-Play* & Bonus Pickup
- **Batas Bola Energi & Musuh di Layar:** Maksimal **2 bola / 5 musuh** (TK), **3 bola / 6 musuh** (SD 1–2), dan **4 bola / 7 musuh** (SD 3–6) pada satu waktu — kecepatan bola energi musuh selalu jauh lebih lambat dari kecepatan pesawat pemain (`330 px/s`).
- **Pembersihan Bola Energi Otomatis:** Seluruh bola energi musuh otomatis hilang setiap selesai menjawab soal (Stasiun Bahan Bakar, Amunisi, Bengkel Perisai), setelah Jeda Mata 20-20-20, atau saat Mini-Boss kalah.
- **Pickup Bonus Baru:** Selain `⭐ Bintang`, `⛽ +10% Bahan Bakar`, dan `⚡ +4 Amunisi`, Mini-Boss & UFO dapat menjatuhkan **`🛡️ Perisai +1`** (saat perisai berkurang) dan **`🧲 Magnet Bintang`** (menarik semua bintang & drop selama 6 detik).

---

## 4. Star Power, Pangkat Pilot, & Hanggar Pesawat

Sumber: `src/game/starRewards.ts` & `src/storage/profileStore.ts`.

### Star Power (Laser Kembar)
- Setiap mengumpulkan kelipatan **`400` skor** dalam satu misi (~1–2× per sektor), **Star Power** aktif otomatis:
  - **Laser Kembar (`⚡2x`)** selama **7 detik**.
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
