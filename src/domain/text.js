// Nomor HP dan tanggal berbahasa Indonesia.
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Mengembalikan nomor format 08… (10–14 digit), atau null bila tidak valid.
export function normalizePhone(input) {
  let d = String(input ?? '').replace(/\D/g, '');
  if (d.startsWith('62')) d = '0' + d.slice(2);
  if (!d.startsWith('08')) return null;
  if (d.length < 10 || d.length > 14) return null;
  return d;
}

export function toWaNumber(phone08) {
  return '62' + String(phone08).slice(1);
}

export function formatDateId(date) {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[dow]}, ${d} ${MONTHS[m - 1]} ${y}`;
}
