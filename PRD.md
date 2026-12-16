# Product Requirements Document (PRD) — Yuk-Pesan (v1.1 - Final)

**Nama Produk:** Yuk-Pesan  
**Platform:** Responsive Web Application (Mobile-first untuk Pelanggan, Desktop/Tablet-friendly untuk Kasir & Owner)  
**Target Bisnis:** Restoran / Kafe Kecil  
**Status Dokumen:** Final — Siap Implementasi

---

## 1. Latar Belakang & Tujuan Produk

Resto dan kafe kecil membutuhkan sistem pencatatan transaksi yang praktis tanpa perangkat keras mahal. Dalam operasional sehari-hari, **pemilik (owner) sering merangkap langsung sebagai kasir**, namun sewaktu-waktu kasir juga dijaga oleh **karyawan**.

**Yuk-Pesan** mengintegrasikan tiga kebutuhan utama dalam satu web app:
1. **Self-Order Pelanggan via QR Meja:** Pelanggan duduk, scan QR di meja lewat HP, pilih menu sendiri tanpa antre memilih menu di depan kasir, lalu tinggal menyebutkan kode pesanan untuk membayar di kasir.
2. **POS Kasir (Sistem *Pay-First*):** Menerima pesanan dari QR maupun input manual, menerima pembayaran terlebih dahulu (Tunai / Non-Tunai), baru memproses pesanan ke dapur/barista.
3. **Dashboard Bos / Admin:** Memantau penjualan harian (Subtotal, Pajak terkumpul, Total Omzet), rekap metode pembayaran, menu terlaris, serta kelola menu dan cetak QR meja.

### Aturan Bisnis Utama (v1.1)
1. **Bayar Dulu Baru Diproses (*Pay-First*):** Pesanan dari scan QR berstatus `Menunggu Pembayaran` dan **baru dapat diproses/dibuat** setelah pembayaran dikonfirmasi lunas oleh kasir.
2. **Harga Belum Termasuk Pajak (*Exclude Tax*):** Seluruh harga yang tertera di menu belum termasuk pajak. Sistem otomatis menghitung `Subtotal + Pajak (default PB1 10%, dapat diatur Owner) = Total Bayar` di keranjang pelanggan, layar kasir, struk, dan laporan harian.

---

## 2. Peran Pengguna (User Roles)

| Peran | Siapa Pengguna | Hak Akses Utama |
| :--- | :--- | :--- |
| **Pelanggan (Guest)** | Pengunjung resto/kafe lewat HP | Scan QR meja, pilih menu + catatan, lihat rincian Subtotal + Pajak + Total Tagihan, kirim pesanan, dapat Kode Pesanan untuk bayar di kasir, dan pantau status pesanan secara *real-time*. |
| **Karyawan (Kasir)** | Staf jaga kasir / pelayan | Lihat pesanan QR yang `Menunggu Pembayaran`, terima pembayaran (Tunai/Non-Tunai) untuk mulai memproses pesanan, input pesanan manual (*walk-in/takeaway*), update status penyajian, cetak struk, dan toggle cepat stok menu *Habis/Tersedia*. **Tidak bisa** ubah harga, ubah pajak, atau hapus histori lunas. |
| **Owner / Bos (Admin + Kasir)** | Pemilik resto/kafe | Seluruh akses **Kasir** (1-klik pindah mode) + Dashboard penjualan harian, pengaturan persentase Pajak, kelola menu & kategori, kelola meja & cetak QR Code, kelola akun karyawan, serta *void* transaksi lunas. |

---

## 3. Alur Kerja Utama (Pay-First Flow)

```mermaid
flowchart LR
    subgraph Pelanggan["1. Pelanggan (HP)"]
        A["Scan QR di Meja"] --> B["Pilih Menu & Catatan"]
        B --> C["Cek Subtotal + Pajak & Kirim"]
        C --> D["Tampil Kode Pesanan: Bayar di Kasir"]
        D --> E["Pantau Status: Disiapkan -> Selesai"]
    end

    subgraph Kasir["2. Layar Kasir (POS)"]
        F["Pesanan Masuk: Menunggu Pembayaran"] --> G["Terima Pembayaran & Cetak Struk"]
        G --> H["Proses Pesanan: Sedang Disiapkan"]
        I["Input Manual + Bayar Langsung"] --> H
        H --> J["Tandai Siap Disajikan / Selesai"]
    end

    subgraph Owner["3. Dashboard Bos"]
        K["Rekap Harian: Penjualan Bersih + Pajak"]
    end

    C ==> F
    G -.->|"Status: Lunas & Diproses"| E
    J -.->|"Status: Selesai"| E
    G ==> K
```

---

## 4. Spesifikasi Fitur MVP

### 4.1 Modul Pelanggan — Self-Order via Scan QR
* **Deteksi Meja Otomatis:** Setiap meja memiliki URL & QR unik (misal `/order/meja-01`) sehingga nomor meja langsung terisi otomatis.
* **Katalog Menu & Indikator Pajak:**
  * Filter kategori (*Makanan*, *Minuman*, *Snack*, dll.) & pencarian nama menu.
  * Menampilkan foto, nama, deskripsi, harga satuan (dengan keterangan jelas *belum termasuk pajak*), serta label **Habis** jika stok kosong.
* **Keranjang, Catatan & Kalkulasi Pajak:**
  * Atur jumlah item (`+` / `-`), tambah catatan per menu (contoh: *"Less sugar"*, *"Tidak pedas"*), dan isi **Nama Pemesan**.
  * Rincian biaya transparan sebelum kirim:
    * `Subtotal Pesanan`
    * `Pajak Resto / PB1 (10%)`
    * `Total yang Harus Dibayar`
* **Layar Tagihan & Pelacakan Status:**
  * Begitu pesanan dikirim, HP menampilkan **Nomor/Kode Pesanan** besar (misal `#YP-014` - `Meja 01`) dengan instruksi jelas: *"Tunjukkan kode ini & lakukan pembayaran di kasir agar pesananmu segera dibuat."*
  * Tahapan status *real-time* di HP pelanggan:
    1. `Menunggu Pembayaran di Kasir`
    2. `Pembayaran Diterima — Sedang Disiapkan`
    3. `Siap Disajikan / Selesai`
    *(atau `Dibatalkan` jika pelanggan batal memesan sebelum membayar).*

### 4.2 Modul Kasir — POS & Kontrol Pembayaran
* **Antrean Pesanan QR (Terpisah Jelas Berdasarkan Status Bayar):**
  * **Tab 1 — Menunggu Pembayaran:** Pesanan baru dari QR meja disertai bunyi notifikasi. Tombol aksi utama hanya **Terima Pembayaran** (kasir juga bisa edit item jika pelanggan minta ubah saat di meja kasir, atau **Batalkan** jika pelanggan tidak jadi bayar). **Tombol proses dapur terkunci sebelum lunas.**
  * **Tab 2 — Sedang Diproses (Sudah Lunas):** Begitu pembayaran dikonfirmasi, pesanan otomatis berpindah ke daftar pesanan yang harus disiapkan hingga klik **Selesai / Disajikan**.
* **Input Transaksi Manual (POS Kasir):**
  * Untuk pelanggan yang langsung pesan di depan kasir (*Dine-in* tanpa scan QR atau *Takeaway*). Kasir pilih menu -> sistem hitung otomatis Subtotal + Pajak -> langsung proses bayar -> masuk antrean diproses/selesai.
* **Modal Pembayaran & Struk:**
  * Metode bayar: **Tunai** (tombol nominal uang cepat + hitung kembalian otomatis) dan **Non-Tunai / QRIS** (QRIS statis toko / Debit / Transfer).
  * Struk cetak (*thermal 58mm/80mm friendly* lewat browser print) memuat: Nama Resto, Nomor Pesanan, Meja/Takeaway, Nama Kasir, Daftar Item, Subtotal, Pajak (%), Total, Metode Bayar, Tunai & Kembalian.
* **Quick Stock Toggle:**
  * Tombol cepat ubah status menu **Tersedia / Habis** langsung dari halaman kasir.

### 4.3 Modul Admin / Bos — Tracking Penjualan & Pengaturan
* **Navigasi 1-Klik Owner:** Tombol switch instan antara **Mode Kasir** dan **Dashboard Bos** (hanya muncul untuk akun Owner).
* **Dashboard Penjualan Harian:**
  * Filter rentang waktu: *Hari Ini*, *Kemarin*, *7 Hari Terakhir*, *Bulan Ini*, atau pilih tanggal.
  * Ringkasan Metrik Keuangan:
    * **Total Omzet Kotor (Gross Sales):** Total uang masuk termasuk pajak.
    * **Penjualan Bersih (Net Sales / Subtotal):** Pendapatan murni menu sebelum pajak.
    * **Total Pajak Terkumpul:** Akumulasi pajak (memudahkan pemilik menyisihkan pajak daerah/PB1).
    * **Jumlah Transaksi Lunas** & **Rincian Tunai vs Non-Tunai** (untuk cocokkan kas laci harian).
  * **Menu Terlaris:** Peringkat menu berdasarkan kuantitas terjual & nilai penjualan.
  * **Riwayat Transaksi & Ekspor CSV:** Detail seluruh transaksi beserta kasir pencatatnya, dilengkapi fitur *Void Transaksi* (wajib isi alasan, khusus Owner).
* **Manajemen Menu, Meja & Pengaturan Toko:**
  * **Menu & Kategori:** Tambah, ubah, hapus kategori dan item menu (nama, harga sebelum pajak, foto/ikon, deskripsi).
  * **Meja & Cetak QR:** Tambah meja dan cetak kartu QR Code siap tempel per meja dalam satu klik.
  * **Pengaturan Toko & Pajak:** Ubah nama kafe/resto, alamat/catatan kaki struk, serta **persentase Pajak** (default `10%`, bisa diubah kapan saja).
  * **Akun Karyawan:** Kelola akun & PIN login untuk staf kasir.

---

## 5. Arsitektur Teknis & Tech Stack

| Komponen | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Framework Utama** | **Next.js (App Router) + TypeScript** | Menggabungkan Frontend (Pelanggan, Kasir, Admin) dan Backend API dalam satu proyek tanpa perlu menjalankan dua server terpisah. |
| **Styling & UI** | **Tailwind CSS + Lucide Icons** | Responsif penuh untuk layar HP pelanggan (vertikal) maupun tablet/laptop kasir, tampilan bersih & cepat. |
| **Database** | **SQLite (`better-sqlite3`)** | Database relasional berbasis file lokal yang sangat cepat, *zero-setup* (langsung jalan tanpa perlu install server DB terpisah), dan transaksi keuangan aman (ACID). |
| **Real-Time Sync** | **Auto-Polling ringan / Server-Sent Events (SSE)** | Layar kasir otomatis berbunyi & memperbarui daftar saat pesanan QR masuk, dan layar HP pelanggan otomatis berubah saat kasir klik *Bayar* / *Selesai*. |
| **QR & Print** | **`qrcode.react` + CSS `@media print`** | Generate kartu QR meja resolusi tajam dan cetak struk kasir langsung dari browser tanpa plugin tambahan. |

---

## 6. Batasan Ruang Lingkup V1 (Out of Scope)

* Integrasi Payment Gateway otomatis (Midtrans/Xendit) — V1 menggunakan verifikasi pembayaran langsung di kasir (Tunai / QRIS statis toko).
* Pemotongan stok bahan baku gramasi resep (HPP) — V1 menggunakan kontrol cepat *Tersedia / Habis*.
* Manajemen multi-cabang — V1 fokus untuk 1 outlet.
