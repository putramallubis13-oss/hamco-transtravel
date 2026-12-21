import { test, expect } from 'vitest';
import { emptyData } from '../src/legacy/calc.js';
import { backupFileName, isAutoBackupDue, isShareReminderDue, filesToPrune, shouldAutoBackup } from '../src/domain/backup.js';

const NOW = new Date('2026-12-21T06:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();

test('backupFileName', () => expect(backupFileName(NOW)).toBe('hamco-backup-2026-12-21.json'));
test('isAutoBackupDue', () => {
  expect(isAutoBackupDue({ lastAutoBackup: null }, NOW)).toBe(true);
  expect(isAutoBackupDue({ lastAutoBackup: daysAgo(6) }, NOW)).toBe(false);
  expect(isAutoBackupDue({ lastAutoBackup: daysAgo(7) }, NOW)).toBe(true);
});
test('isShareReminderDue', () => {
  expect(isShareReminderDue({ lastShareBackup: null }, NOW)).toBe(true);
  expect(isShareReminderDue({ lastShareBackup: daysAgo(29) }, NOW)).toBe(false);
  expect(isShareReminderDue({ lastShareBackup: daysAgo(30) }, NOW)).toBe(true);
});
test('filesToPrune keeps newest 4, ignores other files, includes suffixed names', () => {
  const names = ['notes.txt', 'hamco-backup-2026-11-01-93015.json', 'hamco-backup-2026-12-20.json', 'hamco-backup-2026-11-08.json',
    'hamco-backup-2026-12-13.json', 'hamco-backup-2026-11-29.json', 'hamco-backup-2026-12-06.json'];
  expect(filesToPrune(names).sort()).toEqual(['hamco-backup-2026-11-01-93015.json', 'hamco-backup-2026-11-08.json']);
});
test('shouldAutoBackup skips empty data (fresh install must not push out good backups)', () => {
  expect(shouldAutoBackup(emptyData(), NOW)).toBe(false);
  const d = { ...emptyData(), biaya: [{ id: 'BY-1', jumlah: 1 }] };
  expect(shouldAutoBackup(d, NOW)).toBe(true);
  expect(shouldAutoBackup({ ...d, meta: { lastAutoBackup: daysAgo(1) } }, NOW)).toBe(false);
});
