import { test, expect } from 'vitest';
import { ticketText, manifestText } from '../src/legacy/texts.js';

const p = {
  id: 'HT-241226-001', tipe: 'travel', nama: 'Ani & Budi', hp: '081234567890', rute: 'Lubuk Sikaping - Padang',
  armada: 'hiace', driver: 'Rahmad', tgl: '2026-12-24', jadwal: '10.00 - Pagi', seats: [2, 3], pnp: 2, status: 'Menunggu',
};

test('ticketText: no price, all trip details', () => {
  expect(ticketText(p)).toBe([
    '*TIKET HAMCO TRANS*', 'Kode: HT-241226-001', 'Nama: Ani & Budi', 'Tanggal: Kamis, 24 Desember 2026',
    'Jam: 10.00 WIB', 'Rute: Lubuk Sikaping → Padang', 'Kursi: 2, 3', 'Mobil: Hiace', 'Supir: Rahmad', 'Terima kasih.',
  ].join('\n'));
  expect(ticketText(p)).not.toMatch(/Rp|harga/i);
});

test('manifestText: sorted by seat, totals against capacity', () => {
  const q = { ...p, id: 'HT-2', nama: 'Citra', hp: '', seats: [1], pnp: 1 };
  expect(manifestText([p, q])).toBe([
    '*DAFTAR PENUMPANG HAMCO TRANS*', 'Tanggal: Kamis, 24 Desember 2026', 'Jam: 10.00 WIB', 'Rute: Lubuk Sikaping → Padang',
    'Mobil: Hiace', 'Supir: Rahmad', '', '1. Citra - -', '2. Ani & Budi - 081234567890', '3. Ani & Budi - 081234567890', '',
    'Total: 3/9 kursi',
  ].join('\n'));
});
