import { CARS } from './fleet.js';
import { getTrip } from './trips.js';
import { normalizePhone } from './text.js';

function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function seatTaken(state, key, seat) {
  return state.bookings.find((b) => b.tripKey === key && b.seat === seat) || null;
}

export function bookingsForTrip(state, key) {
  return state.bookings.filter((b) => b.tripKey === key).sort((a, b) => a.seat - b.seat);
}

// Cek trip sudah diatur dan kursi ada di mobilnya. Mengembalikan kode error atau null.
function checkSeat(state, key, seat) {
  const trip = getTrip(state, key);
  if (!trip) return 'TRIP_UNASSIGNED';
  if (!Number.isInteger(seat) || seat < 1 || seat > CARS[trip.carId].seats) return 'SEAT_INVALID';
  return null;
}

export function createBooking(state, { tripKey, seat, name, phone }, now = new Date()) {
  const err = checkSeat(state, tripKey, seat);
  if (err) return { ok: false, error: err };
  if (seatTaken(state, tripKey, seat)) return { ok: false, error: 'SEAT_TAKEN' };
  const cleanName = String(name ?? '').trim();
  if (!cleanName) return { ok: false, error: 'NAME_REQUIRED' };
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) return { ok: false, error: 'PHONE_INVALID' };
  const booking = { id: newId(), tripKey, seat, name: cleanName, phone: cleanPhone, createdAt: now.toISOString() };
  return { ok: true, state: { ...state, bookings: [...state.bookings, booking] }, booking };
}

export function cancelBooking(state, id) {
  if (!state.bookings.some((b) => b.id === id)) return { ok: false, error: 'NOT_FOUND' };
  return { ok: true, state: { ...state, bookings: state.bookings.filter((b) => b.id !== id) } };
}

export function moveBooking(state, id, { tripKey, seat }) {
  const current = state.bookings.find((b) => b.id === id);
  if (!current) return { ok: false, error: 'NOT_FOUND' };
  if (current.tripKey === tripKey && current.seat === seat) return { ok: true, state };
  const err = checkSeat(state, tripKey, seat);
  if (err) return { ok: false, error: err };
  if (seatTaken(state, tripKey, seat)) return { ok: false, error: 'SEAT_TAKEN' };
  return { ok: true, state: { ...state, bookings: state.bookings.map((b) => (b.id === id ? { ...b, tripKey, seat } : b)) } };
}
