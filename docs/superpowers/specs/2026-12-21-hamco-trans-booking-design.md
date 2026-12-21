# Desain: Aplikasi Pemesanan Hamco Trans (offline)

Tanggal: 2026-12-21

## Tujuan dan alasan
Admin Hamco Trans butuh aplikasi di HP Android untuk mencatat pemesanan kursi travel
Lubuk Sikaping ⇄ Padang **tanpa internet**, melihat kursi yang kosong dan terisi, mengirim
tiket ke penumpang lewat WhatsApp, dan menyerahkan daftar penumpang ke supir.

## Sasaran
- Satu admin di satu HP Android. Semua data tersimpan di HP itu dan semua fitur jalan tanpa internet.
- Ada 4 trip setiap hari, dan pemesanan bisa untuk tanggal berapa pun:
  - Lubuk Sikaping → Padang: 10.00 dan 17.00
  - Padang → Lubuk Sikaping: 10.00 dan 17.00
- Armada dan supir:
  - Hiace, 9 kursi penumpang
  - Hyundai, 7 kursi penumpang
  - Supir: Rahmad dan Saka
- Data penumpang: **nama, nomor HP, nomor kursi**. Tidak ada harga atau pembayaran.
- Hasil akhirnya file APK.

## Bukan sasaran
- Tidak ada harga, pembayaran, atau laporan pendapatan.
- Tidak ada akun untuk penumpang atau supir, dan tidak ada sinkronisasi antar-HP.
- Tidak ada server atau cloud.

## Yang dianggap gagal walau aplikasinya jalan
- Data pesanan hilang (karena HP diganti, aplikasi diperbarui, dll.) dan tidak bisa dipulihkan.
- Satu kursi bisa terisi dua penumpang di trip yang sama.
- Aplikasi tidak bisa dipakai saat tidak ada sinyal.

## Alur dan aturan

### Jadwal dan penugasan
- Satu trip ditentukan oleh **tanggal + arah + jam**.
- Mobil dan supir dipilih admin untuk setiap trip, tanpa pola tetap.
- Pesanan baru bisa dibuat setelah trip punya mobil dan supir.
- Pada tanggal dan jam yang sama, satu mobil atau satu supir tidak boleh dipakai di dua trip.
  Aplikasi menolak dan menjelaskan alasannya.
- Mobil sebuah trip boleh diganti. Kalau mobil baru kursinya lebih sedikit dan kursi yang
  hilang sudah terisi (misalnya kursi 8–9 saat Hiace diganti Hyundai), aplikasi menolak
  sampai penumpang di kursi itu dipindah atau dibatalkan.

### Denah kursi
Supir di kanan, kursi 1 di sebelah kiri supir. Pemilik sudah mengonfirmasi kedua susunan ini.
```
HIACE (9)          HYUNDAI (7)
[1] [Supir]        [1] [Supir]
[2] [3]            [2] [3]
[4] [5] [6]        [4] [5]
[7] [8] [9]        [6] [7]
```
Kursi kosong dan kursi terisi dibedakan dengan jelas. Mengetuk kursi kosong membuka
formulir pesanan. Mengetuk kursi terisi menampilkan data penumpangnya beserta aksi
yang tersedia.

### Pesanan
- Isinya: nama (wajib), nomor HP (wajib, format Indonesia, misalnya 08xx), dan kursi.
- Aksi untuk pesanan:
  - **Batalkan:** kursi kembali kosong.
  - **Pindah:** ke kursi lain di trip yang sama, atau ke trip dan tanggal lain, asal kursi
    tujuan kosong.
- Satu nomor HP boleh memesan beberapa kursi. Setiap kursi dicatat sebagai pesanan sendiri.

### Tiket WhatsApp
Tombol "Kirim tiket WA" membuka WhatsApp ke nomor penumpang (08xx diubah jadi 628xx)
dengan pesan yang sudah terisi:
- nama Hamco Trans
- nama penumpang
- tanggal, jam, dan rute
- nomor kursi
- mobil dan supir

Tidak ada harga di tiket. Admin sendiri yang menekan Kirim di WhatsApp. Kalau tidak ada
sinyal, WhatsApp mengirimnya nanti.

### Daftar penumpang per trip
Daftar ini memuat tanggal, jam, rute, mobil, dan supir, lalu penumpang yang diurutkan per
kursi (nomor kursi, nama, nomor HP). Daftar bisa dibagikan sebagai teks lewat menu Bagikan
Android, misalnya ke WhatsApp supir.

### Cadangan data
- **Cadangan otomatis setiap minggu** (keputusan pemilik): file cadangan disimpan ke folder
  bersama di HP (misalnya Documents/HamcoTrans), supaya tetap ada walau aplikasi dihapus
  atau datanya dibersihkan. Simpan beberapa cadangan terakhir, misalnya 4 minggu (keputusan
  pembuat). Kalau sudah lewat seminggu dan aplikasi tidak sempat dibuka, cadangan dibuat
  begitu aplikasi dibuka berikutnya.
- Tampilkan tanggal cadangan terakhir di layar cadangan.
- **Buat cadangan (manual):** semua data disimpan ke satu file yang bisa disimpan di HP atau dibagikan.
- **Pulihkan:** admin memilih file cadangan lewat pemilih file Android, termasuk cadangan
  otomatis di folder tadi. Ini wajib, karena di Android 11 ke atas aplikasi yang baru dipasang
  tidak bisa membaca file buatan aplikasi lama.
- **Bagikan cadangan:** file cadangan bisa dikirim ke WhatsApp atau Google Drive sendiri lewat
  menu Bagikan, supaya tetap aman kalau HP hilang. Aplikasi mengingatkan sebulan sekali.
- **Tiket WhatsApp** dibuka langsung di aplikasi WhatsApp, bukan lewat wa.me di browser,
  supaya tetap bisa disiapkan saat tidak ada sinyal.

### Uji terima di HP
Setelah APK jadi, uji dengan data palsu di HP admin: pesan, pindah, batalkan, buat cadangan,
hapus aplikasi, pasang ulang, lalu pulihkan. Semua data harus kembali utuh. Admin harus konfirmasi dulu karena data di HP
  akan diganti.

## Batasan
- Harus jalan penuh tanpa internet. Kecuali WhatsApp, tidak ada yang bergantung pada jaringan.
- Data tersimpan di penyimpanan aplikasi sendiri, bukan di penyimpanan browser yang bisa
  terhapus saat data Chrome dibersihkan. Data juga harus tetap ada setelah aplikasi diperbarui.
- APK dibuat lewat GitHub Actions di repo milik pemilik usaha. Pemilik memberi Claude akses
  ke repo itu dengan menghubungkan GitHub, lalu Claude yang mengunggah kode dan menyiapkan
  alur build.
- Setiap APK ditandatangani dengan keystore yang sama, supaya pembaruan bisa dipasang di atas
  versi lama tanpa kehilangan data. Keystore disimpan di GitHub Secrets, dan pemilik juga
  menyimpan salinannya di luar GitHub (keputusan pembuat).
- Versi coba sebelum APK bisa dibuka lewat tautan artifact Claude.
- Seluruh tampilan berbahasa Indonesia.

## Pilihan cara membuat
1. **Aplikasi web dibungkus jadi APK (dipilih).** Tampilan dibuat dengan teknologi web lalu
   dibungkus menjadi APK Android. Tampilannya bisa dicoba dulu lewat tautan sebelum APK jadi,
   dan perubahan cepat dikerjakan.
2. **Aplikasi Android asli (Kotlin).** Paling ringan, tapi perubahan lebih lambat dan tidak
   bisa dicoba sebelum APK jadi.
3. **Aplikasi web saja.** Paling cepat jadi, tapi data bisa hilang kalau data Chrome
   dihapus. Tidak dipilih.

Pemilik memilih cara 1 karena bisa mencoba dan mengoreksi tampilan lebih dulu, dan hasil
akhirnya tetap APK dengan data yang aman di HP.

## Diserahkan ke pembuat
- Kerangka web dan pembungkus APK (misalnya Capacitor), serta jenis penyimpanan data di dalam aplikasi.
- Format file cadangan.
- Detail tampilan, ikon, dan warna.
- Pengaturan tanda tangan APK dan alur GitHub Actions.
