import { CARS, DRIVERS, isValidTripKey } from './fleet.js';

const APP = 'hamco-trans';
const VERSION = 1;
const DAY = 86400000;
const FILE_RE = /^hamco-backup-\d{4}-\d{2}-\d{2}(-\d+)?\.json$/;

export function serializeBackup(state, now = new Date()) {
  return JSON.stringify({ app: APP, version: VERSION, createdAt: now.toISOString(), state });
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isStr = (x) => typeof x === 'string';

function validState(s) {
  if (!isObj(s) || !isObj(s.trips) || !Array.isArray(s.bookings)) return false;
  for (const [key, t] of Object.entries(s.trips)) {
    if (!isValidTripKey(key) || !isObj(t) || !(t.carId in CARS) || !(t.driverId in DRIVERS)) return false;
  }
  const ids = new Set();
  for (const b of s.bookings) {
    if (!isObj(b) || !isStr(b.id) || !isStr(b.name) || !isStr(b.phone) || !isValidTripKey(b.tripKey)) return false;
    if (!Number.isInteger(b.seat) || b.seat < 1 || b.seat > 9 || ids.has(b.id)) return false;
    ids.add(b.id);
  }
  return true;
}

export function parseBackup(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return { ok: false, error: 'BACKUP_INVALID' };
  }
  if (!isObj(j) || j.app !== APP || !Number.isInteger(j.version)) return { ok: false, error: 'BACKUP_INVALID' };
  if (j.version > VERSION) return { ok: false, error: 'BACKUP_NEWER' };
  if (!validState(j.state)) return { ok: false, error: 'BACKUP_INVALID' };
  const m = isObj(j.state.meta) ? j.state.meta : {};
  const state = {
    version: VERSION,
    trips: j.state.trips,
    bookings: j.state.bookings,
    meta: { lastAutoBackup: m.lastAutoBackup ?? null, lastShareBackup: m.lastShareBackup ?? null },
  };
  return { ok: true, state };
}

export function backupFileName(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `hamco-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

function olderThan(iso, days, now) {
  if (!iso) return true;
  const t = Date.parse(iso);
  return Number.isNaN(t) || now.getTime() - t >= days * DAY;
}

export function isAutoBackupDue(meta, now = new Date()) {
  return olderThan(meta?.lastAutoBackup, 7, now);
}

export function isShareReminderDue(meta, now = new Date()) {
  return olderThan(meta?.lastShareBackup, 30, now);
}

export function filesToPrune(names, keep = 4) {
  return names.filter((n) => FILE_RE.test(n)).sort().reverse().slice(keep);
}

// Cadangan otomatis hanya bila sudah waktunya dan ada data. HP yang baru dipasang ulang
// (data kosong) tidak boleh menimpa atau menggeser cadangan lama yang masih bagus.
export function shouldAutoBackup(state, now = new Date()) {
  const hasData = state.bookings.length > 0 || Object.keys(state.trips).length > 0;
  return hasData && isAutoBackupDue(state.meta, now);
}
