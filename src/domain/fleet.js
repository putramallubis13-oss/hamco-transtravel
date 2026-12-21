// Armada, supir, rute, dan jam Hamco Trans.
export const CARS = Object.freeze({
  hiace: { name: 'Hiace', seats: 9, rows: [[1, 'D'], [2, 3], [4, 5, 6], [7, 8, 9]] },
  hyundai: { name: 'Hyundai', seats: 7, rows: [[1, 'D'], [2, 3], [4, 5], [6, 7]] },
});

export const DRIVERS = Object.freeze({ rahmad: 'Rahmad', saka: 'Saka' });

export const ROUTES = Object.freeze({
  'LBS-PDG': 'Lubuk Sikaping → Padang',
  'PDG-LBS': 'Padang → Lubuk Sikaping',
});

export const TIMES = Object.freeze(['10:00', '17:00']);

export function tripKey(date, routeId, time) {
  return `${date}|${routeId}|${time}`;
}

export function parseTripKey(key) {
  const [date, routeId, time] = String(key).split('|');
  return { date, routeId, time };
}

export function tripsForDate(date) {
  const keys = [];
  for (const routeId of Object.keys(ROUTES)) for (const time of TIMES) keys.push(tripKey(date, routeId, time));
  return keys;
}

export function isValidTripKey(key) {
  const { date, routeId, time } = parseTripKey(key);
  return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && routeId in ROUTES && TIMES.includes(time);
}

export function emptyState() {
  return { version: 1, trips: {}, bookings: [], meta: { lastAutoBackup: null, lastShareBackup: null } };
}
