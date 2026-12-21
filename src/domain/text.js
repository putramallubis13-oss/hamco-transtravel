import { CARS, DRIVERS, ROUTES, parseTripKey } from './fleet.js';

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

function tripLines(state, key) {
  const { date, routeId, time } = parseTripKey(key);
  const trip = state.trips[key];
  return {
    date: `Tanggal: ${formatDateId(date)}`,
    time: `Jam: ${time} WIB`,
    route: `Rute: ${ROUTES[routeId]}`,
    car: `Mobil: ${trip ? CARS[trip.carId].name : '-'}`,
    driver: `Supir: ${trip ? DRIVERS[trip.driverId] : '-'}`,
  };
}

export function ticketText(state, booking) {
  const l = tripLines(state, booking.tripKey);
  return ['*TIKET HAMCO TRANS*', `Nama: ${booking.name}`, l.date, l.time, l.route, `Kursi: ${booking.seat}`, l.car, l.driver, 'Terima kasih.'].join('\n');
}

export function manifestText(state, key) {
  const l = tripLines(state, key);
  const trip = state.trips[key];
  const seats = trip ? CARS[trip.carId].seats : 0;
  const list = state.bookings.filter((b) => b.tripKey === key).sort((a, b) => a.seat - b.seat);
  return [
    '*DAFTAR PENUMPANG HAMCO TRANS*', l.date, l.time, l.route, l.car, l.driver, '',
    ...list.map((b) => `${b.seat}. ${b.name} - ${b.phone}`),
    ...(list.length ? [''] : []),
    `Total: ${list.length}/${seats} kursi`,
  ].join('\n');
}
