# Kesehatan Layar Anak & Panduan Orang Tua

Math Fighter dirancang dengan prinsip **Digital Wellbeing** sejak awal — bukan sekadar game edukasi, melainkan ruang belajar yang membantu keluarga menjaga kebiasaan menatap layar yang sehat.

---

## 1. Landasan Pedoman Kesehatan

Seluruh batas bawaan (*default*) disusun merujuk pada pedoman kesehatan anak dan mata (sumber: `src/wellbeing/guidelines.ts`):

- **WHO & IDAI (Usia TK / 4–5 Tahun):** Total waktu layar harian maksimal 60 menit (lebih sedikit lebih baik), bersifat edukatif, dan didampingi orang tua. Default Math Fighter diatur **25 menit/hari** agar tetap menyisakan ruang sehat harian.
- **IDAI & AAP (Usia SD / 6–12 Tahun):** Waktu layar rekreasi dibatasi tanpa mengorbankan aktivitas fisik, interaksi sosial, dan tidur berkualitas (hindari layar minimal 1 jam sebelum tidur).
- **Aturan Mata 20-20-20:** Setiap 15–20 menit menatap layar, anak dianjurkan memandang objek berjarak ~6 meter (20 kaki) selama 20 detik sambil berkedip pelan untuk mencegah mata lelah (*digital eye strain*) dan risiko miopia.

---

## 2. Pengaturan Waktu Layar Bawaan per Jenjang

| Jenjang | Batas Harian Default | Interval Jeda Mata | Durasi Jeda Mata | Kunci Jam Malam (*Bedtime*) |
|---|---:|---:|---:|---|
| **TK** | `25 menit` | Setiap `15 menit` | `20 detik` | `19:30 – 06:00` |
| **SD 1–2** | `35 menit` | Setiap `20 menit` | `20 detik` | `20:00 – 06:00` |
| **SD 3–4** | `45 menit` | Setiap `20 menit` | `20 detik` | `20:30 – 06:00` |
| **SD 5–6** | `50 menit` | Setiap `20 menit` | `20 detik` | `21:00 – 06:00` |

### Perilaku Otomatis Penjaga Waktu Layar (`src/wellbeing/screenTimeManager.ts`)
- **Hanya menghitung waktu aktif:** Timer otomatis berhenti saat game dijeda, sedang menjawab modal jeda, atau saat tab browser diminimalkan/berpindah (`visibilitychange`).
- **Peringatan lembut 5 menit terakhir (*Wind Down*):** Pil waktu di HUD berubah oranye hangat sebagai pengingat lembut sebelum sesi berakhir.
- **Reset otomatis setiap ganti hari:** Kuota harian, waktu terpakai, bonus tambahan kemarin, dan statistik harian otomatis di-reset ke `0` mengikuti tanggal lokal perangkat (`YYYY-MM-DD`), termasuk bila tab dibiarkan terbuka semalaman.
- **Jeda Mata 20-20-20 Ramah Anak:**
  - Menampilkan panduan visual 3 langkah (**`🪟 Lihat Jauh`** → **`😌 Kedip Pelan`** → **`🔔 Dengar Bunyi`**) beserta cincin hitung mundur 20 detik.
  - Panduan suara Bahasa Indonesia dan bunyi tanda selesai aktif otomatis untuk **semua jenjang (TK–SD 6)** selama audio game aktif (`🔊`), sehingga anak benar-benar bisa menoleh keluar jendela tanpa harus terus menatap layar.

---

## 3. Panel Orang Tua (*Parental Control*)

### Gerbang Verifikasi (`src/wellbeing/parentalGate.ts`)
Untuk mencegah anak mengubah pengaturan atau menghapus profil secara tidak sengaja, **Panel Orang Tua** dilindungi oleh:
- **Default:** Hitungan singkat tingkat dewasa (sebelum PIN diatur).
- **Opsional:** **PIN 4 digit Orang Tua** yang bisa diatur sendiri (disimpan dalam bentuk *hash*, bukan teks polos).

### Tiga Tab di Panel Orang Tua (`src/ui/parentPanel.ts`)
1. **📊 Laporan:**
   - Menampilkan tingkat kemampuan adaptif aktif, pangkat pilot, total bintang, total soal, akurasi keseluruhan, rekor sektor, sisa waktu hari ini, serta **grafik penguasaan per materi** (Membilang, Penjumlahan, Perkalian, Pecahan, Soal Cerita, dll.).
2. **⚙️ Batas & Level:**
   - Atur **Batas Waktu Harian** (`5–120 menit`) dan **Interval Jeda Mata** (`5–40 menit`).
   - Aktifkan/nonaktifkan **Kunci Jam Malam** beserta jam mulai tidur & bangun pagi.
   - Ubah **Jenjang Belajar** atau atur rentang manual **Level Min – Maks** (`1–12`).
   - Aktifkan/nonaktifkan **Bacakan Soal Otomatis** (suara Bahasa Indonesia).
   - Beri **Tambahan Waktu Khusus Hari Ini** (`+10 menit` atau `+15 menit`).
   - Atur **PIN Orang Tua 4 Digit** dan kelola penghapusan profil pilot dengan konfirmasi 2 langkah.
3. **🩺 Riset WHO/IDAI:**
   - Ringkasan pedoman WHO, IDAI, AAP, dan tips kebiasaan layar sehat (pencahayaan terang & jarak mata 30–40 cm).

---

## 4. Privasi & Keamanan Anak

- **100% Client-Side (Tanpa Server):** Seluruh profil, progres belajar, dan pengaturan tersimpan secara lokal di browser perangkat (`localStorage`, kunci `math_fighter_state_v1`).
- **Tanpa Akun, Tanpa Pelacakan, Tanpa Iklan:** Tidak ada data pribadi anak yang dikirim ke server mana pun, tidak ada analitik pihak ketiga, dan tidak ada tautan keluar yang mengganggu di arena permainan.

---

Kembali ke [Indeks Dokumentasi](./README.md) · [README Utama](../README.md).
