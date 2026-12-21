import { CARS, DRIVERS, parseTripKey, tripKey, ROUTES, isValidTripKey } from './fleet.js';

export function getTrip(state, key) {
  return state.trips[key] || null;
}

// Trip lain pada tanggal dan jam yang sama (rute sebaliknya).
function sameSlotKeys(key) {
  const { date, routeId, time } = parseTripKey(key);
  return Object.keys(ROUTES).filter((r) => r !== routeId).map((r) => tripKey(date, r, time));
}

export function assignTrip(state, key, carId, driverId) {
  if (!isValidTripKey(key) || !(carId in CARS) || !(driverId in DRIVERS)) return { ok: false, error: 'INVALID' };
  for (const other of sameSlotKeys(key)) {
    const t = getTrip(state, other);
    if (!t) continue;
    if (t.carId === carId) return { ok: false, error: 'CAR_BUSY' };
    if (t.driverId === driverId) return { ok: false, error: 'DRIVER_BUSY' };
  }
  const maxSeat = CARS[carId].seats;
  if (state.bookings.some((b) => b.tripKey === key && b.seat > maxSeat)) return { ok: false, error: 'SEATS_OCCUPIED' };
  return { ok: true, state: { ...state, trips: { ...state.trips, [key]: { carId, driverId } } } };
}
