// Aturan file cadangan (nama file, jadwal cadangan, perapian). Isi cadangan: lihat src/legacy/calc.js.
const DAY = 86400000;
const FILE_RE = /^hamco-backup-\d{4}-\d{2}-\d{2}(-\d+)?\.json$/;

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
export function shouldAutoBackup(data, now = new Date()) {
  const hasData = ['pesanan', 'setoran', 'biaya', 'kasbon', 'gaji_rw'].some((k) => (data[k] || []).length > 0);
  return hasData && isAutoBackupDue(data.meta, now);
}
