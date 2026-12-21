// Lembar pesanan: buat, lihat, kirim tiket, pindah, batalkan.
import { CARS, DRIVERS, ROUTES, parseTripKey, tripsForDate } from '../domain/fleet.js';
import { createBooking, cancelBooking, moveBooking, seatTaken } from '../domain/bookings.js';
import { formatDateId, ticketText } from '../domain/text.js';
import { openWhatsApp } from '../platform/device.js';
import { esc, openSheet, closeSheet, confirmSheet, toast } from './dom.js';

function tripLabel(key) {
  const { date, routeId, time } = parseTripKey(key);
  return `${formatDateId(date)} · ${time} · ${ROUTES[routeId]}`;
}

export function openNewBooking(app, key, seat) {
  openSheet(
    `<h2>Kursi ${seat}</h2><div class="sub">${esc(tripLabel(key))}</div>
     <form data-new>
       <label class="field"><span>Nama penumpang</span><input name="name" autocomplete="off" required maxlength="60"></label>
       <label class="field"><span>Nomor HP</span><input name="phone" type="tel" inputmode="tel" placeholder="08…" required maxlength="20"></label>
       <div class="row-btns"><button class="btn" type="button" data-cancel>Batal</button><button class="btn primary" type="submit">Simpan</button></div>
     </form>`,
    (root) => {
      root.querySelector('[data-cancel]').onclick = closeSheet;
      root.querySelector('[data-new]').onsubmit = (e) => {
        e.preventDefault();
        const f = e.target;
        const r = createBooking(app.state, { tripKey: key, seat, name: f.name.value, phone: f.phone.value });
        if (app.apply(r)) openBookingDetail(app, r.booking.id, true);
      };
    },
  );
}

export async function sendTicket(app, booking) {
  try {
    await openWhatsApp(booking.phone, ticketText(app.state, booking));
  } catch (e) {
    toast(e.message || 'Tidak bisa membuka WhatsApp.');
  }
}

export function openBookingDetail(app, id, justSaved = false) {
  const b = app.state.bookings.find((x) => x.id === id);
  if (!b) return closeSheet();
  openSheet(
    `${justSaved ? '<div class="saved">✓ Tersimpan</div>' : ''}
     <h2>Kursi ${b.seat} · ${esc(b.name)}</h2>
     <div class="sub">${esc(tripLabel(b.tripKey))}</div>
     <p><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a></p>
     <button class="btn wa block" data-wa>Kirim tiket WA</button>
     <button class="btn block" data-move>Pindah kursi/jadwal</button>
     <button class="btn danger block" data-del>Batalkan pesanan</button>
     <button class="btn ghost block" data-close>Tutup</button>`,
    (root) => {
      root.querySelector('[data-close]').onclick = closeSheet;
      root.querySelector('[data-wa]').onclick = () => sendTicket(app, b);
      root.querySelector('[data-move]').onclick = () => openMove(app, b);
      root.querySelector('[data-del]').onclick = () =>
        confirmSheet(`Batalkan pesanan ${b.name} di kursi ${b.seat}?`, 'Ya, batalkan', () => {
          if (app.apply(cancelBooking(app.state, b.id))) toast('Pesanan dibatalkan.', 'ok');
        });
    },
  );
}

function freeSeatOptions(state, key, booking) {
  const trip = state.trips[key];
  if (!trip) return '<option value="">Trip belum diatur mobil/supir</option>';
  const opts = [];
  for (let n = 1; n <= CARS[trip.carId].seats; n++) {
    const t = seatTaken(state, key, n);
    if (!t || t.id === booking.id) opts.push(`<option value="${n}">Kursi ${n}${t ? ' (sekarang)' : ''}</option>`);
  }
  return opts.length ? opts.join('') : '<option value="">Penuh</option>';
}

function openMove(app, b) {
  const { date } = parseTripKey(b.tripKey);
  openSheet(
    `<h2>Pindah ${esc(b.name)}</h2>
     <form data-mv>
       <label class="field"><span>Tanggal</span><input type="date" name="date" value="${date}" required></label>
       <label class="field"><span>Trip</span><select name="trip"></select></label>
       <label class="field"><span>Kursi</span><select name="seat"></select></label>
       <div class="row-btns"><button class="btn" type="button" data-back>Kembali</button><button class="btn primary" type="submit">Pindahkan</button></div>
     </form>`,
    (root) => {
      const f = root.querySelector('[data-mv]');
      const fillTrips = (keepKey) => {
        f.trip.innerHTML = tripsForDate(f.date.value).map((k) => {
          const { routeId, time } = parseTripKey(k);
          const t = app.state.trips[k];
          const who = t ? `${CARS[t.carId].name}, ${DRIVERS[t.driverId]}` : 'belum diatur';
          return `<option value="${esc(k)}" ${k === keepKey ? 'selected' : ''}>${time} ${esc(ROUTES[routeId])} (${esc(who)})</option>`;
        }).join('');
        fillSeats();
      };
      const fillSeats = () => { f.seat.innerHTML = freeSeatOptions(app.state, f.trip.value, b); };
      f.date.onchange = () => f.date.value && fillTrips(null);
      f.trip.onchange = fillSeats;
      fillTrips(b.tripKey);
      root.querySelector('[data-back]').onclick = () => openBookingDetail(app, b.id);
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!f.seat.value) return toast('Pilih kursi yang kosong.');
        const r = moveBooking(app.state, b.id, { tripKey: f.trip.value, seat: Number(f.seat.value) });
        if (app.apply(r)) {
          closeSheet();
          toast('Pesanan dipindah.', 'ok');
          app.go(`#/trip/${encodeURIComponent(f.trip.value)}`);
        }
      };
    },
  );
}
