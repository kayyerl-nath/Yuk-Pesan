# Feature List & Alur Sistem — Yuk-Pesan (v1.1)

Dokumen ini menjabarkan daftar fitur lengkap, peta halaman, siklus status pesanan (*Pay-First*), skema data, serta matriks hak akses berdasarkan [PRD.md](./PRD.md).

---

## 1. Peta Halaman & Navigasi (Sitemap)

```mermaid
flowchart TD
    subgraph Public["Akses Publik (HP Pelanggan - Tanpa Login)"]
        QR["Scan QR Meja"] --> M1["/order/[tableSlug] - Katalog Menu & Keranjang"]
        M1 --> M2["/order/status/[orderCode] - Kode Tagihan & Live Status"]
    end

    subgraph Staff["Akses Internal (Laptop / Tablet / HP Staf)"]
        L["/login - Login Username / PIN"] --> POS["/pos - Layar Utama Kasir"]
        POS <-->|"Switch 1-Klik (Khusus Owner)"| ADM["/admin - Dashboard Penjualan Harian"]
        ADM --> ADM_MENU["/admin/menus - Kelola Menu & Kategori"]
        ADM --> ADM_TBL["/admin/tables - Kelola Meja & Cetak QR"]
        ADM --> ADM_USR["/admin/users - Kelola Akun Karyawan"]
        ADM --> ADM_SET["/admin/settings - Profil Resto & Pajak (%)"]
    end
```

---

## 2. Siklus Status Transaksi (Order State Machine)

Alur di bawah memperjelas aturan **Bayar Dulu Baru Diproses (*Pay-First*)**:

```mermaid
stateDiagram-v2
    [*] --> UNPAID : Pelanggan Kirim via QR Meja
    [*] --> PREPARING : Input Manual Kasir + Langsung Bayar

    UNPAID --> PREPARING : Kasir Terima Pembayaran (Lunas)
    UNPAID --> CANCELLED : Batal Sebelum Bayar (Pelanggan/Kasir)

    PREPARING --> COMPLETED : Pesanan Selesai & Disajikan
    PREPARING --> VOIDED : Void Transaksi (Khusus Owner + Alasan)
    COMPLETED --> VOIDED : Void Transaksi (Khusus Owner + Alasan)

    CANCELLED --> [*]
    COMPLETED --> [*]
    VOIDED --> [*]
```

| Kode Status | Label di Layar | Status Bayar | Penjelasan Alur |
| :--- | :--- | :--- | :--- |
| `UNPAID` | **Menunggu Pembayaran** | Belum Bayar | Pesanan QR baru masuk. Muncul di Tab 1 Kasir. **Belum boleh dibuat dapur** sebelum kasir konfirmasi pembayaran. |
| `PREPARING` | **Sedang Disiapkan** | **Lunas** | Pembayaran (Tunai / Non-Tunai) sudah diterima kasir. Pesanan diproses dapur/barista dan masuk hitungan omzet. |
| `COMPLETED` | **Siap Disajikan / Selesai** | **Lunas** | Makanan/minuman sudah diantar atau diambil pelanggan. Transaksi selesai penuh. |
| `CANCELLED` | **Dibatalkan** | Batal (Rp 0) | Pesanan QR yang tidak jadi dibayar pelanggan. Tidak masuk hitungan omzet maupun void. |
| `VOIDED` | **Void (Dibatalkan Setelah Bayar)** | Refund / Void | Pembatalan transaksi yang terlanjur lunas (misal salah input). Hanya bisa dilakukan **Owner** dengan alasan wajib dan tercatat di audit log. |

---

## 3. Rincian Fitur per Modul

### A. Modul Pelanggan — Self-Order QR (`F-CUST`)

| ID | Nama Fitur | Detail Perilaku & Alur |
| :--- | :--- | :--- |
| `F-CUST-01` | **Auto-Detect Meja via URL QR** | Membaca parameter meja dari QR (misal `/order/meja-01`). Jika meja tidak valid/nonaktif, tampilkan pesan arahkan ke kasir. |
| `F-CUST-02` | **Katalog Menu, Kategori & Cari** | Menampilkan daftar menu aktif per kategori, kolom pencarian instan, foto menu, harga satuan (*belum termasuk pajak*), dan label **Habis** (tombol tambah terkunci jika habis). |
| `F-CUST-03` | **Keranjang & Catatan per Item** | Tambah/kurangi kuantitas item (`+`/`-`) dan isi catatan opsional per item (contoh: *"Less sugar"*, *"Pedas"*). |
| `F-CUST-04` | **Kalkulasi Pajak Transparan** | Menghitung otomatis di keranjang: `Subtotal` + `Pajak Resto (X% dari Pengaturan)` = `Total Tagihan`. |
| `F-CUST-05` | **Checkout Tanpa Login** | Pelanggan cukup mengisi **Nama Pemesan** lalu menekan **Buat Pesanan**. Sistem menghasilkan kode unik harian (contoh: `#YP-001`). |
| `F-CUST-06` | **Layar Kode Bayar & Live Status** | Menampilkan Kode Pesanan berukuran besar + instruksi *"Bayar di Kasir agar pesanan diproses"*. Halaman otomatis memperbarui status (`Menunggu Pembayaran` -> `Sedang Disiapkan` -> `Siap Disajikan`) tanpa *refresh* manual, dilengkapi tombol **Buat Pesanan Baru**. |

### B. Modul Kasir — POS & Antrean (`F-POS`)

| ID | Nama Fitur | Detail Perilaku & Alur |
| :--- | :--- | :--- |
| `F-POS-01` | **Antrean QR: Tab Menunggu Bayar** | Menampilkan pesanan QR berstatus `UNPAID` secara *real-time* beserta indikator suara/badge pesanan baru. |
| `F-POS-02` | **Penyesuaian Pesanan Sebelum Bayar** | Saat pelanggan tiba di kasir untuk bayar, kasir dapat menambah/mengurangi item pada pesanan `UNPAID` jika pelanggan berubah pikiran, atau membatalkan pesanan (`CANCELLED`). |
| `F-POS-03` | **Input POS Manual (Walk-in / Takeaway)** | Grid pemilihan menu cepat di layar kasir untuk pelanggan yang memesan langsung di kasir (pilihan tipe: *Makan di Tempat / Pilih Meja* atau *Bungkus / Takeaway*). |
| `F-POS-04` | **Modal Pembayaran (Tunai & Non-Tunai)** | Mendukung **Tunai** (input nominal uang diterima, tombol pecahan cepat Rp 20rb/50rb/100rb/Uang Pas, hitung kembalian otomatis) dan **Non-Tunai / QRIS** (pencatatan bayar QRIS statis toko/transfer). Saat dikonfirmasi, status langsung berubah ke `PREPARING` (*Lunas*). |
| `F-POS-05` | **Antrean Dapur: Tab Sedang Diproses** | Menampilkan seluruh pesanan **Lunas** (`PREPARING`) baik dari QR maupun POS manual. Kasir klik **Selesai / Sajikan** untuk mengubah status menjadi `COMPLETED`. |
| `F-POS-06` | **Cetak Struk Kasir (Thermal Friendly)** | Tampilan struk ukuran 58mm/80mm siap cetak via browser (`window.print`) berisi detail toko, kode pesanan, meja, kasir, item, subtotal, pajak, total, metode bayar, tunai, dan kembalian. |
| `F-POS-07` | **Quick Toggle Stok Menu** | Panel ringkas di layar kasir untuk mengubah status menu **Tersedia <-> Habis** dalam 1 klik yang langsung berdampak ke menu QR pelanggan. |

### C. Modul Admin / Bos — Laporan & Manajemen (`F-ADM`)

| ID | Nama Fitur | Detail Perilaku & Alur |
| :--- | :--- | :--- |
| `F-ADM-01` | **Switch 1-Klik Kasir <-> Bos** | Tombol navigasi cepat di header khusus akun **Owner** untuk berpindah antara operasional `/pos` dan laporan `/admin` tanpa login ulang. |
| `F-ADM-02` | **Ringkasan Penjualan Harian** | Kartu metrik dengan filter tanggal (*Hari Ini*, *Kemarin*, *7 Hari*, *Bulan Ini*, *Custom*): **Omzet Kotor (Gross)**, **Penjualan Bersih (Subtotal)**, **Total Pajak Terkumpul**, **Jumlah Transaksi Lunas**, serta **Rekap Kas Tunai vs Non-Tunai**. |
| `F-ADM-03` | **Analitik Menu Terlaris** | Daftar peringkat menu dengan porsi terjual tertinggi dan kontribusi pendapatan pada periode terpilih. |
| `F-ADM-04` | **Riwayat Transaksi, Void & CSV** | Tabel seluruh transaksi lengkap dengan filter status & pencatat kasir, fitur **Export CSV**, cetak ulang struk, dan tombol **Void Transaksi** (wajib isi alasan pembatalan). |
| `F-ADM-05` | **Manajemen Kategori & Menu** | Tambah, edit, hapus kategori dan produk menu (nama, deskripsi, harga sebelum pajak, URL/upload foto, status ketersediaan). |
| `F-ADM-06` | **Manajemen Meja & Cetak Kartu QR** | Tambah/edit daftar meja, lihat link pemesanan per meja, dan fitur **Print Kartu QR Meja** (lengkap dengan nama kafe, nomor meja, dan QR Code tajam siap tempel). |
| `F-ADM-07` | **Pengaturan Toko & Pajak** | Ubah Nama Resto/Kafe, alamat/telepon di struk, teks catatan kaki struk, serta **Persentase Pajak (%)** (misal `10%`, atau `0%` jika pajak dimatikan sementara). |
| `F-ADM-08` | **Manajemen Akun Karyawan** | Buat, nonaktifkan, atau reset PIN/password akun staf kasir. |

---

## 4. Aturan Perhitungan Keuangan & Pajak

Supaya pencatatan kasir akurat dan tidak terjadi selisih pembulatan:
1. `Subtotal` = $\sum (\text{Harga Satuan Menu} \times \text{Kuantitas})$
2. `Nominal Pajak` = $\text{ Pembulatan Rupiah terdekat dari } (\text{Subtotal} \times \frac{\text{Persentase Pajak}}{100})$
3. `Total Bayar` = `Subtotal` + `Nominal Pajak`
4. **Snapshot Harga & Pajak:** Saat pesanan dibuat, harga satuan menu dan persentase pajak saat itu **disimpan permanen di data transaksi**, sehingga perubahan harga menu atau perubahan tarif pajak di masa depan **tidak mengubah** angka laporan transaksi lama.

---

## 5. Matriks Hak Akses (Role-Based Access Control)

| Fitur / Aksi | Pelanggan (QR) | Karyawan (Kasir) | Owner / Bos |
| :--- | :---: | :---: | :---: |
| Lihat katalog menu & buat pesanan QR | Ya | Ya | Ya |
| Masuk layar `/pos` & terima pembayaran | Tidak | Ya | Ya |
| Edit/batalkan pesanan yang **Belum Dibayar** (`UNPAID`) | Tidak | Ya | Ya |
| Ubah status stok cepat (*Tersedia / Habis*) | Tidak | Ya | Ya |
| Cetak struk pembayaran | Tidak | Ya | Ya |
| **Void** transaksi yang **Sudah Lunas** | Tidak | **Tidak** | **Ya** |
| Lihat Dashboard omzet harian & ekspor CSV | Tidak | **Tidak** | **Ya** |
| Tambah/ubah menu, harga, dan tarif Pajak | Tidak | **Tidak** | **Ya** |
| Kelola meja, cetak QR meja, & kelola akun staf | Tidak | **Tidak** | **Ya** |

---

## 6. Gambaran Relasi Data (Database Schema Overview)

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "memproses_bayar"
    TABLES ||--o{ ORDERS : "lokasi_meja"
    CATEGORIES ||--o{ MENU_ITEMS : "memiliki"
    ORDERS ||--|{ ORDER_ITEMS : "berisi"
    MENU_ITEMS ||--o{ ORDER_ITEMS : "referensi_menu"

    SETTINGS {
        int id PK
        string store_name
        string store_address
        float tax_percent
        string receipt_footer
    }
    USERS {
        int id PK
        string name
        string username
        string pin_hash
        string role "OWNER | CASHIER"
        boolean is_active
    }
    TABLES {
        int id PK
        string name "Meja 01"
        string slug "meja-01"
        boolean is_active
    }
    CATEGORIES {
        int id PK
        string name
        int sort_order
    }
    MENU_ITEMS {
        int id PK
        int category_id FK
        string name
        string description
        int price "Harga sebelum pajak"
        string image_url
        boolean is_available
    }
    ORDERS {
        int id PK
        string order_code "#YP-001"
        string order_type "QR_DINE_IN | POS_DINE_IN | POS_TAKEAWAY"
        int table_id FK
        string customer_name
        string status "UNPAID | PREPARING | COMPLETED | CANCELLED | VOIDED"
        int subtotal
        float tax_percent_snapshot
        int tax_amount
        int total_amount
        string payment_method "CASH | QRIS_NON_CASH"
        int cash_received
        int change_amount
        int cashier_id FK
        string void_reason
        datetime created_at
        datetime paid_at
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int menu_item_id FK
        string menu_name_snapshot
        int unit_price_snapshot
        int quantity
        string notes
        int line_total
    }
```
