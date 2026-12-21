// Layar satu trip: atur mobil/supir, denah kursi, bagikan daftar penumpang.
import { CARS, DRIVERS, ROUTES, parseTripKey } from '../domain/fleet.js';
import { assignTrip, getTrip } from '../domain/trips.js';
import { bookingsForTrip, seatTaken } from '../domain/bookings.js';
import { formatDateId, manifestText } from '../domain/text.js';
import { shareText } from '../platform/device.js';
import { esc, openSheet, closeSheet, toast } from './dom.js';
import { openNewBooking, openBookingDetail } from './booking.js';

function assignForm(current) {
  const radios = (name, items, sel) => Object.entries(items).map(([id, label]) =>
    `<label class="choice"><input type="radio" name="${name}" value="${id}" ${id === sel ? 'checked' : ''}><span>${esc(label)}</span></label>`).join('');
  const cars = Object.fromEntries(Object.entries(CARS).map(([id, c]) => [id, `${c.name} (${c.seats} kursi)`]));
  return `<form class="assign" data-assign>
    <div class="field-label">Mobil</div><div class="choices">${radios('car', cars, current?.carId)}</div>
    <div class="field-label">Supir</div><div class="choices">${radios('driver', DRIVERS, current?.driverId)}</div>
    <button class="btn primary block" type="submit">Simpan</button></form>`;
}

function bindAssign(app, form, key, onDone) {
  form.onsubmit = (e) => {
    e.preventDefault();
    const car = form.querySelector('input[name=car]:checked')?.value;
    const driver = form.querySelector('input[name=driver]:checked')?.value;
    if (!car || !driver) return toast('Pilih mobil dan supir.');
    if (app.apply(assignTrip(app.state, key, car, driver))) onDone?.();
  };
}

export function seatMapHtml(state, key, carId) {
  return `<div class="seatmap">${CARS[carId].rows.map((row) => `<div class="seat-row">${row.map((n) => {
    if (n === 'D') return '<div class="seat driver">Supir</div>';
    const b = seatTaken(state, key, n);
    return b
      ? `<button class="seat taken" data-seat="${n}"><b>${n}</b><small>${esc(b.name.split(' ')[0])}</small></button>`
      : `<button class="seat free" data-seat="${n}"><b>${n}</b><small>Kosong</small></button>`;
  }).join('')}</div>`).join('')}</div>`;
}

export function renderTrip(app, root, key) {
  const s = app.state;
  const { date, routeId, time } = parseTripKey(key);
  const trip = getTrip(s, key);
  const head = `<header class="top"><a class="icon-btn" href="#/d/${date}" aria-label="Kembali">←</a>
    <div><h1>${esc(ROUTES[routeId])}</h1><div class="sub">${esc(formatDateId(date))} · ${time} WIB</div></div></header>`;

  if (!trip) {
    root.innerHTML = `${head}<div class="card pad"><p>Pilih mobil dan supir untuk trip ini.</p>${assignForm(null)}</div>`;
    bindAssign(app, root.querySelector('[data-assign]'), key);
    return;
  }

  const n = bookingsForTrip(s, key).length;
  root.innerHTML = `${head}
    <div class="card pad assign-line"><div><b>${CARS[trip.carId].name}</b> · ${DRIVERS[trip.driverId]}<div class="sub">${n}/${CARS[trip.carId].seats} kursi terisi</div></div>
      <button class="btn small" data-change>Ganti mobil/supir</button></div>
    <div class="legend"><span class="dot free"></span>Kosong <span class="dot taken"></span>Terisi</div>
    ${seatMapHtml(s, key, trip.carId)}
    <button class="btn primary block" data-manifest>Bagikan daftar penumpang</button>`;

  root.querySelector('[data-change]').onclick = () =>
    openSheet(`<h2>Ganti mobil/supir</h2>${assignForm(trip)}`, (sh) => bindAssign(app, sh.querySelector('[data-assign]'), key, closeSheet));
  root.querySelector('[data-manifest]').onclick = async () => {
    try {
      if ((await shareText(manifestText(app.state, key), 'Daftar penumpang')) === 'copied') toast('Daftar penumpang disalin.', 'ok');
    } catch { /* dibatalkan */ }
  };
  root.querySelectorAll('[data-seat]').forEach((btn) => {
    btn.onclick = () => {
      const seat = Number(btn.dataset.seat);
      const b = seatTaken(app.state, key, seat);
      if (b) openBookingDetail(app, b.id);
      else openNewBooking(app, key, seat);
    };
  });
}
