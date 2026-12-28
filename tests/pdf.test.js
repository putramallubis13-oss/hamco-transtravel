import { test, expect } from 'vitest';
import { buildLrPdf } from '../src/legacy/pdf.js';

test('buildLrPdf returns a real PDF as base64', () => {
  const lr = { pendapatan: 2400000, travel: 900000, rental: 1500000, biayaPerjalanan: 150000,
    pengeluaranByKat: { 'Biaya Perjalanan': 150000, 'Gaji Driver': 2000000 }, totalPengeluaran: 2150000, laba: 250000 };
  const b64 = buildLrPdf(lr, { judul: 'Keseluruhan', dari: '2026-12-01', sampai: '2026-12-31', dicetak: '21 Desember 2026' });
  expect(b64.startsWith('JVBER')).toBe(true); // "%PDF"
  expect(b64.length).toBeGreaterThan(1000);
});

import { buildMonthPdf } from '../src/legacy/pdf.js';
import * as C from '../src/legacy/calc.js';
test('buildMonthPdf returns a real PDF', () => {
  const rep = C.monthReport(C.emptyData(), '2026-12');
  const b64 = buildMonthPdf(rep, { namaBulan: 'Desember 2026', dicetak: '21 Desember 2026' });
  expect(b64.startsWith('JVBER')).toBe(true);
});

import { buildTripPdf, buildSlipPdf } from '../src/legacy/pdf.js';
const pdfText = (b64) => Buffer.from(b64, 'base64').toString('latin1');

test('buildTripPdf lists the driver trips and totals', () => {
  const rep = {
    trips: [{ tgl: '2026-12-03', jadwal: '10.00 WIB', rute: 'Lubuk Sikaping - Padang', armada: 'hiace', pnp: 7, status: 'Selesai' }],
    rentals: [{ mulai: '2026-12-10', selesai: '2026-12-12', hari: 2, tujuan: 'Bukittinggi', armada: 'hyundai', status: 'Jalan' }],
    totalTrip: 1, totalPnp: 7, totalHari: 2, fee: 35000,
  };
  const b64 = buildTripPdf(rep, { driver: 'Rahmad', namaBulan: 'Desember 2026', dicetak: '28 Desember 2026' });
  expect(b64.startsWith('JVBER')).toBe(true);
  const s = pdfText(b64);
  expect(s).toContain('Rahmad');
  expect(s).toContain('Bukittinggi');
  expect(s).toContain('Rp 35.000');
  expect(s).toContain('Belum selesai');
});

test('buildTripPdf handles a month with no trips', () => {
  const rep = { trips: [], rentals: [], totalTrip: 0, totalPnp: 0, totalHari: 0, fee: 0 };
  const s = pdfText(buildTripPdf(rep, { driver: 'Saka', namaBulan: 'Desember 2026', dicetak: '28 Desember 2026' }));
  expect(s).toContain('Tidak ada trip');
  expect(s).toContain('Tidak ada rental');
});

test('buildSlipPdf shows pay, deductions and net pay', () => {
  const g = { driver: 'Saka', periode: '2026-12', tgl: '2026-12-28', slip: {
    pokok: 1500000, pnp: 40, trips: 8, feeTravel: 200000, hari: 3, rentals: 1, feeRental: 300000, pendapatan: 2000000,
    bpjs: 50000, angsuran: 0, potongan: 0, kasbon: 100000, kasbonList: [{ tgl: '2026-12-15', ket: 'Bensin pribadi', jumlah: 100000 }],
    totalPotongan: 150000, bersih: 1850000 } };
  const s = pdfText(buildSlipPdf(g, { dicetak: '28 Desember 2026' }));
  expect(s).toContain('SLIP GAJI');
  expect(s).toContain('Saka');
  expect(s).toContain('Bensin pribadi');
  expect(s).toContain('Rp 1.850.000');
});

test('every report PDF carries the Hamco logo and page numbers', () => {
  const lr = { pendapatan: 1, travel: 1, rental: 0, pengeluaranByKat: {}, totalPengeluaran: 0, laba: 1 };
  const all = [
    buildLrPdf(lr, { judul: 'Keseluruhan', dari: '2026-12-01', sampai: '2026-12-31', dicetak: '28 Desember 2026' }),
    buildMonthPdf(C.monthReport(C.emptyData(), '2026-12'), { namaBulan: 'Desember 2026', dicetak: '28 Desember 2026' }),
    buildTripPdf({ trips: [], rentals: [], totalTrip: 0, totalPnp: 0, totalHari: 0, fee: 0 }, { driver: 'Saka', namaBulan: 'Desember 2026', dicetak: '28 Desember 2026' }),
  ];
  for (const b64 of all) {
    const s = pdfText(b64);
    expect(s).toContain('/Subtype /Image');
    expect(s).toMatch(/Halaman 1 dari \d/);
  }
});

test('slip PDF has signature spaces for driver and admin', () => {
  const g = { driver: 'Saka', periode: '2026-12', tgl: '2026-12-28', slip: { pokok: 0, pnp: 0, trips: 0, feeTravel: 0, hari: 0, rentals: 0, feeRental: 0,
    pendapatan: 0, bpjs: 0, angsuran: 0, potongan: 0, kasbon: 0, kasbonList: [], totalPotongan: 0, bersih: 0 } };
  const s = pdfText(buildSlipPdf(g, { dicetak: '28 Desember 2026' }));
  expect(s).toContain('Diterima oleh');
  expect(s).toContain('Dibayar oleh');
});
