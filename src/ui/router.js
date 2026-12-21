import { isValidTripKey } from '../domain/fleet.js';
import { renderHome, todayStr } from './dates.js';
import { renderTrip } from './trip.js';
import { renderBackup } from './backup.js';

// Rute: #/  #/d/2026-12-24  #/trip/<key>  #/backup
export function route(app, root) {
  const h = location.hash || '#/';
  let m;
  if ((m = h.match(/^#\/trip\/(.+)$/))) {
    let key = null;
    try { key = decodeURIComponent(m[1]); } catch { /* alamat rusak */ }
    if (key && isValidTripKey(key)) return renderTrip(app, root, key);
  }
  if ((m = h.match(/^#\/d\/(\d{4}-\d{2}-\d{2})$/))) return renderHome(app, root, m[1]);
  if (h === '#/backup') return renderBackup(app, root);
  return renderHome(app, root, todayStr());
}
