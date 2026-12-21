// Perhitungan murni Hamco Trans (tanpa tampilan, tanpa penyimpanan). Semua uang dalam rupiah.
import { normalizePhone } from '../domain/text.js';

export const CARS = Object.freeze({
  hiace: { nama: 'Hiace', kursi: 9, rows: [[1], [2, 3], [4, 5, 6], [7, 8, 9]], supirAwal: 'Rahmad' },
  hyundai: { nama: 'Hyundai', kursi: 7, rows: [[1], [2, 3], [4, 5], [6, 7]], supirAwal: 'Saka' },
});
export const DRIVERS = Object.freeze(['Rahmad', 'Saka']);
export const RUTE = Object.freeze(['Lubuk Sikaping - Padang', 'Padang - Lubuk Sikaping']);
export const JADWAL = Object.freeze(['10.00 - Pagi', '17.00 - Sore']);
export const STATUS = Object.freeze(['Menunggu', 'Jalan', 'Selesai', 'Batal']);
export const FEE_TV = 5000;
export const FEE_RT = 100000;

const APP = 'hamco-trans';
const VERSION = 2;
const DAY = 86400000;

export function emptyData() {
  const comp = () => ({ pokok: 3000000, potongan: 0, bpjs: 0, angsuran: 0, dibayar: 0 });
  return {
    version: VERSION,
    pesanan: [], setoran: [], biaya: [], fee_log: [], gaji_rw: [], kasbon: [],
    gaji_comp: { Rahmad: comp(), Saka: comp() },
    logs: [], laporan_periode: [], locks: [], members: [],
    settings: { pin: '1234', lockedMonths: [] },
    meta: { lastAutoBackup: null, lastShareBackup: null },
  };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isStr = (x) => typeof x === 'string';
const isDate = (x) => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

function validOrder(p) {
  if (!isObj(p) || !isStr(p.id) || !isStr(p.nama) || !DRIVERS.includes(p.driver) || !(p.armada in CARS)) return false;
  if (!STATUS.includes(p.status)) return false;
  if (p.tipe === 'travel') {
    if (!isDate(p.tgl) || !RUTE.includes(p.rute) || !JADWAL.includes(p.jadwal) || !Array.isArray(p.seats)) return false;
    if (p.diskonSeats !== undefined && (!Array.isArray(p.diskonSeats) || !p.diskonSeats.every((s) => p.seats.includes(s)))) return false;
    return p.seats.every((s) => Number.isInteger(s) && s >= 1 && s <= CARS[p.armada].kursi);
  }
  if (p.tipe === 'rental') return isDate(p.mulai) && isDate(p.selesai);
  return false;
}

// Memeriksa bentuk data; mengembalikan true/false.
export function validateData(d) {
  if (!isObj(d)) return false;
  for (const k of ['pesanan', 'setoran', 'biaya', 'fee_log', 'gaji_rw', 'kasbon']) if (!Array.isArray(d[k])) return false;
  if (!isObj(d.gaji_comp) || !DRIVERS.every((n) => isObj(d.gaji_comp[n]))) return false;
  if (!isObj(d.settings) || !isStr(d.settings.pin)) return false;
  const ids = new Set();
  const seatKeys = new Set();
  for (const p of d.pesanan) {
    if (!validOrder(p) || ids.has(p.id)) return false;
    ids.add(p.id);
    if (p.tipe === 'travel' && p.status !== 'Batal') {
      for (const s of p.seats) {
        const k = `${p.tgl}|${p.rute}|${p.jadwal}|${p.armada}|${s}`;
        if (seatKeys.has(k)) return false; // kursi dobel
        seatKeys.add(k);
      }
    }
  }
  if (d.members !== undefined) {
    if (!Array.isArray(d.members)) return false;
    const mid = new Set(), mhp = new Set();
    for (const m of d.members) {
      if (!isObj(m) || !isStr(m.id) || !isStr(m.nama) || !isStr(m.hp) || mid.has(m.id) || mhp.has(m.hp)) return false;
      mid.add(m.id); mhp.add(m.hp);
    }
  }
  for (const s of d.setoran) if (!isObj(s) || !isStr(s.id) || !DRIVERS.includes(s.driver)) return false;
  for (const k of ['biaya', 'fee_log', 'gaji_rw', 'kasbon']) {
    for (const x of d[k]) if (!isObj(x) || !isStr(x.id) || typeof x.jumlah !== 'number') return false;
  }
  return true;
}

function withDefaults(d) {
  const e = emptyData();
  return {
    ...e, ...d,
    version: VERSION,
    logs: Array.isArray(d.logs) ? d.logs : [],
    laporan_periode: Array.isArray(d.laporan_periode) ? d.laporan_periode : [],
    locks: Array.isArray(d.locks) ? d.locks : [],
    members: Array.isArray(d.members) ? d.members : [],
    settings: { pin: d.settings.pin, lockedMonths: Array.isArray(d.settings.lockedMonths) ? d.settings.lockedMonths.filter((m) => /^\d{4}-\d{2}$/.test(m)) : [] },
    meta: { ...e.meta, ...(isObj(d.meta) ? d.meta : {}) },
  };
}

export function serializeBackup(data, now = new Date()) {
  return JSON.stringify({ app: APP, version: VERSION, createdAt: now.toISOString(), data });
}

export function parseBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'BACKUP_INVALID' }; }
  if (!isObj(j) || j.app !== APP || !Number.isInteger(j.version)) return { ok: false, error: 'BACKUP_INVALID' };
  if (j.version > VERSION) return { ok: false, error: 'BACKUP_NEWER' };
  if (j.version !== VERSION || !validateData(j.data)) return { ok: false, error: 'BACKUP_INVALID' };
  return { ok: true, data: withDefaults(j.data) };
}

// ── Tanggal ──
function toUTC(s) {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function dateStr(t) {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
// Sama seperti file pemilik: selisih hari selesai − mulai, minimal 1.
export function rentalDays(mulai, selesai) {
  return Math.max(1, Math.round((toUTC(selesai) - toUTC(mulai)) / DAY));
}
export function datesOf(p) {
  if (p.tipe !== 'rental') return p.tgl ? [p.tgl] : [];
  const out = [];
  for (let t = toUTC(p.mulai); t <= toUTC(p.selesai); t += DAY) out.push(dateStr(t));
  return out;
}
const aktif = (p) => p.status === 'Menunggu' || p.status === 'Jalan';

// ── Kursi & bentrok ──
const sameTrip = (p, t) => p.tipe === 'travel' && p.tgl === t.tgl && p.rute === t.rute && p.jadwal === t.jadwal && p.armada === t.armada;

export function bookedSeats(data, trip, skipId = null) {
  const out = [];
  for (const p of data.pesanan) if (p.id !== skipId && p.status !== 'Batal' && sameTrip(p, trip)) out.push(...p.seats);
  return out;
}

export function tripDriver(data, trip, skipId = null) {
  const p = data.pesanan.find((x) => x.id !== skipId && x.status !== 'Batal' && sameTrip(x, trip));
  return p ? p.driver : null;
}

// Mengembalikan null bila boleh, atau kode bentrok.
export function travelConflict(data, t, skipId = null) {
  for (const p of data.pesanan) {
    if (p.id === skipId || p.status === 'Batal' || p.tipe !== 'travel') continue;
    if (p.tgl !== t.tgl || p.jadwal !== t.jadwal) continue;
    if (sameTrip(p, t)) {
      if (p.driver !== t.driver) return 'DRIVER_TRIP';
      continue;
    }
    if (p.armada === t.armada) return 'CAR_BUSY';
    if (p.driver === t.driver) return 'DRIVER_BUSY';
  }
  const rentalBusy = data.pesanan.some((p) => p.id !== skipId && p.tipe === 'rental' && aktif(p) &&
    (p.armada === t.armada || p.driver === t.driver) && datesOf(p).includes(t.tgl));
  return rentalBusy ? 'RENTAL_ACTIVE' : null;
}

// Pesanan aktif yang bentrok dengan rental baru (mobil atau supir sama, tanggal bertumpuk).
export function rentalConflict(data, { armada, driver, mulai, selesai }, skipId = null) {
  const range = datesOf({ tipe: 'rental', mulai, selesai });
  return data.pesanan
    .filter((p) => p.id !== skipId && aktif(p) && (p.armada === armada || p.driver === driver) && datesOf(p).some((d) => range.includes(d)))
    .map((p) => p.id);
}

// ── Setoran & fee ──
// Pesanan yang bisa disetor: sudah Selesai, belum masuk setoran mana pun.
export function uncoveredOrders(data, driver, tgl, tipe) {
  const covered = new Set(data.setoran.flatMap((s) => s.pesanan_ids || []));
  return data.pesanan.filter((p) => p.status === 'Selesai' && p.driver === driver && p.tipe === tipe &&
    !covered.has(p.id) && datesOf(p).includes(tgl));
}

// Pesanan yang belum bisa disetor karena belum ditandai Selesai.
export function pendingOrders(data, driver, tgl, tipe) {
  return data.pesanan.filter((p) => aktif(p) && p.driver === driver && p.tipe === tipe && datesOf(p).includes(tgl));
}

export function feeFor(p) {
  if (p.tipe === 'travel') return FEE_TV * (p.pnp || (p.seats || []).length);
  if (p.tipe === 'rental') return FEE_RT * (p.hari || rentalDays(p.mulai, p.selesai));
  return 0;
}

export function unpaidFee(data, driver) {
  return data.fee_log.filter((f) => f.driver === driver && !f.paid).reduce((s, f) => s + num(f.jumlah), 0);
}

function lastGajiAt(data, driver) {
  const ts = data.gaji_rw.filter((g) => g.driver === driver).map((g) => g.created_at || g.tgl || '');
  return ts.length ? ts.sort().pop() : '';
}

function kasbonListSinceLastGaji(data, driver) {
  const last = lastGajiAt(data, driver);
  return data.kasbon.filter((k) => k.driver === driver && (!last || (k.created_at || k.tgl || '') > last));
}
export function kasbonSinceLastGaji(data, driver) {
  return kasbonListSinceLastGaji(data, driver).reduce((s, k) => s + num(k.jumlah), 0);
}

// Ringkasan isi slip gaji (dihitung sebelum pembayaran dicatat).
function buildSlip(data, driver, periode, jumlah) {
  const c = data.gaji_comp[driver] || {};
  const paid = pokokPaid(data, driver, periode);
  const fees = data.fee_log.filter((f) => f.driver === driver && !f.paid);
  const order = (id) => data.pesanan.find((p) => p.id === id);
  const tv = fees.filter((f) => f.tipe === 'travel'), rt = fees.filter((f) => f.tipe === 'rental');
  const tvOrders = tv.map((f) => order(f.pesanan_id)).filter(Boolean), rtOrders = rt.map((f) => order(f.pesanan_id)).filter(Boolean);
  const kb = kasbonListSinceLastGaji(data, driver);
  const slip = {
    pokok: paid ? 0 : num(c.pokok),
    feeTravel: tv.reduce((a, f) => a + num(f.jumlah), 0), pnp: tvOrders.reduce((a, p) => a + num(p.pnp), 0),
    trips: new Set(tvOrders.map((p) => `${p.tgl}|${p.rute}|${p.jadwal}|${p.armada}`)).size,
    feeRental: rt.reduce((a, f) => a + num(f.jumlah), 0), hari: rtOrders.reduce((a, p) => a + num(p.hari), 0), rentals: rtOrders.length,
    bpjs: paid ? 0 : num(c.bpjs), angsuran: paid ? 0 : num(c.angsuran), potongan: paid ? 0 : num(c.potongan),
    kasbon: kb.reduce((a, k) => a + num(k.jumlah), 0), kasbonList: kb.map((k) => ({ tgl: k.tgl, ket: k.keterangan || '', jumlah: num(k.jumlah) })),
  };
  slip.pendapatan = slip.pokok + slip.feeTravel + slip.feeRental;
  slip.totalPotongan = slip.bpjs + slip.angsuran + slip.potongan + slip.kasbon;
  slip.bersih = jumlah;
  return slip;
}

// Gaji pokok (dan potongan bulanannya) terutang sekali per periode (YYYY-MM).
export function pokokPaid(data, driver, periode) {
  return !!periode && data.gaji_rw.some((g) => g.driver === driver && g.periode === periode);
}

// Satu rumus gaji untuk semua layar.
export function gajiNet(data, driver, periode) {
  const c = data.gaji_comp[driver] || {};
  const base = pokokPaid(data, driver, periode) ? 0 : num(c.pokok) - num(c.potongan) - num(c.bpjs) - num(c.angsuran);
  return base + unpaidFee(data, driver) - kasbonSinceLastGaji(data, driver);
}

export function gajiSisa(data, driver, periode) {
  return Math.max(0, gajiNet(data, driver, periode) - num((data.gaji_comp[driver] || {}).dibayar));
}

// ── Laba rugi ──
export function labaRugi(data, { dari, sampai, driver = 'all' }) {
  const inRange = (t) => isStr(t) && t >= dari && t <= sampai;
  const stor = data.setoran.filter((s) => inRange(s.tgl) && (driver === 'all' || s.driver === driver));
  const travel = stor.filter((s) => (s.tipe_setoran || 'travel') === 'travel').reduce((a, s) => a + num(s.jumlah_kotor), 0);
  const rental = stor.filter((s) => s.tipe_setoran === 'rental').reduce((a, s) => a + num(s.jumlah_kotor), 0);
  const biayaPerjalanan = stor.reduce((a, s) => a + num(s.total_biaya), 0);
  const pengeluaranByKat = {};
  if (biayaPerjalanan > 0) pengeluaranByKat['Biaya Perjalanan'] = biayaPerjalanan;
  for (const b of data.biaya) {
    if (!inRange(b.tgl)) continue;
    if (driver !== 'all' && b.driver !== driver) continue;
    const k = b.kategori || 'Lain-lain';
    pengeluaranByKat[k] = (pengeluaranByKat[k] || 0) + num(b.jumlah);
  }
  const totalPengeluaran = Object.values(pengeluaranByKat).reduce((a, v) => a + v, 0);
  const pendapatan = travel + rental;
  return { pendapatan, travel, rental, biayaPerjalanan, pengeluaranByKat, totalPengeluaran, laba: pendapatan - totalPengeluaran };
}

// ── Pembayaran gaji ──
export function nextId(prefix, arr) {
  let n = 0;
  for (const x of arr) { const m = String(x.id || '').match(new RegExp(`^${prefix}-(\\d+)$`)); if (m) n = Math.max(n, +m[1]); }
  return `${prefix}-${String(n + 1).padStart(3, '0')}`;
}

// Bisa dibayar bila ada sisa, atau gaji pokok periode ini belum ditutup (walau sisa 0 karena kasbon).
export function canBayarGaji(data, driver, periode) {
  return gajiSisa(data, driver, periode) > 0 || !pokokPaid(data, driver, periode);
}

// Mencatat pembayaran gaji ke `data` (diubah langsung). Mengembalikan { jumlah }.
export function payGaji(data, driver, { tgl, periode, ket, now }) {
  const c = data.gaji_comp[driver];
  const paid = pokokPaid(data, driver, periode);
  const jumlah = gajiSisa(data, driver, periode);
  const prev = data.gaji_rw.filter((g) => g.driver === driver).sort((a, b) => ((b.created_at || '') > (a.created_at || '') ? 1 : -1))[0];
  const slip = buildSlip(data, driver, periode, jumlah);
  data.gaji_rw.unshift({ id: nextId('GJ', data.gaji_rw), driver, jumlah, tgl, periode, keterangan: ket + (paid ? ' (fee tambahan)' : ''), created_at: now, slip });
  if (jumlah > 0) data.biaya.unshift({ id: nextId('BY', data.biaya), kategori: 'Gaji Driver', tgl, nama: `Gaji ${driver}`, jumlah, driver, auto: true });
  if (!paid && num(c.bpjs) > 0) data.biaya.unshift({ id: nextId('BY', data.biaya), kategori: 'BPJS', tgl, nama: `BPJS ${driver}`, jumlah: num(c.bpjs), driver, auto: true });
  if (!paid && num(c.angsuran) > 0) data.biaya.unshift({ id: nextId('BY', data.biaya), kategori: 'Angsuran', tgl, nama: `Angsuran Bank ${driver}`, jumlah: num(c.angsuran), driver, auto: true });
  for (const f of data.fee_log) if (f.driver === driver && !f.paid) f.paid = true;
  c.dibayar = 0;
  data.laporan_periode.unshift({ id: `LP-${Date.parse(now) || Date.now()}-${driver}`, driver, dari: prev ? prev.tgl : `${tgl.slice(0, 7)}-01`, sampai: tgl, jumlah_gaji: jumlah, created_at: now });
  return { jumlah, id: data.gaji_rw[0].id };
}

// Pesanan lain di trip yang sama dengan nama atau HP sama (untuk peringatan dobel), atau null.
export function findDuplicate(data, trip, nama, hp) {
  const n = String(nama || '').trim().toLowerCase();
  return data.pesanan.find((p) => p.status !== 'Batal' && sameTrip(p, trip) &&
    ((n && p.nama.trim().toLowerCase() === n) || (hp && p.hp === hp))) || null;
}

// ── Laporan bulanan & kunci per bulan ──
export function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function isMonthLocked(data, tgl) {
  return !!tgl && (data.settings.lockedMonths || []).includes(String(tgl).slice(0, 7));
}

export function monthReport(data, ym) {
  const dari = `${ym}-01`, sampai = `${ym}-31`;
  const inM = (t) => isStr(t) && t.slice(0, 7) === ym;
  const lr = labaRugi(data, { dari, sampai, driver: 'all' });
  const pm = prevMonth(ym);
  const prevLr = labaRugi(data, { dari: `${pm}-01`, sampai: `${pm}-31`, driver: 'all' });
  const orderDate = (p) => (p.tipe === 'rental' ? p.mulai : p.tgl);
  const live = data.pesanan.filter((p) => p.status !== 'Batal' && inM(orderDate(p)));
  const travel = live.filter((p) => p.tipe === 'travel');
  const trips = new Set(travel.map((p) => `${p.tgl}|${p.rute}|${p.jadwal}|${p.armada}`)).size;
  const sum = (arr, f) => arr.reduce((a, x) => a + num(f(x)), 0);
  const stor = data.setoran.filter((s) => inM(s.tgl));
  const perDriver = {};
  for (const drv of DRIVERS) {
    const mine = live.filter((p) => p.driver === drv);
    const st = stor.filter((s) => s.driver === drv);
    perDriver[drv] = {
      setoran: sum(st, (s) => s.jumlah_kotor), bersih: sum(st, (s) => s.jumlah),
      pnp: sum(mine.filter((p) => p.tipe === 'travel'), (p) => p.pnp), hari: sum(mine.filter((p) => p.tipe === 'rental'), (p) => p.hari),
      fee: sum(data.fee_log.filter((f) => f.driver === drv && inM(f.tgl)), (f) => f.jumlah),
      kasbon: sum(data.kasbon.filter((k) => k.driver === drv && inM(k.tgl)), (k) => k.jumlah),
      gaji: sum(data.gaji_rw.filter((g) => g.driver === drv && inM(g.tgl)), (g) => g.jumlah),
    };
  }
  const days = {};
  const day = (t) => (days[t] = days[t] || { tgl: t, setoran: 0, pengeluaran: 0 });
  for (const s of stor) { day(s.tgl).setoran += num(s.jumlah_kotor); day(s.tgl).pengeluaran += num(s.total_biaya); }
  for (const b of data.biaya) if (inM(b.tgl)) day(b.tgl).pengeluaran += num(b.jumlah);
  let saldo = 0;
  const daily = Object.values(days).sort((a, b) => (a.tgl > b.tgl ? 1 : -1)).map((d) => ({ ...d, saldo: (saldo += d.setoran - d.pengeluaran) }));
  const batal = data.pesanan.filter((p) => p.status === 'Batal' && inM(orderDate(p))).length;
  return { ym, prevYm: pm, lr, prevLr, trips, pnp: sum(travel, (p) => p.pnp), hariRental: sum(live.filter((p) => p.tipe === 'rental'), (p) => p.hari), batal, perDriver, daily };
}

// ── Status per trip ──
const NEXT = { Jalan: ['Menunggu'], Selesai: ['Menunggu', 'Jalan'] };
// Mengubah status semua pesanan hidup di satu trip. Mengembalikan id yang berubah.
export function setTripStatus(data, trip, status, waktu = '') {
  const changed = [];
  for (const p of data.pesanan) {
    if (!sameTrip(p, trip) || !(NEXT[status] || []).includes(p.status)) continue;
    p.status = status;
    (p.histori = p.histori || []).push({ waktu, aksi: `Status ${status} (trip)` });
    changed.push(p.id);
  }
  return changed;
}
export function tripStatus(data, trip) {
  const st = data.pesanan.filter((p) => sameTrip(p, trip) && p.status !== 'Batal').map((p) => p.status);
  if (!st.length) return 'Batal';
  if (st.includes('Jalan')) return 'Jalan';
  if (st.includes('Menunggu')) return 'Menunggu';
  return 'Selesai';
}

// Laporan trip untuk supir: satu baris per trip dalam satu bulan.
export function driverTrips(data, driver, ym) {
  const inM = (t) => isStr(t) && t.slice(0, 7) === ym;
  const mine = data.pesanan.filter((p) => p.driver === driver && p.status !== 'Batal');
  const groups = new Map();
  for (const p of mine.filter((x) => x.tipe === 'travel' && inM(x.tgl))) {
    const k = `${p.tgl}|${p.jadwal}|${p.rute}|${p.armada}`;
    if (!groups.has(k)) groups.set(k, { tgl: p.tgl, jadwal: p.jadwal, rute: p.rute, armada: p.armada, pnp: 0, st: [] });
    const g = groups.get(k); g.pnp += num(p.pnp); g.st.push(p.status);
  }
  const trips = [...groups.values()].sort((a, b) => (a.tgl + a.jadwal > b.tgl + b.jadwal ? 1 : -1)).map(({ st, ...g }) => ({
    ...g, status: st.includes('Jalan') ? 'Jalan' : st.includes('Menunggu') ? 'Menunggu' : 'Selesai',
  }));
  const rentals = mine.filter((p) => p.tipe === 'rental' && inM(p.mulai)).sort((a, b) => (a.mulai > b.mulai ? 1 : -1))
    .map((p) => ({ mulai: p.mulai, selesai: p.selesai, hari: num(p.hari), tujuan: p.rute, armada: p.armada, status: p.status }));
  const done = mine.filter((p) => p.status === 'Selesai' && inM(p.tipe === 'rental' ? p.mulai : p.tgl));
  return {
    trips, rentals, totalTrip: trips.length, totalPnp: trips.reduce((a, t) => a + t.pnp, 0), totalHari: rentals.reduce((a, r) => a + r.hari, 0),
    fee: done.reduce((a, p) => a + feeFor(p), 0),
  };
}

// ── Membership ──
export const MEMBER_TARGET = 5;
export const MEMBER_HARGA = 50000;

export function memberByHp(data, hp) {
  const n = normalizePhone(hp);
  return (n && (data.members || []).find((m) => m.hp === n)) || null;
}

export function registerMember(data, { nama, hp, now = new Date().toISOString() }) {
  const n = String(nama || '').trim();
  if (!n) return { ok: false, error: 'NAME_REQUIRED' };
  const h = normalizePhone(hp);
  if (!h) return { ok: false, error: 'PHONE_INVALID' };
  if (memberByHp(data, h)) return { ok: false, error: 'HP_TAKEN' };
  const member = { id: nextId('HTM', data.members), nama: n, hp: h, created_at: now };
  data.members.push(member);
  return { ok: true, member };
}

// Hitungan member berurutan menurut urutan pesanan dibuat. Setelah kursi Rp 50.000 terakhir,
// hitungan mulai lagi hanya dari kursi sesudahnya (sisa lama hangus) — jadi tidak bisa ditumpuk.
// Kursi dihitung bila tripnya Selesai.
function memberLedger(data, m) {
  const key = (p) => p.created_at || `${p.tgl} ${p.jadwal}`; // urutan dibuat; data lama: tanggal trip
  const since = m.created_at || '';
  const afterJoin = (p) => (p.created_at ? p.created_at >= since : p.tgl >= since.slice(0, 10)); // sebelum daftar tidak dihitung
  const mine = data.pesanan.filter((p) => p.tipe === 'travel' && p.hp === m.hp && p.status !== 'Batal' && afterJoin(p))
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)); // lama → baru
  const used = mine.reduce((a, p) => a + (p.diskonSeats || []).length, 0);
  const paid = mine.filter((p) => p.status === 'Selesai').reduce((a, p) => a + p.seats.filter((x) => !(p.diskonSeats || []).includes(x)).length, 0);
  let last = -1;
  mine.forEach((p, i) => { if ((p.diskonSeats || []).length) last = i; });
  let progress = 0;
  mine.forEach((p, i) => {
    if (i < last || p.status !== 'Selesai') return;
    const cut = i === last ? Math.max(...p.diskonSeats) : 0;
    progress += p.seats.filter((x) => x > cut && !(p.diskonSeats || []).includes(x)).length;
  });
  return { paid, used, progress };
}

export function memberStats(data, memberId) {
  const m = (data.members || []).find((x) => x.id === memberId);
  if (!m) return { paid: 0, used: 0, progress: 0, available: 0 };
  const { paid, used, progress } = memberLedger(data, m);
  return { paid, used, progress: Math.min(MEMBER_TARGET, progress), available: progress >= MEMBER_TARGET ? 1 : 0 };
}

// Kursi mana dari pesanan baru yang otomatis Rp 50.000 (urut nomor kursi). Paling banyak 1 per putaran.
export function memberDiscountSeats(data, hp, seats) {
  const m = memberByHp(data, hp);
  if (!m) return [];
  let c = Math.min(MEMBER_TARGET, memberLedger(data, m).progress);
  const out = [];
  for (const x of [...seats].sort((a, b) => a - b)) {
    if (c >= MEMBER_TARGET) { out.push(x); c = 0; } else c++;
  }
  return out;
}

export function updateMember(data, id, { nama, hp }) {
  const m = (data.members || []).find((x) => x.id === id);
  if (!m) return { ok: false, error: 'NOT_FOUND' };
  const n = String(nama || '').trim();
  if (!n) return { ok: false, error: 'NAME_REQUIRED' };
  const h = normalizePhone(hp);
  if (!h) return { ok: false, error: 'PHONE_INVALID' };
  const other = memberByHp(data, h);
  if (other && other.id !== id) return { ok: false, error: 'HP_TAKEN' };
  if (h !== m.hp) for (const p of data.pesanan) if (p.hp === m.hp) p.hp = h; // pesanan member ikut pindah nomor
  m.nama = n; m.hp = h;
  return { ok: true, member: m };
}

export function deleteMember(data, id) {
  const before = (data.members || []).length;
  data.members = (data.members || []).filter((m) => m.id !== id);
  return data.members.length < before;
}

// ── Ganti supir ──
// Mengganti supir satu trip travel (semua pesanan yang belum batal). Trip yang sudah ada pesanan Selesai tidak bisa.
export function changeTripDriver(data, trip, driver) {
  if (!DRIVERS.includes(driver)) return { ok: false, error: 'INVALID' };
  const mine = data.pesanan.filter((p) => p.status !== 'Batal' && sameTrip(p, trip));
  if (!mine.length) return { ok: false, error: 'NOT_FOUND' };
  if (mine.some((p) => p.status === 'Selesai')) return { ok: false, error: 'TRIP_DONE' };
  const ids = new Set(mine.map((p) => p.id));
  for (const p of data.pesanan) {
    if (ids.has(p.id) || p.status === 'Batal' || p.driver !== driver) continue;
    if (p.tipe === 'travel' && p.tgl === trip.tgl && p.jadwal === trip.jadwal) return { ok: false, error: 'DRIVER_BUSY' };
    if (p.tipe === 'rental' && aktif(p) && datesOf(p).includes(trip.tgl)) return { ok: false, error: 'RENTAL_ACTIVE' };
  }
  for (const p of mine) p.driver = driver;
  return { ok: true, ids: mine.map((p) => p.id) };
}

export function changeRentalDriver(data, id, driver) {
  const r = data.pesanan.find((p) => p.id === id && p.tipe === 'rental');
  if (!r || !DRIVERS.includes(driver)) return { ok: false, error: 'INVALID' };
  if (r.status === 'Selesai' || r.status === 'Batal') return { ok: false, error: 'TRIP_DONE' };
  const range = datesOf(r);
  const busy = data.pesanan.some((p) => p.id !== id && p.driver === driver && (p.tipe === 'rental' ? aktif(p) : p.status !== 'Batal') &&
    datesOf(p).some((x) => range.includes(x)));
  if (busy) return { ok: false, error: 'DRIVER_BUSY' };
  r.driver = driver;
  return { ok: true };
}
