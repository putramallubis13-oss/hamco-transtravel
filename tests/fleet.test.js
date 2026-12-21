import { test, expect } from 'vitest';
import { CARS, DRIVERS, ROUTES, TIMES, tripKey, parseTripKey, tripsForDate, emptyState } from '../src/domain/fleet.js';
import { message } from '../src/domain/messages.js';

test('hiace layout', () => expect(CARS.hiace.rows).toEqual([[1, 'D'], [2, 3], [4, 5, 6], [7, 8, 9]]));
test('hyundai layout', () => expect(CARS.hyundai.rows).toEqual([[1, 'D'], [2, 3], [4, 5], [6, 7]]));
test('seat counts match rows', () => {
  for (const c of Object.values(CARS)) expect(c.rows.flat().filter((n) => n !== 'D').length).toBe(c.seats);
});
test('names', () => {
  expect(CARS.hiace.name).toBe('Hiace');
  expect(CARS.hyundai.name).toBe('Hyundai');
  expect(DRIVERS).toEqual({ rahmad: 'Rahmad', saka: 'Saka' });
  expect(ROUTES).toEqual({ 'LBS-PDG': 'Lubuk Sikaping → Padang', 'PDG-LBS': 'Padang → Lubuk Sikaping' });
  expect(TIMES).toEqual(['10:00', '17:00']);
});
test('tripsForDate', () =>
  expect(tripsForDate('2026-12-24')).toEqual([
    '2026-12-24|LBS-PDG|10:00', '2026-12-24|LBS-PDG|17:00', '2026-12-24|PDG-LBS|10:00', '2026-12-24|PDG-LBS|17:00',
  ]));
test('parseTripKey round-trips', () =>
  expect(parseTripKey(tripKey('2026-12-24', 'PDG-LBS', '17:00'))).toEqual({ date: '2026-12-24', routeId: 'PDG-LBS', time: '17:00' }));
test('emptyState', () =>
  expect(emptyState()).toEqual({ version: 1, trips: {}, bookings: [], meta: { lastAutoBackup: null, lastShareBackup: null } }));
test('message fallback', () => {
  expect(message('NOPE')).toBe('Terjadi kesalahan.');
  expect(message('SEAT_TAKEN')).toMatch(/kursi/i);
});
