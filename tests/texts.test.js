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

import { slipText } from '../src/legacy/texts.js';
test('slipText: summarised WhatsApp salary slip', () => {
  const g = { driver: 'Rahmad', periode: '2026-12', tgl: '2026-12-31', jumlah: 2525000, slip: {
    pokok: 3000000, feeTravel: 25000, pnp: 5, trips: 2, feeRental: 300000, hari: 3, rentals: 1, bpjs: 100000, angsuran: 200000,
    potongan: 0, kasbon: 500000, kasbonList: [{ tgl: '2026-12-08', ket: 'Sekolah', jumlah: 500000 }], pendapatan: 3325000, totalPotongan: 800000, bersih: 2525000 } };
  expect(slipText(g)).toBe([
    '*SLIP GAJI HAMCO TRANS*', 'Supir   : Rahmad', 'Periode : Desember 2026', 'Dibayar : 31/12/2026', '',
    '*PENDAPATAN*', 'Gaji pokok: Rp 3.000.000', 'Fee travel (5 pnp, 2 trip): Rp 25.000', 'Fee rental (3 hari, 1 rental): Rp 300.000', 'Total pendapatan: Rp 3.325.000', '',
    '*POTONGAN*', 'BPJS: Rp 100.000', 'Angsuran bank: Rp 200.000', 'Potongan lain: Rp 0', 'Kasbon: Rp 500.000', '  - 08/12 Sekolah: Rp 500.000', 'Total potongan: Rp 800.000', '',
    '*GAJI BERSIH DIBAYAR: Rp 2.525.000*', '', 'Terima kasih atas kerja kerasnya.', '— Admin Hamco Trans',
  ].join('\n'));
});

import { tripReportText } from '../src/legacy/texts.js';
test('tripReportText', () => {
  const rep = { trips: [
    { tgl: '2026-12-05', jadwal: '10.00 - Pagi', rute: 'Lubuk Sikaping - Padang', armada: 'hiace', pnp: 3, status: 'Selesai' },
    { tgl: '2026-12-06', jadwal: '17.00 - Sore', rute: 'Padang - Lubuk Sikaping', armada: 'hiace', pnp: 1, status: 'Menunggu' }],
    rentals: [{ mulai: '2026-12-10', selesai: '2026-12-13', hari: 3, tujuan: 'Bukittinggi', armada: 'hiace', status: 'Selesai' }],
    totalTrip: 2, totalPnp: 4, totalHari: 3, fee: 315000 };
  expect(tripReportText(rep, 'Rahmad', '2026-12')).toBe([
    '*LAPORAN TRIP SUPIR — HAMCO TRANS*', 'Supir   : Rahmad', 'Periode : Desember 2026', '',
    '*TRAVEL*', '05/12 10.00 LBS→PDG Hiace · 3 pnp ✓', '06/12 17.00 PDG→LBS Hiace · 1 pnp (belum selesai)', '',
    '*RENTAL*', '10/12–13/12 Bukittinggi · Hiace · 3 hari ✓', '',
    '*TOTAL*', 'Trip travel : 2 trip, 4 penumpang', 'Rental      : 3 hari', 'Fee (yang sudah selesai): Rp 315.000', '',
    'Mohon dicek. Kalau ada yang tidak sesuai, kabari admin.', '— Admin Hamco Trans',
  ].join('\n'));
});
