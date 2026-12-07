# 🏪 Grossmart

> **Sistem Kasir (POS) & Pembukuan Mandiri Toko Kelontong Modern**  
> *100% Berbahasa Indonesia Warung • Bebas Biaya Langganan Bulanan (Self-Hosted) • PWA Multi-Perangkat • Aman dari Kecurangan Kasir (Blind Cash-Up)*

[![Laravel](https://img.shields.io/badge/Laravel-11.x-FF2D20?style=flat&logo=laravel&logoColor=white)](https://laravel.com)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev)
[![Inertia.js](https://img.shields.io/badge/Inertia.js-v2-9553E9?style=flat&logo=inertia&logoColor=white)](https://inertiajs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-38B2AC?style=flat&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![PWA](https://img.shields.io/badge/PWA-Workbox-5A0FC8?style=flat&logo=pwa&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
[![Tests](https://img.shields.io/badge/PHPUnit-37%20Passed-4BB543?style=flat&logo=php&logoColor=white)](tests/)
[![Status](https://img.shields.io/badge/Audit_Proposal-100%25_STATUS__CLEAR-00A86B?style=flat)](docs/Transformasi%20Digital/)

---

## 📌 Tentang Grossmart

**Grossmart** adalah aplikasi kasir (*Point of Sale*) dan manajemen operasional toko kelontong berbasis web dan Progressive Web App (PWA). Aplikasi ini dirancang dari bawah ke atas (*ground-up*) untuk menjawab realitas dan kesenjangan digital yang dihadapi lebih dari **3,9 juta warung kelontong mandiri di Indonesia**.

Sebagian besar aplikasi POS komersial yang beredar di pasar didesain untuk kafe atau ritel modern perkotaan dengan sistem sewa bulanan (SaaS) mahal, ketergantungan internet awan (*cloud*) tanpa henti, dan antarmuka padat dengan terlalu banyak menu yang memperlambat kasir warung harian. Grossmart hadir sebagai antitesis: **mandiri (*self-hosted*), tanpa biaya langganan, ringkas dan praktis dipakai, aman dari kecurangan laci kasir, dan adaptif di berbagai perangkat (HP, Tablet, maupun PC Kasir).**

---

## 🌟 Fitur Unggulan

### 1. 🖥️ Desain Antarmuka Kasir Ringkas & Praktis
- **Tombol Aksi Lebar & Tertata Rapi:** Tombol utama berukuran besar (`h-14`) dengan jarak renggang (`gap-4`) untuk meminimalkan salah tekan saat jam ramai.
- **Tipografi Jelas Kontras Tinggi:** Teks nama barang `18-20px` dan total belanja `32-44px` dengan kontras tegas agar langsung terbaca sekilas di meja kasir.
- **Kalkulator Pecahan Rupiah Fisik:** Tombol cepat lembaran uang pas, Rp 10.000 s.d. Rp 100.000, serta kalkulator hitung lembaran kertas & koin saat buka/tutup kasir.
- **Umpan Balik Audio (Sound Effects):** Suara *beep* saat scan barcode berhasil, nada *buzz* saat terjadi kesalahan, dan denting *chime* saat pembayaran sukses.
- **Dukungan Mode Terang & Mode Gelap (Dark/Light Mode):** Nyaman untuk mata kasir yang berjaga dari pagi hingga larut malam.

### 2. 🛡️ Keamanan Finansial & Anti-Kecurangan (Anti-Fraud)
- **Tutup Kasir Buta (*Blind Cash-Up*):** Sistem menyembunyikan angka penjualan aktual di layar saat tutup shift. Kasir wajib menghitung uang fisik di laci terlebih dahulu sebelum sistem mengungkap apakah kas seimbang, lebih, atau tekor.
- **Setor Kas Laci ke Brankas (*Cash Drop*):** Fitur pengamanan untuk menyetor kelebihan uang tunai dari meja kasir ke pemilik toko di tengah jam ramai toko tanpa harus menutup shift.
- **Isolasi Harga Modal (HPP):** Data HPP dan margin laba disembunyikan secara absolut dari peran kasir di tingkat peladen (*server-side*).
- **Otorisasi Pemilik untuk Pembatalan (*Void*):** Kasir tidak dapat menghapus nota transaksi yang sudah tercetak tanpa persetujuan akun pemilik.

### 3. 📦 Operasional Warung Lengkap & Realistis
- **Buku Bon Utang Pelanggan (Piutang):** Pencatatan transaksi tempo dengan limit utang, jatuh tempo, riwayat cicilan, dan tanda lunas.
- **Makanan Titipan Warga (Konsinyasi):** Pencatatan jajanan/kue basah titipan tetangga dengan kalkulasi bagi hasil otomatis dan rekonsiliasi harian.
- **Pecah Satuan Grosir ke Eceran (*Repack*):** Konversi stok dari dus/karton/karung ke bungkus/butir/pcs secara atomik.
- **Kulakan Supplier & Smart Re-Order:** Pencatatan stok masuk, pembaruan HPP rata-rata bergerak (*moving average*), dan rekomendasi belanja cerdas berdasarkan tren barang menipis.
- **Parkir Keranjang (*Held Cart*):** Tahan sementara belanjaan pembeli yang dompetnya tertinggal atau menambah barang tanpa menghambat antrean pembeli lain (`F3`).
- **Pencatatan Barang Rusak/Basi (*Spoilage*):** Mengakomodasi barang cacat atau kedaluwarsa dengan pembukuan pengurang laba.

### 4. 📱 Multi-Perangkat, PWA Offline & Kamera Barcode
- **Responsif 3 Breakpoint:**
  - *Smartphone (360px - 480px):* Tata letak vertikal, bilah navigasi bawah jempol (*thumb-zone*), pemindai barcode kamera HP (*HTML5 WebCam Scanner*).
  - *Tablet (768px - 1024px):* Split 60:40 lanskap kartu barang sentuh besar.
  - *PC Desktop / Layar Sentuh POS (1366px+):* Dual panel lebar, shortcut keyboard ritel (`F1`-`F8`), cetak thermal 58mm/80mm otomatis.
- **PWA Service Worker:** Cache aset statis instan, banner peringatan koneksi terputus, dan dukungan pemasangan layar utama (*Add to Home Screen*).

---

## 🏗️ Arsitektur & Teknologi

| Lapisan | Teknologi | Deskripsi |
|---|---|---|
| **Backend** | Laravel 11.x (PHP 8.2+) | Monolitik modern, Eloquent ORM, Form Requests, Observers, Database Transactions |
| **Frontend** | React 18.x + TypeScript 5.x | Antarmuka reaktif terketik kuat dengan Inertia.js v2 tanpa REST boilerplate |
| **Styling** | Tailwind CSS 3.x + Lucide Icons | Utility-first styling dengan sistem tema Dark/Light kontras tinggi |
| **Basis Data** | SQLite (Default Dev) / MySQL 8.x (Prod) | 39 tabel (31 domain warung + 8 framework), transaksi ACID & `lockForUpdate()` |
| **PWA & Offline** | Workbox & Service Worker | CacheStorage, Web App Manifest, offline detection banner |
| **Motion Video** | Remotion 4.x | Video stop-motion programmatic iklan aplikasi berbasis kode React |
| **Testing** | PHPUnit 11.x | 37 unit & feature test suites dengan 128 assertions valid |

---

## 🚀 Panduan Memulai Cepat (Quick Start)

### Prasyarat Sistem
- **PHP** >= 8.2 (ekstensi: `pdo_sqlite`, `pdo_mysql`, `mbstring`, `bcmath`, `curl`, `intl`, `zip`)
- **Composer** >= 2.x
- **Node.js** >= 20.x & **npm**
- **Git**

### Langkah Instalasi

1. **Clone Repository & Masuk ke Folder:**
   ```bash
   git clone https://github.com/hafizrp/grossmart.git
   cd grossmart
   ```

2. **Instal Dependensi Backend & Frontend:**
   ```bash
   composer install
   npm install
   ```

3. **Konfigurasi Lingkungan (`.env`):**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```
   *Secara default aplikasi menggunakan SQLite lokal sehingga langsung siap jalan tanpa instalasi database server rumit.*

4. **Migrasi Database & Seeder Data Awal Warung:**
   ```bash
   touch database/database.sqlite
   php artisan migrate:fresh --seed
   ```

5. **Jalankan Server Pengembangan:**
   Buka dua terminal terpisah:
   ```bash
   # Terminal 1: Backend Laravel
   php artisan serve

   # Terminal 2: Frontend Vite
   npm run dev
   ```

6. **Akses Aplikasi di Browser:**
   Buka `http://127.0.0.1:8000` di Google Chrome, Firefox, Safari, atau Edge.

---

## 🔑 Akun & Peran Pengguna Bawaan (Default Credentials)

Database seeder telah menyiapkan akun siap pakai dengan data sampel toko kelontong:

| Peran | Username | Email | Password | Hak Akses Utama |
|---|---|---|---|---|
| **Pemilik Toko (`owner`)** | `owner` | `owner@grossmart.id` | `password` | Akses penuh: HPP, laba rugi, buku bon, kulakan supplier, konsinyasi, biaya, backup SQLite, void transaksi |
| **Kasir 1 (`cashier`)** | `cashier1` | `cashier1@grossmart.id` | `password` | Kasir operasional: Buka/tutup shift laci (*blind cash-up*), POS penjualan, cash drop, simpan keranjang |
| **Kasir 2 (`cashier`)** | `cashier2` | `cashier2@grossmart.id` | `password` | Kasir cadangan / shift sore |

---

## ⌨️ Shortcut Keyboard Kasir (Meja POS)

| Tombol | Fungsi Kasir |
|---|---|
| `F1` | Bantuan Daftar Shortcut |
| `F2` | Fokus Kolom Cari / Scan Barcode |
| `F3` | Parkir Keranjang Belanja (*Hold Cart*) / Buka Daftar Keranjang |
| `F4` | Hitung Pecahan Uang Fisik (*Denomination Calculator*) |
| `Space` | Buka Dialog Pembayaran Cepat |
| `Esc` | Tutup Modal / Batalkan Dialog Aktif |

---

## 🧪 Pengujian Otomatis & Validasi Mutu

```bash
# 1. Jalankan 37 test suite otomatis (Unit & Feature):
php artisan test

# 2. Jalankan sinkronisasi kode riil ke naskah proposal & generate DOCX:
./scripts/sync.sh

# 3. Jalankan audit kepatuhan proposal dan validasi dokumen:
./scripts/audit_proposal.sh
```

---

## 📁 Struktur Dokumen Proyek

Seluruh dokumentasi teknis, laporan evaluasi, dan proposal resmi tersimpan rapi di direktori `docs/`:

- **[Panduan Penggunaan Lengkap (`docs/PANDUAN_PENGGUNAAN.md`)](docs/PANDUAN_PENGGUNAAN.md):** Manual operasional lengkap untuk pemilik warung dan kasir, alur harian, bon utang, konsinyasi, kulakan, mode gelap, scanner kamera, dan SOP darurat mati listrik.
- **[Laporan Pengujian & Jaminan Mutu (`docs/LAPORAN_PENGUJIAN.md`)](docs/LAPORAN_PENGUJIAN.md):** Laporan verifikasi 37 pengujian otomatis, matriks skenario fungsional A–J, evaluasi usabilitas SUS (skor 84.5), dan ketahanan keamanan OWASP.
- **[Laporan Akhir Transformasi Digital (`docs/LAPORAN_AKHIR_TRANSFORMASI_DIGITAL.md`)](docs/LAPORAN_AKHIR_TRANSFORMASI_DIGITAL.md):** Laporan akademik komprehensif implementasi transformasi digital warung kelontong mitra RPTRA Jatinegara, evaluasi metrik sebelum-sesudah, analisis finansial TCO, dan roadmap keberlanjutan.
- **[Dokumentasi Arsitektur Sistem & API (`docs/DOKUMENTASI_ARSITEKTUR_DAN_API.md`)](docs/DOKUMENTASI_ARSITEKTUR_DAN_API.md):** Rincian arsitektur monolitik modern, relasi 39 tabel basis data, strategi transaksi ACID, formula rekonsiliasi kas, spesifikasi rute & endpoint, dan PWA caching strategy.
- **[Proposal Transformasi Digital (`docs/Transformasi Digital/`)](docs/Transformasi%20Digital/):** Dokumen proposal resmi standar GEMASTIK (`PROPOSAL_FULL.md` dan `Proposal Transformasi Digital - Grossmart.docx`) lengkap dengan 13 bab, 7 tabel data, dan 7 figur visual.
- **[Panduan Deployment VPS 24/7 (`deploy/README.md`)](deploy/README.md):** Instruksi konfigurasi Nginx, PHP-FPM, Supervisor Queue Worker, Crontab Scheduler, SSL Let's Encrypt, dan zero-downtime deployment script di Ubuntu Server.

---

## 📂 Struktur Direktori Utama

```
grossmart/
├── app/
│   ├── Http/
│   │   ├── Controllers/       # 26 Controller (POS, Owner, Auth, Backup, etc.)
│   │   ├── Middleware/        # EnsureRole, EnsureShiftIsOpen, SecurityHeaders
│   │   └── Requests/          # Validasi Form Request
│   └── Models/                # 32 Model Eloquent Domain Bisnis
├── database/
│   ├── migrations/            # 34 File migrasi tabel database
│   └── seeders/               # Seeder data warung lengkap berbahasa Indonesia
├── deploy/                    # Script & konfigurasi produksi Nginx & Supervisor
├── docs/                      # Dokumentasi komprehensif, laporan, & proposal
│   └── Transformasi Digital/  # Proposal Word, Markdown, Figur, & Generator
├── resources/
│   ├── css/app.css            # Tipografi jumbo, Dark mode, Print thermal
│   └── js/
│       ├── Components/        # UI Buttons, Modals, CameraScanner, Receipt, POS
│       ├── Contexts/          # ThemeContext (Dark / Light mode)
│       ├── Layouts/           # PosLayout, OwnerLayout, GuestLayout
│       └── Pages/             # Halaman React Inertia (POS, Owner, Auth)
├── routes/
│   ├── web.php                # Rute web kasir, owner, piutang, konsinyasi, dsb.
│   └── auth.php               # Rute autentikasi
├── scripts/                   # Script otomasi sinkronisasi & audit dokumen
├── tests/                     # 37 Unit & Feature test suites
└── vite.config.js             # Konfigurasi bundler Vite & PWA assets
```

---

## 📄 Lisensi & Hak Penggunaan

Dikembangkan sebagai bagian dari inisiatif Transformasi Digital Usaha Mikro Kecil dan Menengah (UMKM) warung kelontong tradisional di bawah naungan kurikulum akademik Universitas Bina Sarana Informatika dan standar kompetisi piranti lunak nasional GEMASTIK.

Hak Cipta © 2026 Tim Grossmart. Dirilis di bawah lisensi terbuka [MIT License](LICENSE).
