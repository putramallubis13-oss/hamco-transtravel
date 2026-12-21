const MESSAGES = {
  CAR_BUSY: 'Mobil ini sudah dipakai di trip lain pada jam yang sama.',
  DRIVER_BUSY: 'Supir ini sudah bertugas di trip lain pada jam yang sama.',
  SEATS_OCCUPIED: 'Mobil ini kursinya lebih sedikit, dan ada penumpang di kursi yang tidak ada. Pindahkan atau batalkan dulu.',
  TRIP_UNASSIGNED: 'Pilih mobil dan supir untuk trip ini dulu.',
  SEAT_TAKEN: 'Kursi itu sudah terisi.',
  SEAT_INVALID: 'Nomor kursi tidak ada di mobil ini.',
  NAME_REQUIRED: 'Nama penumpang wajib diisi.',
  PHONE_INVALID: 'Nomor HP tidak valid. Contoh: 081234567890.',
  INVALID: 'Data tidak valid.',
  NOT_FOUND: 'Pesanan tidak ditemukan.',
  BACKUP_INVALID: 'File ini bukan cadangan Hamco Trans yang valid. Data tidak diubah.',
  BACKUP_NEWER: 'Cadangan ini dari versi aplikasi yang lebih baru. Perbarui aplikasi dulu.',
};

export function message(code) {
  return MESSAGES[code] || 'Terjadi kesalahan.';
}
