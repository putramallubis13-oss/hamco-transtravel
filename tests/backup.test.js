import { test, expect } from 'vitest';
import { emptyState, tripKey } from '../src/domain/fleet.js';
import { serializeBackup, parseBackup, backupFileName, isAutoBackupDue, isShareReminderDue, filesToPrune } from '../src/domain/backup.js';

const K = tripKey('2026-12-24', 'LBS-PDG', '10:00');
const S = {
  ...emptyState(),
  trips: { [K]: { carId: 'hiace', driverId: 'rahmad' } },
  bookings: [{ id: 'b1', tripKey: K, seat: 1, name: 'Ani', phone: '081234567890', createdAt: '2026-12-21T00:00:00.000Z' }],
  meta: { lastAutoBackup: '2026-12-20T00:00:00.000Z', lastShareBackup: null },
};
const NOW = new Date('2026-12-21T06:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();

test('round trip', () => expect(parseBackup(serializeBackup(S, NOW))).toEqual({ ok: true, state: S }));
test('serialized header', () => {
  const j = JSON.parse(serializeBackup(S, NOW));
  expect(j).toMatchObject({ app: 'hamco-trans', version: 1, createdAt: NOW.toISOString() });
});
test('BACKUP_INVALID cases', () => {
  const bad = (x) => expect(parseBackup(x)).toEqual({ ok: false, error: 'BACKUP_INVALID' });
  bad('not json');
  bad('{}');
  bad('null');
  bad(JSON.stringify({ app: 'other', version: 1, state: S }));
  bad(JSON.stringify({ app: 'hamco-trans', version: 1, state: { ...S, bookings: undefined } }));
  bad(JSON.stringify({ app: 'hamco-trans', version: 1, state: { ...S, bookings: [{ ...S.bookings[0], seat: '1' }] } }));
  bad(JSON.stringify({ app: 'hamco-trans', version: 1, state: { ...S, trips: { [K]: { carId: 'bus', driverId: 'rahmad' } } } }));
});
test('BACKUP_NEWER for version 2', () =>
  expect(parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, state: S }))).toEqual({ ok: false, error: 'BACKUP_NEWER' }));
test('missing meta is filled in', () => {
  const r = parseBackup(JSON.stringify({ app: 'hamco-trans', version: 1, state: { ...S, meta: undefined } }));
  expect(r.ok).toBe(true);
  expect(r.state.meta).toEqual({ lastAutoBackup: null, lastShareBackup: null });
});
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
test('filesToPrune keeps newest 4', () => {
  const names = ['notes.txt', 'hamco-backup-2026-11-01.json', 'hamco-backup-2026-12-20.json', 'hamco-backup-2026-11-08.json',
    'hamco-backup-2026-12-13.json', 'hamco-backup-2026-11-29.json', 'hamco-backup-2026-12-06.json'];
  expect(filesToPrune(names).sort()).toEqual(['hamco-backup-2026-11-01.json', 'hamco-backup-2026-11-08.json']);
  expect(filesToPrune(['hamco-backup-2026-12-20.json'])).toEqual([]);
});

import { shouldAutoBackup } from '../src/domain/backup.js';
test('shouldAutoBackup skips an empty state (fresh install must not overwrite good backups)', () => {
  expect(shouldAutoBackup(emptyState(), NOW)).toBe(false);
  expect(shouldAutoBackup({ ...S, meta: { lastAutoBackup: null } }, NOW)).toBe(true);
  expect(shouldAutoBackup({ ...S, meta: { lastAutoBackup: daysAgo(1) } }, NOW)).toBe(false);
});
test('filesToPrune also prunes time-suffixed names', () => {
  const names = ['hamco-backup-2026-11-01-93015.json', 'hamco-backup-2026-12-20.json', 'hamco-backup-2026-12-13.json',
    'hamco-backup-2026-12-06.json', 'hamco-backup-2026-11-29.json'];
  expect(filesToPrune(names)).toEqual(['hamco-backup-2026-11-01-93015.json']);
});
