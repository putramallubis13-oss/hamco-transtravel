import { test, expect } from 'vitest';
import * as C from '../src/legacy/calc.js';

const NOW = new Date('2026-12-21T06:00:00Z');
const T = (o) => ({
  id: 'HT-1', tipe: 'travel', nama: 'Ani', hp: '081234567890', rute: 'Lubuk Sikaping - Padang', armada: 'hiace',
  driver: 'Rahmad', tgl: '2026-12-24', jadwal: '10.00 - Pagi', seats: [1], pnp: 1, catatan: '', status: 'Menunggu', histori: [], ...o,
});
const R = (o) => ({
  id: 'HT-R', tipe: 'rental', nama: 'Budi', hp: '', rute: 'Bukittinggi', armada: 'hyundai', driver: 'Saka',
  tgl: '2026-12-26', mulai: '2026-12-26', selesai: '2026-12-28', hari: 3, catatan: '', status: 'Menunggu', histori: [], ...o,
});
const D = (o = {}) => ({ ...C.emptyData(), ...o });

test('emptyData shape', () => {
  const d = C.emptyData();
  expect(d.version).toBe(2);
  expect(d.gaji_comp).toEqual({
    Rahmad: { pokok: 3000000, potongan: 0, bpjs: 0, angsuran: 0, dibayar: 0 },
    Saka: { pokok: 3000000, potongan: 0, bpjs: 0, angsuran: 0, dibayar: 0 },
  });
  expect(d.settings).toEqual({ pin: '1234', lockedMonths: [] });
  expect(C.validateData(d)).toBe(true);
});

test('constants', () => {
  expect(C.CARS.hiace).toMatchObject({ nama: 'Hiace', kursi: 9, rows: [[1], [2, 3], [4, 5, 6], [7, 8, 9]] });
  expect(C.CARS.hyundai).toMatchObject({ nama: 'Hyundai', kursi: 7, rows: [[1], [2, 3], [4, 5], [6, 7]] });
  expect(C.DRIVERS).toEqual(['Rahmad', 'Saka']);
  expect(C.FEE_TV).toBe(5000);
  expect(C.FEE_RT).toBe(100000);
});

test('backup round trip and rejection', () => {
  const d = D({ pesanan: [T()] });
  expect(C.parseBackup(C.serializeBackup(d, NOW))).toEqual({ ok: true, data: d });
  const bad = (x) => expect(C.parseBackup(x).ok).toBe(false);
  bad('nope');
  bad(JSON.stringify({ app: 'hamco-trans', version: 1, state: { trips: {}, bookings: [] } })); // v1 file
  bad(JSON.stringify({ app: 'other', version: 2, data: d }));
  bad(JSON.stringify({ app: 'hamco-trans', version: 2, data: { ...d, pesanan: 'x' } }));
  bad(JSON.stringify({ app: 'hamco-trans', version: 2, data: { ...d, pesanan: [T({ driver: 'Zakaria' })] } }));
  expect(C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 3, data: d })).error).toBe('BACKUP_NEWER');
});

test('validateData fills missing optional sections', () => {
  const d = C.emptyData();
  delete d.logs; delete d.meta;
  const r = C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, data: d }));
  expect(r.ok).toBe(true);
  expect(r.data.logs).toEqual([]);
  expect(r.data.meta).toEqual({ lastAutoBackup: null, lastShareBackup: null });
});

test('rentalDays like the owner file: end minus start, minimum 1', () => {
  expect(C.rentalDays('2026-12-26', '2026-12-28')).toBe(2);
  expect(C.rentalDays('2026-12-26', '2026-12-26')).toBe(1);
  expect(C.rentalDays('2026-12-28', '2026-12-26')).toBe(1);
  expect(C.rentalDays('2026-12-30', '2027-01-02')).toBe(3);
});

test('bookedSeats separates jam and ignores Batal', () => {
  const d = D({ pesanan: [T({ seats: [1, 2] }), T({ id: 'b', jadwal: '17.00 - Sore', seats: [3] }), T({ id: 'c', seats: [5], status: 'Batal' })] });
  const trip = { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' };
  expect(C.bookedSeats(d, trip).sort()).toEqual([1, 2]);
  expect(C.bookedSeats(d, trip, 'HT-1')).toEqual([]);
  expect(C.bookedSeats(d, { ...trip, jadwal: '17.00 - Sore' })).toEqual([3]);
});

test('tripDriver', () => {
  const d = D({ pesanan: [T()] });
  expect(C.tripDriver(d, { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' })).toBe('Rahmad');
  expect(C.tripDriver(d, { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '17.00 - Sore', armada: 'hiace' })).toBeNull();
});

test('travelConflict rules', () => {
  const d = D({ pesanan: [T(), R()] });
  const q = (o) => C.travelConflict(d, { tgl: '2026-12-24', rute: 'Padang - Lubuk Sikaping', jadwal: '10.00 - Pagi', armada: 'hyundai', driver: 'Saka', ...o });
  expect(q({})).toBeNull();
  expect(q({ armada: 'hiace' })).toBe('CAR_BUSY');
  expect(q({ driver: 'Rahmad' })).toBe('DRIVER_BUSY');
  expect(q({ jadwal: '17.00 - Sore', armada: 'hiace', driver: 'Rahmad' })).toBeNull();
  expect(q({ rute: 'Lubuk Sikaping - Padang', armada: 'hiace', driver: 'Saka' })).toBe('DRIVER_TRIP');
  expect(q({ rute: 'Lubuk Sikaping - Padang', armada: 'hyundai', driver: 'Rahmad' })).toBe('DRIVER_BUSY');
  expect(q({ tgl: '2026-12-27' })).toBe('RENTAL_ACTIVE');
  expect(q({ tgl: '2026-12-27', armada: 'hiace', driver: 'Rahmad' })).toBeNull();
  const done = D({ pesanan: [T({ status: 'Batal' })] });
  expect(C.travelConflict(done, { tgl: '2026-12-24', rute: 'Padang - Lubuk Sikaping', jadwal: '10.00 - Pagi', armada: 'hiace', driver: 'Rahmad' })).toBeNull();
});

test('rentalConflict', () => {
  const d = D({ pesanan: [T(), R()] });
  expect(C.rentalConflict(d, { armada: 'hiace', driver: 'Rahmad', mulai: '2026-12-23', selesai: '2026-12-25' })).toEqual(['HT-1']);
  expect(C.rentalConflict(d, { armada: 'hiace', driver: 'Rahmad', mulai: '2026-12-25', selesai: '2026-12-25' })).toEqual([]);
  expect(C.rentalConflict(d, { armada: 'hiace', driver: 'Saka', mulai: '2026-12-28', selesai: '2026-12-29' })).toEqual(['HT-R']);
  expect(C.rentalConflict(d, { armada: 'hyundai', driver: 'Rahmad', mulai: '2026-12-20', selesai: '2026-12-30' })).toEqual(['HT-1', 'HT-R']);
});

test('feeFor', () => {
  expect(C.feeFor(T({ pnp: 3, seats: [1, 2, 3] }))).toBe(15000);
  expect(C.feeFor(R())).toBe(300000); // uses the stored hari
  expect(C.feeFor(R({ hari: 2 }))).toBe(200000);
});

test('uncoveredOrders: only Selesai orders, excludes other drivers and already-covered orders', () => {
  const d = D({
    pesanan: [T({ status: 'Selesai' }), T({ id: 'b', seats: [2], status: 'Selesai' }), T({ id: 'c', status: 'Batal' }), T({ id: 'd', driver: 'Saka', armada: 'hyundai', status: 'Selesai' }), R({ status: 'Selesai' }), T({ id: 'e', seats: [4] })],
    setoran: [{ id: 'ST-001', driver: 'Rahmad', tgl: '2026-12-24', tipe_setoran: 'travel', pesanan_ids: ['b'] }],
  });
  expect(C.uncoveredOrders(d, 'Rahmad', '2026-12-24', 'travel').map((p) => p.id)).toEqual(['HT-1']);
  expect(C.uncoveredOrders(d, 'Saka', '2026-12-27', 'rental').map((p) => p.id)).toEqual(['HT-R']);
});

function payroll() {
  return D({
    fee_log: [
      { id: 'FE-1', driver: 'Rahmad', jumlah: 15000, paid: false },
      { id: 'FE-2', driver: 'Rahmad', jumlah: 5000, paid: true },
      { id: 'FE-3', driver: 'Saka', jumlah: 300000, paid: false },
    ],
    gaji_comp: {
      Rahmad: { pokok: 3000000, potongan: 50000, bpjs: 100000, angsuran: 200000, dibayar: 0 },
      Saka: { pokok: 2500000, potongan: 0, bpjs: 0, angsuran: 0, dibayar: 1000000 },
    },
    gaji_rw: [{ id: 'GJ-1', driver: 'Rahmad', jumlah: 1, tgl: '2026-12-01', created_at: '2026-12-01T10:00:00.000Z' }],
    kasbon: [
      { id: 'KB-1', driver: 'Rahmad', jumlah: 400000, tgl: '2026-11-30', created_at: '2026-11-30T10:00:00.000Z' },
      { id: 'KB-2', driver: 'Rahmad', jumlah: 300000, tgl: '2026-12-01', created_at: '2026-12-01T11:00:00.000Z' },
      { id: 'KB-3', driver: 'Saka', jumlah: 100000, tgl: '2026-12-10', created_at: '2026-12-10T08:00:00.000Z' },
    ],
  });
}

test('unpaidFee', () => {
  expect(C.unpaidFee(payroll(), 'Rahmad')).toBe(15000);
  expect(C.unpaidFee(payroll(), 'Saka')).toBe(300000);
});
test('kasbonSinceLastGaji uses timestamps', () => {
  expect(C.kasbonSinceLastGaji(payroll(), 'Rahmad')).toBe(300000);
  expect(C.kasbonSinceLastGaji(payroll(), 'Saka')).toBe(100000);
});
test('gajiNet and gajiSisa use one formula (kasbon included)', () => {
  // 3.000.000 + 15.000 − 50.000 − 100.000 − 200.000 − 300.000
  expect(C.gajiNet(payroll(), 'Rahmad')).toBe(2365000);
  expect(C.gajiSisa(payroll(), 'Rahmad')).toBe(2365000);
  // 2.500.000 + 300.000 − 100.000 = 2.700.000; dibayar 1.000.000
  expect(C.gajiNet(payroll(), 'Saka')).toBe(2700000);
  expect(C.gajiSisa(payroll(), 'Saka')).toBe(1700000);
  const over = payroll();
  over.gaji_comp.Saka.dibayar = 9000000;
  expect(C.gajiSisa(over, 'Saka')).toBe(0);
});

test('labaRugi from setoran and pengeluaran', () => {
  const d = D({
    setoran: [
      { id: 'ST-1', driver: 'Rahmad', tgl: '2026-12-05', tipe_setoran: 'travel', jumlah_kotor: 900000, total_biaya: 150000, biaya_detail: [{ nama: 'BBM', jumlah: 150000 }], jumlah: 750000 },
      { id: 'ST-2', driver: 'Saka', tgl: '2026-12-06', tipe_setoran: 'rental', jumlah_kotor: 1500000, total_biaya: 0, biaya_detail: [], jumlah: 1500000 },
      { id: 'ST-3', driver: 'Saka', tgl: '2026-11-30', tipe_setoran: 'travel', jumlah_kotor: 999999, total_biaya: 0, biaya_detail: [], jumlah: 999999 },
    ],
    biaya: [
      { id: 'BY-1', kategori: 'Gaji Driver', tgl: '2026-12-10', nama: 'Gaji Rahmad', jumlah: 2000000, driver: 'Rahmad' },
      { id: 'BY-2', kategori: 'Pajak Kendaraan', tgl: '2026-12-11', nama: 'Pajak', jumlah: 500000, driver: null },
    ],
  });
  const all = C.labaRugi(d, { dari: '2026-12-01', sampai: '2026-12-31', driver: 'all' });
  expect(all).toEqual({
    pendapatan: 2400000, travel: 900000, rental: 1500000, biayaPerjalanan: 150000,
    pengeluaranByKat: { 'Biaya Perjalanan': 150000, 'Gaji Driver': 2000000, 'Pajak Kendaraan': 500000 },
    totalPengeluaran: 2650000, laba: -250000,
  });
  const rh = C.labaRugi(d, { dari: '2026-12-01', sampai: '2026-12-31', driver: 'Rahmad' });
  expect(rh.pendapatan).toBe(900000);
  expect(rh.totalPengeluaran).toBe(2150000);
  expect(rh.laba).toBe(-1250000);
});

test('backup rejects two orders on the same seat of one trip', () => {
  const d = D({ pesanan: [T(), T({ id: 'x', seats: [1] })] });
  expect(C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, data: d })).ok).toBe(false);
});

test('gaji pokok is owed once per periode: paying for 2026-12 removes it from the 2026-12 total', () => {
  const d = payroll();
  d.gaji_rw = [{ id: 'GJ-9', driver: 'Saka', jumlah: 2700000, tgl: '2026-12-20', periode: '2026-12', created_at: '2026-12-20T10:00:00.000Z' }];
  d.gaji_comp.Saka.dibayar = 0;
  d.fee_log.forEach((f) => { if (f.driver === 'Saka') f.paid = true; });
  d.kasbon = d.kasbon.filter((k) => k.driver !== 'Saka');
  expect(C.gajiNet(d, 'Saka', '2026-12')).toBe(0);
  expect(C.gajiSisa(d, 'Saka', '2026-12')).toBe(0);
  expect(C.gajiNet(d, 'Saka', '2027-01')).toBe(2500000);
  // new fee after payment is still owed in the same periode
  d.fee_log.push({ id: 'FE-9', driver: 'Saka', jumlah: 5000, paid: false });
  expect(C.gajiSisa(d, 'Saka', '2026-12')).toBe(5000);
});

test('payGaji closes the periode even when sisa is 0 (kasbon = full saldo), so kasbon is not taken again next month', () => {
  const d = C.emptyData();
  d.kasbon.push({ id: 'KB-001', driver: 'Rahmad', jumlah: 3000000, tgl: '2026-12-10', created_at: '2026-12-10T08:00:00.000Z' });
  expect(C.gajiSisa(d, 'Rahmad', '2026-12')).toBe(0);
  expect(C.canBayarGaji(d, 'Rahmad', '2026-12')).toBe(true);
  const r = C.payGaji(d, 'Rahmad', { tgl: '2026-12-31', periode: '2026-12', ket: 'Gaji', now: '2026-12-31T10:00:00.000Z' });
  expect(r.jumlah).toBe(0);
  expect(C.pokokPaid(d, 'Rahmad', '2026-12')).toBe(true);
  expect(C.canBayarGaji(d, 'Rahmad', '2026-12')).toBe(false);
  expect(C.gajiSisa(d, 'Rahmad', '2027-01')).toBe(3000000);
});

test('payGaji books salary, BPJS and angsuran, marks fees paid, writes the periode report', () => {
  const d = C.emptyData();
  d.gaji_comp.Saka = { pokok: 2500000, potongan: 0, bpjs: 100000, angsuran: 200000, dibayar: 0 };
  d.fee_log.push({ id: 'FE-001', driver: 'Saka', jumlah: 15000, paid: false });
  const r = C.payGaji(d, 'Saka', { tgl: '2026-12-31', periode: '2026-12', ket: 'Gaji Des', now: '2026-12-31T10:00:00.000Z' });
  expect(r.jumlah).toBe(2215000);
  expect(d.gaji_rw[0]).toMatchObject({ driver: 'Saka', jumlah: 2215000, periode: '2026-12', tgl: '2026-12-31' });
  expect(d.biaya.map((b) => [b.kategori, b.jumlah]).sort()).toEqual([['Angsuran', 200000], ['BPJS', 100000], ['Gaji Driver', 2215000]]);
  expect(d.fee_log[0].paid).toBe(true);
  expect(d.laporan_periode).toHaveLength(1);
  // a later fee in the same periode: pay again, no second BPJS/angsuran
  d.fee_log.push({ id: 'FE-002', driver: 'Saka', jumlah: 5000, paid: false });
  expect(C.payGaji(d, 'Saka', { tgl: '2026-12-31', periode: '2026-12', ket: 'Fee', now: '2026-12-31T11:00:00.000Z' }).jumlah).toBe(5000);
  expect(d.biaya.filter((b) => b.kategori === 'BPJS')).toHaveLength(1);
});

test('findDuplicate: same name (any case/spaces) or same HP in the same trip', () => {
  const d = D({ pesanan: [T({ nama: 'Ani', hp: '081234567890', seats: [2] }), T({ id: 'x', nama: 'Budi', hp: '', status: 'Batal', seats: [3] })] });
  const trip = { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' };
  expect(C.findDuplicate(d, trip, '  ani ', '').id).toBe('HT-1');
  expect(C.findDuplicate(d, trip, 'Citra', '081234567890').id).toBe('HT-1');
  expect(C.findDuplicate(d, trip, 'Budi', '')).toBeNull(); // cancelled order ignored
  expect(C.findDuplicate(d, { ...trip, jadwal: '17.00 - Sore' }, 'Ani', '')).toBeNull();
  expect(C.findDuplicate(d, trip, 'Citra', '')).toBeNull(); // empty HP never matches
});

test('pendingOrders: not yet Selesai (Menunggu/Jalan) for that driver, date and type', () => {
  const d = D({ pesanan: [T({ status: 'Selesai' }), T({ id: 'b', seats: [2], status: 'Jalan' }), T({ id: 'c', seats: [3] }), T({ id: 'x', seats: [5], status: 'Batal' })] });
  expect(C.pendingOrders(d, 'Rahmad', '2026-12-24', 'travel').map((p) => p.id)).toEqual(['b', 'c']);
});

function monthData() {
  return D({
    pesanan: [
      T({ id: 'a', tgl: '2026-12-05', seats: [1, 2], pnp: 2, status: 'Selesai' }),
      T({ id: 'b', tgl: '2026-12-05', seats: [3], pnp: 1, status: 'Selesai' }), // same trip as a
      T({ id: 'c', tgl: '2026-12-06', jadwal: '17.00 - Sore', driver: 'Saka', armada: 'hyundai', seats: [1], pnp: 1, status: 'Selesai' }),
      T({ id: 'd', tgl: '2026-12-07', seats: [1], status: 'Batal' }),
      R({ id: 'r', tgl: '2026-12-10', mulai: '2026-12-10', selesai: '2026-12-12', hari: 2, status: 'Selesai' }),
      T({ id: 'n', tgl: '2026-11-30', seats: [1], status: 'Selesai' }),
    ],
    setoran: [
      { id: 'ST-001', driver: 'Rahmad', tgl: '2026-12-05', tipe_setoran: 'travel', pesanan_ids: ['a', 'b'], jumlah_kotor: 330000, total_biaya: 30000, biaya_detail: [{ nama: 'BBM', jumlah: 30000 }], jumlah: 300000 },
      { id: 'ST-002', driver: 'Saka', tgl: '2026-12-12', tipe_setoran: 'rental', pesanan_ids: ['r'], jumlah_kotor: 1000000, total_biaya: 0, biaya_detail: [], jumlah: 1000000 },
      { id: 'ST-000', driver: 'Saka', tgl: '2026-11-30', tipe_setoran: 'travel', pesanan_ids: ['n'], jumlah_kotor: 100000, total_biaya: 0, biaya_detail: [], jumlah: 100000 },
    ],
    biaya: [
      { id: 'BY-001', kategori: 'Gaji Driver', tgl: '2026-12-05', nama: 'Kasbon Rahmad', jumlah: 50000, driver: 'Rahmad', auto: true },
      { id: 'BY-002', kategori: 'Pajak Kendaraan', tgl: '2026-12-20', nama: 'Pajak', jumlah: 200000, driver: null },
    ],
    fee_log: [
      { id: 'FE-001', driver: 'Rahmad', tgl: '2026-12-05', jumlah: 15000, paid: false },
      { id: 'FE-002', driver: 'Saka', tgl: '2026-12-12', jumlah: 200000, paid: false },
    ],
    kasbon: [{ id: 'KB-001', driver: 'Rahmad', jumlah: 50000, tgl: '2026-12-05', created_at: '2026-12-05T09:00:00.000Z' }],
    gaji_rw: [{ id: 'GJ-001', driver: 'Saka', jumlah: 0, tgl: '2026-12-31', periode: '2026-12', created_at: '2026-12-31T09:00:00.000Z' }],
  });
}

test('monthReport totals, comparison with previous month, per driver, daily rows', () => {
  const r = C.monthReport(monthData(), '2026-12');
  expect(r.prevYm).toBe('2026-11');
  expect(r.lr).toMatchObject({ pendapatan: 1330000, totalPengeluaran: 280000, laba: 1050000 });
  expect(r.prevLr.pendapatan).toBe(100000);
  expect(r).toMatchObject({ trips: 2, pnp: 4, hariRental: 2, batal: 1 });
  expect(r.perDriver.Rahmad).toEqual({ setoran: 330000, bersih: 300000, pnp: 3, hari: 0, fee: 15000, kasbon: 50000, gaji: 0 });
  expect(r.perDriver.Saka).toEqual({ setoran: 1000000, bersih: 1000000, pnp: 1, hari: 2, fee: 200000, kasbon: 0, gaji: 0 });
  expect(r.daily).toEqual([
    { tgl: '2026-12-05', setoran: 330000, pengeluaran: 80000, saldo: 250000 },
    { tgl: '2026-12-12', setoran: 1000000, pengeluaran: 0, saldo: 1250000 },
    { tgl: '2026-12-20', setoran: 0, pengeluaran: 200000, saldo: 1050000 },
  ]);
});

test('prevMonth handles January', () => expect(C.prevMonth('2027-01')).toBe('2026-12'));

test('month locks', () => {
  const d = C.emptyData();
  expect(C.isMonthLocked(d, '2026-12-05')).toBe(false);
  d.settings.lockedMonths = ['2026-12'];
  expect(C.isMonthLocked(d, '2026-12-05')).toBe(true);
  expect(C.isMonthLocked(d, '2027-01-01')).toBe(false);
  // older data without lockedMonths still loads
  const old = { ...C.emptyData(), settings: { pin: '1234', lapLocked: true } };
  const r = C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, data: old }));
  expect(r.data.settings.lockedMonths).toEqual([]);
});

test('setTripStatus moves every live order of one trip at once, leaves Batal and other trips alone', () => {
  const d = D({ pesanan: [T({ id: 'a', seats: [1] }), T({ id: 'b', seats: [2], status: 'Jalan' }), T({ id: 'c', seats: [3], status: 'Batal' }), T({ id: 'o', jadwal: '17.00 - Sore', seats: [1] })] });
  const trip = { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' };
  expect(C.setTripStatus(d, trip, 'Jalan').sort()).toEqual(['a']); // only Menunggu → Jalan
  expect(C.setTripStatus(d, trip, 'Selesai').sort()).toEqual(['a', 'b']);
  expect(d.pesanan.map((p) => p.status)).toEqual(['Selesai', 'Selesai', 'Batal', 'Menunggu']);
  expect(C.tripStatus(d, trip)).toBe('Selesai');
  expect(C.tripStatus(d, { ...trip, jadwal: '17.00 - Sore' })).toBe('Menunggu');
});

test('payGaji stores a slip snapshot with summarised fees and kasbon', () => {
  const d = C.emptyData();
  d.gaji_comp.Rahmad = { pokok: 3000000, potongan: 0, bpjs: 100000, angsuran: 200000, dibayar: 0 };
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3], pnp: 3, status: 'Selesai' }), T({ id: 'b', seats: [4], pnp: 1, status: 'Selesai' }),
    T({ id: 'c', jadwal: '17.00 - Sore', seats: [1], pnp: 1, status: 'Selesai' }), R({ id: 'r', driver: 'Rahmad', armada: 'hiace', hari: 3, status: 'Selesai' }));
  d.fee_log.push({ id: 'FE-1', driver: 'Rahmad', pesanan_id: 'a', tipe: 'travel', jumlah: 15000, paid: false },
    { id: 'FE-2', driver: 'Rahmad', pesanan_id: 'b', tipe: 'travel', jumlah: 5000, paid: false },
    { id: 'FE-3', driver: 'Rahmad', pesanan_id: 'c', tipe: 'travel', jumlah: 5000, paid: false },
    { id: 'FE-4', driver: 'Rahmad', pesanan_id: 'r', tipe: 'rental', jumlah: 300000, paid: false });
  d.kasbon.push({ id: 'KB-1', driver: 'Rahmad', jumlah: 500000, tgl: '2026-12-08', keterangan: 'Sekolah', created_at: '2026-12-08T08:00:00.000Z' });
  const r = C.payGaji(d, 'Rahmad', { tgl: '2026-12-31', periode: '2026-12', ket: 'Gaji', now: '2026-12-31T10:00:00.000Z' });
  expect(r.jumlah).toBe(2525000);
  expect(d.gaji_rw[0].slip).toEqual({
    pokok: 3000000, feeTravel: 25000, pnp: 5, trips: 2, feeRental: 300000, hari: 3, rentals: 1,
    bpjs: 100000, angsuran: 200000, potongan: 0, kasbon: 500000, kasbonList: [{ tgl: '2026-12-08', ket: 'Sekolah', jumlah: 500000 }],
    pendapatan: 3325000, totalPotongan: 800000, bersih: 2525000,
  });
});

test('driverTrips: one line per trip for a driver and month, rentals, totals, fee for Selesai only', () => {
  const d = D({ pesanan: [
    T({ id: 'a', tgl: '2026-12-05', seats: [1, 2], pnp: 2, status: 'Selesai' }),
    T({ id: 'b', tgl: '2026-12-05', seats: [3], pnp: 1, status: 'Selesai' }),
    T({ id: 'c', tgl: '2026-12-06', rute: 'Padang - Lubuk Sikaping', jadwal: '17.00 - Sore', seats: [1], pnp: 1, status: 'Menunggu' }),
    T({ id: 'x', tgl: '2026-12-07', seats: [1], status: 'Batal' }),
    T({ id: 's', tgl: '2026-12-05', driver: 'Saka', armada: 'hyundai', seats: [1], pnp: 1, status: 'Selesai' }),
    T({ id: 'n', tgl: '2026-11-30', seats: [1], status: 'Selesai' }),
    R({ id: 'r', driver: 'Rahmad', armada: 'hiace', tgl: '2026-12-10', mulai: '2026-12-10', selesai: '2026-12-13', hari: 3, rute: 'Bukittinggi', status: 'Selesai' }),
  ] });
  expect(C.driverTrips(d, 'Rahmad', '2026-12')).toEqual({
    trips: [
      { tgl: '2026-12-05', jadwal: '10.00 - Pagi', rute: 'Lubuk Sikaping - Padang', armada: 'hiace', pnp: 3, status: 'Selesai' },
      { tgl: '2026-12-06', jadwal: '17.00 - Sore', rute: 'Padang - Lubuk Sikaping', armada: 'hiace', pnp: 1, status: 'Menunggu' },
    ],
    rentals: [{ mulai: '2026-12-10', selesai: '2026-12-13', hari: 3, tujuan: 'Bukittinggi', armada: 'hiace', status: 'Selesai' }],
    totalTrip: 2, totalPnp: 4, totalHari: 3, fee: 315000,
  });
});

test('changeTripDriver swaps the driver of every live order in one trip', () => {
  const d = D({ pesanan: [T({ id: 'a', seats: [1] }), T({ id: 'b', seats: [2], status: 'Jalan' }), T({ id: 'x', seats: [3], status: 'Batal' }),
    T({ id: 'o', jadwal: '17.00 - Sore', seats: [1] })] });
  const trip = { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' };
  expect(C.changeTripDriver(d, trip, 'Saka')).toEqual({ ok: true, ids: ['a', 'b'] });
  expect(d.pesanan.map((p) => p.driver)).toEqual(['Saka', 'Saka', 'Rahmad', 'Rahmad']);
  expect(C.tripDriver(d, trip)).toBe('Saka');
});

test('changeTripDriver refuses a busy driver, a finished trip, or an unknown driver', () => {
  const trip = { tgl: '2026-12-24', rute: 'Lubuk Sikaping - Padang', jadwal: '10.00 - Pagi', armada: 'hiace' };
  const busy = D({ pesanan: [T({ id: 'a' }), T({ id: 'k', rute: 'Padang - Lubuk Sikaping', armada: 'hyundai', driver: 'Saka' })] });
  expect(C.changeTripDriver(busy, trip, 'Saka').error).toBe('DRIVER_BUSY');
  const rent = D({ pesanan: [T({ id: 'a' }), R({ id: 'r', driver: 'Saka', mulai: '2026-12-23', selesai: '2026-12-25' })] });
  expect(C.changeTripDriver(rent, trip, 'Saka').error).toBe('RENTAL_ACTIVE');
  const done = D({ pesanan: [T({ id: 'a', status: 'Selesai' })] });
  expect(C.changeTripDriver(done, trip, 'Saka').error).toBe('TRIP_DONE');
  expect(C.changeTripDriver(D({ pesanan: [T({ id: 'a' })] }), trip, 'Budi').error).toBe('INVALID');
});

test('changeRentalDriver checks the new driver is free on those dates', () => {
  const d = D({ pesanan: [R({ id: 'r', driver: 'Saka' }), T({ id: 't', tgl: '2026-12-27' })] });
  expect(C.changeRentalDriver(d, 'r', 'Rahmad').error).toBe('DRIVER_BUSY');
  d.pesanan[1].tgl = '2026-12-30';
  expect(C.changeRentalDriver(d, 'r', 'Rahmad')).toEqual({ ok: true });
  expect(d.pesanan[0].driver).toBe('Rahmad');
  d.pesanan[0].status = 'Selesai';
  expect(C.changeRentalDriver(d, 'r', 'Saka').error).toBe('TRIP_DONE');
});
