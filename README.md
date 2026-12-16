# Yuk-Pesan — Sistem Kasir POS & Pemesanan Meja Digital

**Yuk-Pesan** adalah aplikasi web kasir (*Point of Sale*), pemesanan mandiri pelanggan melalui scan QR meja (*Self-Order*), dan dasbor pelacakan penjualan harian yang dirancang khusus untuk restoran dan kafe kecil.

Seluruh operasional—mulai dari pelanggan memesan lewat HP, verifikasi pembayaran di kasir, antrean dapur/bar, hingga laporan omzet & pajak harian pemilik—terintegrasi dalam satu aplikasi responsif tanpa perlu instalasi aplikasi tambahan.

---

## Fitur Utama

### 1. Self-Order Pelanggan via QR Meja (Tanpa Login)
- **Deteksi Meja Otomatis:** Setiap meja memiliki tautan & QR unik (`/order/[tableSlug]`).
- **Katalog Foto & Detail Item:** Filter kategori, pencarian cepat, rekomendasi barista/chef, status stok *real-time* (**Habis** otomatis terkunci), serta *Item Detail Sheet* lengkap dengan chip catatan cepat (*Less Ice*, *Less Sugar*, *Pedas Sedang*, *Saus Pisah*).
- **Kalkulasi Pajak Transparan:** Harga dasar menu belum termasuk pajak; sistem menghitung otomatis `Subtotal + Pajak PB1 (%) = Total Bayar`.
- **Tiket Pesanan Digital (*Live Status*):** Menampilkan kode tiket (`#YP-XXX`), QR tiket, dan pelacakan progres otomatis (`Menunggu Pembayaran di Kasir` → `Sedang Disiapkan` → `Siap Disajikan`).

### 2. Terminal Kasir POS & Dapur / KDS (`/pos`)
- **Sistem *Pay-First*:** Pesanan QR masuk ke tab **Antrean Bayar** (disertai bel notifikasi audio) dan baru berpindah ke antrean **Dapur & Bar** setelah pembayaran dikonfirmasi lunas oleh kasir.
- **Penyesuaian Sebelum Bayar:** Kasir dapat mengubah jumlah/item atau membatalkan tiket yang belum dibayar.
- **Kasir Cepat (Manual POS):** Input pesanan *Walk-in (Dine-in)* maupun *Takeaway* langsung dari grid foto menu.
- **Pembayaran Tunai & Non-Tunai / QRIS:** Tombol pecahan uang cepat, hitung kembalian otomatis, dan cetak **Struk Thermal (58mm/80mm)** langsung dari browser.
- **Kitchen Display (KDS) & Kontrol Stok Cepat:** Timer tunggu antrean dapur dan tombol 1-klik ubah ketersediaan menu (`Tersedia` / `Habis`) yang langsung sinkron ke menu QR pelanggan.

### 3. Dasbor Manajemen Bos / Owner (`/admin`)
- **Switch 1-Klik (`Layar Kasir` ↔ `Dasbor Bos`):** Memudahkan pemilik yang merangkap langsung sebagai kasir tanpa perlu ganti akun.
- **Analitik Penjualan Harian:** Filter *Hari Ini*, *Kemarin*, *7 Hari*, *Bulan Ini*, atau rentang tanggal khusus dengan kartu **Total Omzet Kotor (Gross)**, **Penjualan Bersih (Subtotal)**, **Total Pajak PB1 Terkumpul**, **Transaksi Lunas**, **Grafik Tren Omzet Interaktif** (per jam & harian), **Donut Chart Tunai vs QRIS**, dan **Top Menu Terlaris**.
- **Audit Transaksi, Void & Ekspor CSV:** Riwayat lengkap pencatat kasir, cetak ulang struk, ekspor laporan ke CSV, dan fitur **Void** dengan alasan wajib khusus Owner.
- **Manajemen Menu & Upload Foto:** CRUD kategori dan item menu lengkap dengan unggah foto langsung dari perangkat (`/api/admin/upload`).
- **Manajemen Meja & Cetak Kartu QR:** Tambah meja, salin tautan meja, dan cetak kartu QR bergaya *table tent* siap pasang.
- **Manajemen Tim & Pengaturan Outlet:** Kelola akun & PIN karyawan kasir, ubah nama/alamat resto, catatan kaki struk, serta persentase Pajak PB1 (%).

---

## Tech Stack

| Komponen | Teknologi |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router) + React 19 + TypeScript |
| **Styling & Ikon** | Tailwind CSS v4 + `lucide-react` |
| **Database** | SQLite lokal via built-in `node:sqlite` (WAL mode, transaksi ACID) |
| **Autentikasi** | Signed HMAC-SHA256 HTTP-only Session Cookie + PIN hashing (`crypto.scryptSync`) |
| **QR & Cetak** | `qrcode.react` + CSS `@media print` (Struk Thermal & Kartu QR Meja) |

---

## Prasyarat

- **Node.js v22.5+** (disarankan LTS/terbaru dengan dukungan modul bawaan `node:sqlite`)
- **npm**

---

## Cara Menjalankan Proyek

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Mode Pengembangan (*Development*)
```bash
npm run dev
```

### 3. Mode Produksi (*Production Build*)
```bash
npm run build
npm run start
```

Setelah server berjalan, buka aplikasi di browser:
- **Lokal:** `http://localhost:3000`
- **Perangkat HP / Tablet di Wi-Fi yang sama:** `http://<IP-LOKAL-KOMPUTER>:3000` (untuk langsung mencoba scan QR meja dari HP).

> **Catatan Database:** Saat pertama kali dijalankan, sistem otomatis membuat file database `data/yukpesan.db` lengkap dengan data awal (*seed*) berupa 8 meja, 12 menu berfoto, pengaturan pajak 10%, serta riwayat transaksi contoh 7 hari. Untuk mereset data kembali ke awal, hentikan server lalu hapus folder `data/`.

---

## Akun Bawaan (Default Seed)

Masuk melalui halaman `/login`:

| Peran | Nama Operator | Username | PIN | Hak Akses |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Bos** | Raka Pratama | `bos` | `123456` | Layar Kasir (`/pos`) + Seluruh Dasbor Manajemen (`/admin/*`) |
| **Karyawan Kasir** | Siti Rahma | `kasir` | `1234` | Hanya Layar Kasir (`/pos`), tidak dapat mengakses laporan, ubah harga/pajak, atau *Void* |

*Segera ubah PIN bawaan melalui menu **Dasbor Bos → Tim & Kasir** sebelum digunakan untuk operasional nyata.*

---

## Peta Halaman (Routes)

| Route | Akses | Fungsi |
| :--- | :--- | :--- |
| `/` | Publik | Halaman utama outlet & pemilih meja digital |
| `/order/[tableSlug]` | Publik | Katalog menu & keranjang *self-order* QR meja |
| `/order/status/[orderCode]` | Publik | Tiket digital & pelacakan status pesanan *real-time* |
| `/login` | Publik | Login shift operator POS (profil staf + keypad PIN) |
| `/pos` | Staf (Kasir & Owner) | Terminal POS, Antrean Bayar, Dapur/KDS, Riwayat, Stok Cepat |
| `/admin` | Khusus Owner | Dasbor penjualan harian, grafik omzet, *Void*, Ekspor CSV |
| `/admin/menus` | Khusus Owner | Manajemen kategori, menu, harga, dan upload foto |
| `/admin/tables` | Khusus Owner | Manajemen meja & cetak kartu QR *table tent* |
| `/admin/users` | Khusus Owner | Manajemen akun staf & reset PIN |
| `/admin/settings` | Khusus Owner | Pengaturan nama outlet, alamat struk, dan tarif pajak PB1 (%) |

---

## Konfigurasi Environment (Opsional)

Untuk *deployment* di server produksi berbasis HTTPS, buat file `.env.local`:

```env
# Kunci rahasia tanda tangan sesi (minimal 16 karakter acak)
SESSION_SECRET=ganti-dengan-string-acak-yang-panjang-dan-aman

# Aktifkan cookie Secure saat diakses melalui HTTPS
COOKIE_SECURE=true
```

---

## Struktur Proyek

```text
Yuk-Pesan App/
├── data/                     # Database SQLite lokal (auto-generated)
├── public/
│   ├── images/               # Foto hero kafe & 12 foto menu bawaan
│   └── uploads/              # Foto menu yang diunggah oleh Owner
├── src/
│   ├── app/
│   │   ├── admin/            # Halaman Dasbor Bos, Menu, Meja/QR, Staf, Pengaturan
│   │   ├── api/              # REST API (auth, public, pos, admin)
│   │   ├── login/            # Halaman Login PIN Terminal
│   │   ├── order/            # Halaman Self-Order QR & Live Status Tiket
│   │   ├── pos/              # Halaman Terminal Kasir & Dapur (KDS)
│   │   └── page.tsx          # Landing Page Outlet
│   ├── components/           # Komponen UI (POS, Dashboard, ReceiptModal, dll.)
│   └── lib/                  # DB SQLite, Auth Cookie, Kalkulator Pajak, Audio Bel
├── PRD.md                    # Product Requirements Document
├── FEATURE_LIST.md           # Rincian Fitur, State Machine, RBAC & Skema DB
└── TASK_LIST.md              # Checklist Tahapan Implementasi
```

---

## Dokumen Proyek Terkait

- [PRD.md](./PRD.md) — Dokumen spesifikasi kebutuhan produk (v1.1)
- [FEATURE_LIST.md](./FEATURE_LIST.md) — Daftar fitur, peta halaman, siklus status *Pay-First*, matriks hak akses, dan relasi database
- [TASK_LIST.md](./TASK_LIST.md) — Daftar tugas & checklist implementasi proyek
