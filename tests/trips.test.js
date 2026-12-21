import { test, expect } from 'vitest';
import { emptyState, tripKey } from '../src/domain/fleet.js';
import { assignTrip, getTrip } from '../src/domain/trips.js';

const D = '2026-12-24';
const A = tripKey(D, 'LBS-PDG', '10:00');
const B = tripKey(D, 'PDG-LBS', '10:00');
const A17 = tripKey(D, 'LBS-PDG', '17:00');

function deepFreeze(o) {
  Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v));
  return Object.freeze(o);
}
const withBooking = (s, key, seat) => ({ ...s, bookings: [...s.bookings, { id: 'x' + seat, tripKey: key, seat, name: 'N', phone: '081234567890', createdAt: '' }] });

test('assigns an empty trip', () => {
  const r = assignTrip(emptyState(), A, 'hiace', 'rahmad');
  expect(r.ok).toBe(true);
  expect(getTrip(r.state, A)).toEqual({ carId: 'hiace', driverId: 'rahmad' });
  expect(getTrip(r.state, B)).toBeNull();
});

test('CAR_BUSY when hiace already on PDG-LBS 10:00 same date', () => {
  const s = assignTrip(emptyState(), B, 'hiace', 'saka').state;
  expect(assignTrip(s, A, 'hiace', 'rahmad')).toEqual({ ok: false, error: 'CAR_BUSY' });
});

test('DRIVER_BUSY likewise for rahmad', () => {
  const s = assignTrip(emptyState(), B, 'hyundai', 'rahmad').state;
  expect(assignTrip(s, A, 'hiace', 'rahmad')).toEqual({ ok: false, error: 'DRIVER_BUSY' });
});

test('same car allowed at 10:00 and 17:00', () => {
  const s = assignTrip(emptyState(), A, 'hiace', 'rahmad').state;
  expect(assignTrip(s, A17, 'hiace', 'rahmad').ok).toBe(true);
});

test('same car allowed on another date', () => {
  const s = assignTrip(emptyState(), A, 'hiace', 'rahmad').state;
  expect(assignTrip(s, tripKey('2026-12-25', 'PDG-LBS', '10:00'), 'hiace', 'rahmad').ok).toBe(true);
});

test('reassigning the same trip to same car/driver is ok', () => {
  const s = assignTrip(emptyState(), A, 'hiace', 'rahmad').state;
  expect(assignTrip(s, A, 'hiace', 'rahmad').ok).toBe(true);
});

test('SEATS_OCCUPIED when switching hiace→hyundai with a booking on seat 8', () => {
  const s = withBooking(assignTrip(emptyState(), A, 'hiace', 'rahmad').state, A, 8);
  expect(assignTrip(s, A, 'hyundai', 'rahmad')).toEqual({ ok: false, error: 'SEATS_OCCUPIED' });
});

test('switching hiace→hyundai allowed when only seats ≤7 booked', () => {
  const s = withBooking(assignTrip(emptyState(), A, 'hiace', 'rahmad').state, A, 7);
  expect(assignTrip(s, A, 'hyundai', 'saka').ok).toBe(true);
});

test('unknown car or driver rejected', () => {
  expect(assignTrip(emptyState(), A, 'bus', 'rahmad').ok).toBe(false);
  expect(assignTrip(emptyState(), A, 'hiace', 'budi').ok).toBe(false);
});

test('input state not mutated', () => {
  const s = deepFreeze(emptyState());
  expect(assignTrip(s, A, 'hiace', 'rahmad').ok).toBe(true);
  expect(s.trips).toEqual({});
});
