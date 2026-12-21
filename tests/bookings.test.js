import { test, expect } from 'vitest';
import { emptyState, tripKey } from '../src/domain/fleet.js';
import { assignTrip } from '../src/domain/trips.js';
import { createBooking, cancelBooking, moveBooking, bookingsForTrip, seatTaken } from '../src/domain/bookings.js';

const A = tripKey('2026-12-24', 'LBS-PDG', '10:00');
const H = tripKey('2026-12-24', 'PDG-LBS', '10:00'); // hyundai
const OTHER = tripKey('2026-12-25', 'LBS-PDG', '17:00');
const NOW = new Date('2026-12-21T06:00:00Z');

function base() {
  let s = assignTrip(emptyState(), A, 'hiace', 'rahmad').state;
  s = assignTrip(s, H, 'hyundai', 'saka').state;
  return assignTrip(s, OTHER, 'hiace', 'rahmad').state;
}
const book = (s, seat, extra = {}) => createBooking(s, { tripKey: A, seat, name: 'Ani', phone: '0812 3456 7890', ...extra }, NOW);

test('creates booking, phone stored as 08…', () => {
  const r = book(base(), 3, { name: '  Ani  ' });
  expect(r.ok).toBe(true);
  const b = r.state.bookings[0];
  expect(b).toMatchObject({ tripKey: A, seat: 3, name: 'Ani', phone: '081234567890', createdAt: NOW.toISOString() });
  expect(typeof b.id).toBe('string');
  expect(seatTaken(r.state, A, 3)).toEqual(b);
});
test('TRIP_UNASSIGNED on unassigned trip', () => {
  const r = createBooking(base(), { tripKey: tripKey('2026-12-24', 'LBS-PDG', '17:00'), seat: 1, name: 'A', phone: '081234567890' }, NOW);
  expect(r).toEqual({ ok: false, error: 'TRIP_UNASSIGNED' });
});
test('SEAT_TAKEN when seat booked', () => expect(book(book(base(), 2).state, 2)).toEqual({ ok: false, error: 'SEAT_TAKEN' }));
test('SEAT_INVALID for seat 8 on hyundai and seat 0', () => {
  expect(createBooking(base(), { tripKey: H, seat: 8, name: 'A', phone: '081234567890' }, NOW).error).toBe('SEAT_INVALID');
  expect(book(base(), 0).error).toBe('SEAT_INVALID');
  expect(book(base(), 2.5).error).toBe('SEAT_INVALID');
});
test('NAME_REQUIRED for blank name', () => expect(book(base(), 1, { name: '   ' }).error).toBe('NAME_REQUIRED'));
test('PHONE_INVALID', () => expect(book(base(), 1, { phone: '0812' }).error).toBe('PHONE_INVALID'));
test('same phone can book two seats', () => {
  const s = book(book(base(), 1).state, 2).state;
  expect(bookingsForTrip(s, A).map((b) => b.seat)).toEqual([1, 2]);
});
test('bookingsForTrip sorted by seat', () => {
  const s = book(book(base(), 6).state, 2).state;
  expect(bookingsForTrip(s, A).map((b) => b.seat)).toEqual([2, 6]);
});
test('cancel frees the seat', () => {
  const s = book(base(), 4).state;
  const r = cancelBooking(s, s.bookings[0].id);
  expect(r.ok).toBe(true);
  expect(seatTaken(r.state, A, 4)).toBeNull();
});
test('move to another seat same trip', () => {
  const s = book(base(), 4).state;
  const r = moveBooking(s, s.bookings[0].id, { tripKey: A, seat: 9 });
  expect(r.ok).toBe(true);
  expect(seatTaken(r.state, A, 4)).toBeNull();
  expect(seatTaken(r.state, A, 9).name).toBe('Ani');
});
test("move to another date's trip", () => {
  const s = book(base(), 4).state;
  const r = moveBooking(s, s.bookings[0].id, { tripKey: OTHER, seat: 1 });
  expect(r.ok).toBe(true);
  expect(bookingsForTrip(r.state, OTHER)).toHaveLength(1);
  expect(bookingsForTrip(r.state, A)).toHaveLength(0);
});
test('move onto own seat is ok and changes nothing', () => {
  const s = book(base(), 4).state;
  const r = moveBooking(s, s.bookings[0].id, { tripKey: A, seat: 4 });
  expect(r.ok).toBe(true);
  expect(r.state.bookings).toEqual(s.bookings);
});
test('move errors on target', () => {
  const s = book(book(base(), 4).state, 5).state;
  const id = s.bookings[0].id;
  expect(moveBooking(s, id, { tripKey: A, seat: 5 }).error).toBe('SEAT_TAKEN');
  expect(moveBooking(s, id, { tripKey: tripKey('2026-12-26', 'LBS-PDG', '10:00'), seat: 1 }).error).toBe('TRIP_UNASSIGNED');
  expect(moveBooking(s, id, { tripKey: H, seat: 8 }).error).toBe('SEAT_INVALID');
});
test('NOT_FOUND for unknown id', () => {
  expect(cancelBooking(base(), 'nope').error).toBe('NOT_FOUND');
  expect(moveBooking(base(), 'nope', { tripKey: A, seat: 1 }).error).toBe('NOT_FOUND');
});
