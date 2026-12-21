# Desain v2: Hamco Trans Utama, versi offline

Tanggal: 2026-12-21. Desain ini menggantikan desain aplikasi pemesanan kursi (v1) sebagai isi APK.

## Tujuan
Membuat ulang sistem di `hamco_trans_utama.html` milik pemilik supaya berjalan **sepenuhnya offline**
di satu HP admin. Supabase dan APK Driver tidak dipakai. Hasilnya tetap berupa APK.

Tampilan dan susunan tab mengikuti file pemilik, kecuali bagian yang diubah di bawah.

## Keputusan pemilik
- **Armada:** Hiace (9 kursi) dan Hyundai (7 kursi). **Supir:** Rahmad dan Saka. Plat nomor belum diketahui.
- **Denah kursi** (supir di kanan):
  - Hiace: `[1][2,3][4,5,6][7,8,9]`
  - Hyundai: `[1][2,3][4,5][6,7]`
- **Rute:** hanya Lubuk Sikaping ⇄ Padang, jam 10.00 dan 17.00.
- **Travel:** tidak ada harga, diskon mahasiswa, atau tambahan bandara.
- **Rental:** tetap ada, tapi tanpa uang saat dipesan (tanpa DP, minyak, atau luar Sumbar). Uangnya dihitung saat setoran.
- **Setoran:** diisi admin sendiri dan langsung dihitung (tanpa langkah Menunggu/Konfirmasi). Setoran memuat:
  - pesanan yang dicakup
  - jumlah kotor
  - potongan biaya perjalanan
  - jumlah bersih
- **Pendapatan = setoran.** Laba rugi = setoran − pengeluaran. Gaji dan kasbon tercatat sebagai pengeluaran.
- **Fee supir:** travel Rp 5.000 per penumpang; rental Rp 100.000 per hari (angka dari file pemilik).
- **Fitur dari file yang tetap ada:**
  - login PIN (awal 1234; PIN baru tetap tersimpan)
  - gaji pokok, BPJS, angsuran, potongan, dan kasbon
  - pengeluaran
  - kunci laporan
  - kas fisik
  - log aktivitas
  - riwayat
  - export Excel dan PDF
- **Fitur dari file yang dihapus:**
  - servis dan odometer
  - piutang (tidak ada uang di rental)
  - tab Armada
  - langkah konfirmasi setoran

## Keputusan pembuat (Claude)
- **Supir per trip:** admin memilih mobil, lalu supirnya. Usulan awal: Hiace→Rahmad, Hyundai→Saka. Kalau trip itu (tanggal + rute + jam + mobil) sudah punya penumpang, supirnya mengikuti supir trip itu.
- **Bentrok jadwal:** satu mobil atau satu supir tidak boleh ada di dua trip pada tanggal dan jam yang sama. Supir yang sedang rental aktif juga tidak bisa dapat travel pada tanggal itu. Kursi yang terisi dihitung per tanggal + rute + **jam** + mobil. File lama tidak membedakan jam, dan itu bug.
- **Gaji bersih** dihitung dengan satu rumus di semua layar: pokok + fee belum dibayar − potongan − BPJS − angsuran − kasbon sejak gaji terakhir. File lama memakai rumus yang berbeda di layar Bayar Gaji.
- **Fitur dari aplikasi v1 yang dipertahankan:**
  - kirim tiket WhatsApp tanpa harga
  - bagikan daftar penumpang per trip
  - cadangan mingguan otomatis, bagikan cadangan, dan pulihkan
  - penyimpanan aman
- **Export di HP:**
  - Excel: file `.xls` (format tabel HTML seperti di file) yang dibagikan lewat menu Bagikan.
  - PDF: dibuat offline dengan jsPDF lalu dibagikan.
  - Di browser keduanya diunduh.
- **Offline:** ikon Tabler dibundel ke dalam aplikasi. Supabase dan XLSX (tidak terpakai) dihapus.

## Bukan sasaran
Sinkron antar-HP, APK Driver, harga tiket, dan servis kendaraan.

## Tambahan: Membership (disetujui pemilik 21-12-2026)
- **Tab Member:**
  - Daftar member cukup dengan nama dan No. HP. Kode dibuat otomatis (HTM-001, …). Satu No. HP hanya untuk satu member.
  - Ada pencarian, kartu member yang bisa dibagikan lewat WA, dan tombol WA pengingat.
- **Cara hitung:**
  - Pesanan travel dikenali sebagai milik member otomatis dari No. HP.
  - Yang dihitung adalah kursi dari pesanan yang sudah Selesai. Kursi potongan tidak ikut dihitung.
  - Setiap 5 kursi, member mendapat 1 kursi seharga Rp 50.000. Hitungan berulang.
  - Kalau pesanan yang memakai potongan dibatalkan, jatah potongan kembali.
- **Saat input pesanan:** kalau member berhak potongan, admin ditanya "Pakai sekarang?". Kursi yang dipakai ditandai HARGA MEMBER Rp 50.000 di tiket WA, di daftar penumpang supir, dan di kartu pesanan.
- **Setelah "Selesai semua":** muncul daftar member di trip itu, masing-masing dengan tombol WA pengingat (progres x/5, atau "berhak potongan").
- **Fee supir** tidak berubah.

### Revisi pemilik (21-12-2026 17:22)
- **Otomatis:** potongan dipasang otomatis, tanpa pertanyaan "Pakai sekarang?", dan tidak bisa ditumpuk.
- **Kapan dihitung:** saat dipesan (pesanan yang tidak batal), bukan saat trip Selesai.
- **Urutan kursi:** kursi ke-6 jadi Rp 50.000, dan kursi ke-7 menjadi hitungan pertama putaran berikutnya. Contoh: sebelumnya 3 kursi, lalu pesan 4 kursi. Kursi ke-4 dan ke-5 bayar normal, kursi ke-6 Rp 50.000, kursi ke-7 dihitung 1/5.
- **Rumus:** kursi berikutnya Rp 50.000 bila kursi berbayar ≥ 5 × (jumlah potongan yang sudah diberikan + 1).
- **Pembatalan:** kalau pesanan yang berisi kursi potongan dibatalkan, jatahnya kembali ke pesanan berikutnya.

### Revisi pemilik (21-12-2026 17:25)
- **Kapan dihitung:** kursi tetap dihitung setelah trip Selesai, bukan saat dipesan.
- **Potongan:** tetap otomatis dan tidak bisa ditumpuk.
- **Kursi baru:** kursi dalam pesanan baru dihitung berurutan, dilanjutkan dari jumlah kursi yang sudah Selesai.
- **Pesanan yang belum selesai:** kursinya tidak ikut dihitung. Tapi kalau pesanan itu sudah memakai potongan, jatah itu tetap terpakai, jadi potongan tidak bisa dipakai dua kali.

### Keputusan pemilik (21-12-2026 17:45)
- **Kursi sebelum daftar:** kursi yang dinaiki sebelum mendaftar member tidak dihitung. Hitungan dimulai dari waktu daftar.
- **Edit dan hapus member:** sekarang tersedia. Kalau No. HP diganti, pesanan member itu ikut pindah ke nomor baru.
- **Konfirmasi:** buka kunci bulan perlu konfirmasi.
- **Tombol Kembali Android:** menutup jendela yang terbuka, lalu pindah ke Beranda, lalu bertanya sebelum keluar.
- **Tampilan aplikasi:** ikon dan layar pembuka memakai logo Hamco.
