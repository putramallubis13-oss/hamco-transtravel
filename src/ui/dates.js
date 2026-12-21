// Layar utama: pilih tanggal, lihat 4 trip.
import { CARS, DRIVERS, ROUTES, parseTripKey, tripsForDate } from '../domain/fleet.js';
import { bookingsForTrip } from '../domain/bookings.js';
import { formatDateId } from '../domain/text.js';
import { isShareReminderDue } from '../domain/backup.js';
import { esc } from './dom.js';

export function todayStr(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function shiftDate(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d + days));
}

export function renderHome(app, root, date) {
  const s = app.state;
  const cards = tripsForDate(date).map((key) => {
    const { routeId, time } = parseTripKey(key);
    const trip = s.trips[key];
    const n = bookingsForTrip(s, key).length;
    const info = trip
      ? `${CARS[trip.carId].name} · ${DRIVERS[trip.driverId]} · <b>${n}/${CARS[trip.carId].seats}</b> kursi`
      : '<span class="muted">Belum diatur</span>';
    const full = trip && n === CARS[trip.carId].seats;
    return `<a class="card trip-card${full ? ' full' : ''}" href="#/trip/${encodeURIComponent(key)}">
      <div class="trip-time">${time}</div>
      <div><div class="trip-route">${esc(ROUTES[routeId])}</div><div class="trip-info">${info}</div></div>
    </a>`;
  }).join('');

  const banner = isShareReminderDue(s.meta)
    ? `<a class="banner" href="#/backup">Sudah lama tidak mengirim cadangan ke luar HP. Ketuk untuk mengirim.</a>` : '';

  root.innerHTML = `
    <header class="top"><h1>Hamco Trans</h1><a class="icon-btn" href="#/backup" aria-label="Cadangan">💾</a></header>
    ${banner}
    <div class="date-nav">
      <button class="btn icon" data-prev aria-label="Hari sebelumnya">◀</button>
      <label class="date-pick"><span>${esc(formatDateId(date))}</span>
        <input type="date" value="${date}" aria-label="Pilih tanggal"></label>
      <button class="btn icon" data-next aria-label="Hari berikutnya">▶</button>
    </div>
    ${date !== todayStr() ? '<button class="link-btn" data-today>Kembali ke hari ini</button>' : ''}
    <div class="cards">${cards}</div>`;

  root.querySelector('[data-prev]').onclick = () => app.go(`#/d/${shiftDate(date, -1)}`);
  root.querySelector('[data-next]').onclick = () => app.go(`#/d/${shiftDate(date, 1)}`);
  root.querySelector('[data-today]')?.addEventListener('click', () => app.go('#/'));
  root.querySelector('input[type=date]').onchange = (e) => e.target.value && app.go(`#/d/${e.target.value}`);
}
