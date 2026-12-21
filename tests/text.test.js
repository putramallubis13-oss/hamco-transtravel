import { test, expect } from 'vitest';
import { emptyState, tripKey } from '../src/domain/fleet.js';
import { normalizePhone, toWaNumber, formatDateId, ticketText, manifestText } from '../src/domain/text.js';

const K = tripKey('2026-12-24', 'LBS-PDG', '10:00');
const state = {
  ...emptyState(),
  trips: { [K]: { carId: 'hiace', driverId: 'rahmad' } },
  bookings: [
    { id: 'b2', tripKey: K, seat: 5, name: 'Budi', phone: '081300000002', createdAt: '' },
    { id: 'b1', tripKey: K, seat: 1, name: 'Ani', phone: '081234567890', createdAt: '' },
  ],
};

test('normalizePhone accepts common formats', () => {
  expect(normalizePhone('+62 812-3456-7890')).toBe('081234567890');
  expect(normalizePhone('0812 3456 7890')).toBe('081234567890');
  expect(normalizePhone('6281234567890')).toBe('081234567890');
});
test('normalizePhone rejects bad numbers', () => {
  expect(normalizePhone('812345678')).toBeNull();
  expect(normalizePhone('0812345')).toBeNull();
  expect(normalizePhone('081234567890123')).toBeNull(); // 15 digit
  expect(normalizePhone('')).toBeNull();
  expect(normalizePhone(undefined)).toBeNull();
});
test('toWaNumber', () => expect(toWaNumber('081234567890')).toBe('6281234567890'));
test('formatDateId', () => {
  expect(formatDateId('2026-12-24')).toBe('Kamis, 24 Desember 2026');
  expect(formatDateId('2027-01-03')).toBe('Minggu, 3 Januari 2027');
});

test('ticketText exact template, no price', () => {
  const t = ticketText(state, state.bookings[1]);
  expect(t).toBe(
    ['*TIKET HAMCO TRANS*', 'Nama: Ani', 'Tanggal: Kamis, 24 Desember 2026', 'Jam: 10:00 WIB',
      'Rute: Lubuk Sikaping → Padang', 'Kursi: 1', 'Mobil: Hiace', 'Supir: Rahmad', 'Terima kasih.'].join('\n'));
  expect(t).not.toMatch(/Rp|harga/i);
});
test('ticketText keeps special characters in names', () => {
  const b = { ...state.bookings[1], name: 'Ani & Budi #1 😀' };
  expect(ticketText(state, b)).toContain('Nama: Ani & Budi #1 😀');
});

test('manifestText lists seats in order', () => {
  expect(manifestText(state, K)).toBe(
    ['*DAFTAR PENUMPANG HAMCO TRANS*', 'Tanggal: Kamis, 24 Desember 2026', 'Jam: 10:00 WIB',
      'Rute: Lubuk Sikaping → Padang', 'Mobil: Hiace', 'Supir: Rahmad', '',
      '1. Ani - 081234567890', '5. Budi - 081300000002', '', 'Total: 2/9 kursi'].join('\n'));
});
test('manifestText empty trip', () => {
  const s = { ...state, bookings: [] };
  expect(manifestText(s, K)).toContain('Total: 0/9 kursi');
});
