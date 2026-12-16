# Task List & Roadmap Implementasi — Yuk-Pesan (v1.1)

Daftar tugas (task list) ini disusun secara berurutan dari pondasi database hingga pengujian penuh berdasarkan [PRD.md](./PRD.md) dan [FEATURE_LIST.md](./FEATURE_LIST.md).

---

## Ringkasan Urutan Fase Pengerjaan

```mermaid
flowchart LR
    P1["Fase 1: Setup Proyek"] --> P2["Fase 2: Database & Seed"]
    P2 --> P3["Fase 3: Login & Hak Akses"]
    P3 --> P4["Fase 4: Self-Order QR (HP)"]
    P4 --> P5["Fase 5: POS Kasir (Pay-First)"]
    P5 --> P6["Fase 6: Dashboard Bos & QR Print"]
    P6 --> P7["Fase 7: Uji End-to-End"]
```

---

## Fase 1 — Inisialisasi Proyek & Fondasi Utilitas
Tujuan: Menyiapkan kerangka aplikasi web satu repositori yang siap dijalankan di lokal maupun server.

- [x] **T1.1** Inisialisasi proyek **Next.js (App Router) + TypeScript + Tailwind CSS**.
- [x] **T1.2** Instalasi paket pendukung inti: `better-sqlite3` (database), `lucide-react` (ikon UI), dan `qrcode.react` (generator QR meja).
- [x] **T1.3** Buat helper standar keuangan (`lib/currency.ts`): format Rupiah (`Rp 25.000`) dan fungsi kalkulator pajak (`hitungTagihan(subtotal, taxPercent)` -> `{ subtotal, taxAmount, totalAmount }`).
- [x] **T1.4** Siapkan layout dasar responsif dan komponen notifikasi/toast serta CSS `@media print` khusus cetak struk kasir & cetak kartu QR meja.

---

## Fase 2 — Database SQLite, Skema & Data Awal (Seed)
Tujuan: Membangun struktur penyimpanan transaksi yang aman (ACID) lengkap dengan data contoh siap pakai.

- [x] **T2.1** Buat koneksi database SQLite otomatis (`lib/db.ts`) beserta migrasi tabel otomatis saat aplikasi pertama dijalankan:
  - Tabel `settings` (nama resto, alamat, persentase pajak default `10%`, footer struk).
  - Tabel `users` (data akun `OWNER` dan `CASHIER`).
  - Tabel `tables` (daftar nomor meja & slug unik QR).
  - Tabel `categories` & `menu_items` (daftar produk & status `is_available`).
  - Tabel `orders` & `order_items` (menyimpan snapshot harga, pajak, metode bayar, kasir pencatat, waktu bayar, dan alasan void).
- [x] **T2.2** Buat generator nomor antrean/kode pesanan harian otomatis (format `#YP-001`, reset urutan setiap berganti hari atau unik per tanggal).
- [x] **T2.3** Buat script *seed* data awal otomatis jika database masih kosong:
  - Akun **Owner / Bos** (bisa akses Kasir + Admin) dan akun contoh **Karyawan Kasir**.
  - Meja `Meja 01` s/d `Meja 06`.
  - Contoh kategori (*Kopi & Minuman*, *Makanan Utama*, *Cemilan*) beserta menu kafe realistis supaya aplikasi langsung bisa dicoba.

---

## Fase 3 — Autentikasi Staf & Kontrol Akses (RBAC)
Tujuan: Memastikan pelanggan tidak perlu login, sementara halaman Kasir dan Bos terlindungi sesuai peran.

- [x] **T3.1** Buat API autentikasi (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) berbasis *HTTP-only session cookie* yang ringan dan aman.
- [x] **T3.2** Buat halaman `/login` dengan antarmuka input Username & PIN yang cepat dipakai di layar sentuh/tablet maupun keyboard kasir.
- [x] **T3.3** Terapkan proteksi route & API:
  - `/order/*` -> Terbuka untuk umum (Pelanggan scan QR).
  - `/pos` -> Wajib login (`CASHIER` atau `OWNER`).
  - `/admin/*` & aksi sensitif (Void, Edit Menu, Edit Pajak) -> Wajib role `OWNER` (jika `CASHIER` mencoba akses, otomatis diarahkan kembali ke `/pos`).
- [x] **T3.4** Buat Header Navigasi Staf dengan tombol **Switch 1-Klik (`Mode Kasir` <-> `Dashboard Bos`)** yang hanya tampil saat login sebagai `OWNER`.

---

## Fase 4 — Modul Pelanggan: Self-Order via Scan QR Meja
Tujuan: Pelanggan bisa memesan mandiri dari browser HP dengan rincian pajak yang jelas dan memantau status pesanan.

- [x] **T4.1** Buat API publik katalog meja & menu (`GET /api/public/menu?table=meja-01`) yang mengembalikan info toko, tarif pajak aktif, validitas meja, serta daftar kategori & menu.
- [x] **T4.2** Bangun halaman mobile-first `/order/[tableSlug]`:
  - Banner identitas resto & badge nomor meja aktif (misal: **Meja 01**).
  - Tab filter kategori + pencarian menu + keterangan bahwa harga belum termasuk pajak.
  - Kartu menu dengan foto/ikon, harga, serta penguncian item berlabel **Habis**.
- [x] **T4.3** Bangun *Bottom Sheet / Drawer* Keranjang Belanja:
  - Kontrol tambah/kurang jumlah porsi & input catatan per menu (*"Es sedikit"*, *"Pedas"*).
  - Input **Nama Pemesan**.
  - Rincian tagihan otomatis: `Subtotal`, `Pajak (10%)`, dan `Total Bayar`.
- [x] **T4.4** Buat API pembuatan pesanan QR (`POST /api/public/orders`) yang menyimpan pesanan dengan status awal **`UNPAID` (Menunggu Pembayaran)**.
- [x] **T4.5** Bangun halaman pelacakan pesanan `/order/status/[orderCode]`:
  - Menampilkan **Kode Pesanan** besar (`#YP-001`) dan instruksi jelas untuk membayar di kasir terlebih dahulu.
  - Auto-refresh berkala (tiap 3-4 detik) untuk memperbarui progres status secara *live*: `Menunggu Pembayaran` -> `Lunas - Sedang Disiapkan` -> `Siap Disajikan / Selesai`.

---

## Fase 5 — Modul Kasir: POS, Pay-First Queue & Cetak Struk
Tujuan: Kasir dapat memverifikasi pembayaran pesanan QR sebelum diproses, melayani pesanan walk-in, dan mencetak struk.

- [x] **T5.1** Buat API operasional kasir (`/api/pos/orders`, `/api/pos/orders/[id]/pay`, `/api/pos/orders/[id]/status`, `/api/pos/stock`).
- [x] **T5.2** Bangun tampilan **Antrean Pesanan Masuk** di `/pos` dengan pemisahan ketat:
  - **Tab Menunggu Pembayaran (`UNPAID`):** Auto-polling pesanan QR baru + bunyi notifikasi *bell*, fitur edit item sebelum bayar, tombol *Batalkan*, dan tombol utama **Terima Pembayaran** (belum ada tombol proses dapur sebelum lunas).
  - **Tab Sedang Disiapkan (`PREPARING`):** Daftar pesanan yang **sudah lunas** untuk dibuatkan makanannya, dilengkapi tombol **Tandai Selesai / Disajikan** (`COMPLETED`).
  - **Tab Riwayat Hari Ini:** Untuk melihat/cetak ulang struk transaksi hari berjalan.
- [x] **T5.3** Bangun tampilan **Input Pesanan Baru (POS Manual)** di `/pos`:
  - Pilih tipe pesanan (*Dine-in pilih meja* atau *Takeaway / Bungkus*) + nama pelanggan.
  - Klik menu cepat -> masuk keranjang kasir + catatan item -> hitung Subtotal + Pajak otomatis -> langsung buka Modal Pembayaran.
- [x] **T5.4** Bangun **Modal Pembayaran Kasir**:
  - Pilihan **Tunai** (tombol nominal uang cepat + kalkulator kembalian otomatis; tombol konfirmasi terkunci jika uang kurang dari Total Bayar) dan **Non-Tunai / QRIS**.
  - Saat pembayaran sukses, catat `cashier_id` & `paid_at`, ubah status ke `PREPARING`, dan tawarkan cetak struk langsung.
- [x] **T5.5** Bangun komponen **Struk Thermal** (`58mm/80mm`) dan panel **Quick Toggle Stok** (*Tersedia / Habis*).

---

## Fase 6 — Modul Admin / Bos: Dashboard Penjualan & Manajemen
Tujuan: Pemilik dapat melacak penjualan harian secara akurat, mencetak QR meja, dan mengatur menu/pajak.

- [x] **T6.1** Buat API laporan & analitik (`/api/admin/reports?from=...&to=...`) yang hanya menghitung transaksi berstatus lunas (`PREPARING` & `COMPLETED`) dan memisahkan transaksi `VOIDED`.
- [x] **T6.2** Bangun halaman `/admin` (**Dashboard Penjualan Harian**):
  - Filter cepat (*Hari Ini*, *Kemarin*, *7 Hari Terakhir*, *Bulan Ini*, *Pilih Tanggal*).
  - Kartu ringkasan: **Omzet Kotor (Total Masuk)**, **Penjualan Bersih (Subtotal)**, **Total Pajak Terkumpul**, **Total Transaksi**, serta breakdown **Tunai vs Non-Tunai**.
  - Grafik / tabel **Top Menu Terlaris**.
  - Tabel **Detail Transaksi** lengkap dengan tombol **Export CSV** dan fitur **Void Transaksi** (modal input alasan wajib).
- [x] **T6.3** Bangun halaman `/admin/menus` untuk CRUD Kategori & Menu (nama, kategori, harga sebelum pajak, gambar, deskripsi, status).
- [x] **T6.4** Bangun halaman `/admin/tables` untuk CRUD Meja + **Generator & Cetak Kartu QR Code** siap tempel untuk semua meja sekaligus atau per meja.
- [x] **T6.5** Bangun halaman `/admin/users` (kelola akun & PIN karyawan kasir) dan `/admin/settings` (ubah nama kafe, alamat struk, dan **Persentase Pajak %**).

---

## Fase 7 — Verifikasi & Uji Alur End-to-End
Tujuan: Memastikan tidak ada celah logika pada aturan *Pay-First*, perhitungan pajak, maupun batasan akses karyawan.

- [x] **T7.1** Uji skenario Pelanggan QR: Scan link meja -> pesan 2 item dengan catatan -> pastikan pajak 10% terhitung tepat -> status terkunci di `Menunggu Pembayaran`.
- [x] **T7.2** Uji skenario Kasir: Pesanan QR muncul di `/pos` -> proses bayar Tunai (cek hitungan kembalian & struk) -> pastikan status di HP pelanggan otomatis berubah menjadi `Sedang Disiapkan` -> klik `Selesai`.
- [x] **T7.3** Uji skenario POS Walk-in/Takeaway: Input manual dari kasir -> bayar QRIS/Non-Tunai -> cek masuk ke antrean diproses.
- [x] **T7.4** Uji skenario Hak Akses: Login sebagai `CASHIER` -> pastikan tidak bisa membuka `/admin` dan tidak bisa melakukan *Void* transaksi lunas.
- [x] **T7.5** Uji skenario Bos/Owner: Cek angka Subtotal, Pajak, Total Omzet, dan Tunai vs Non-Tunai di `/admin` cocok 100% dengan transaksi, uji *Void* mengurangi omzet dengan tepat, dan uji tampilan cetak QR Meja.
