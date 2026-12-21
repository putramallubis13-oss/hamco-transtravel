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
