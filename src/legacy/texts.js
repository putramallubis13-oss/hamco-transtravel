// Teks tiket WhatsApp dan daftar penumpang (tanpa harga).
import { CARS } from './calc.js';
import { formatDateId } from '../domain/text.js';

const jam = (jadwal) => `${String(jadwal || '').split(' ')[0]} WIB`;
const rute = (r) => String(r || '').replace(' - ', ' → ');

export function ticketText(p) {
  return [
    '*TIKET HAMCO TRANS*', `Kode: ${p.id}`, `Nama: ${p.nama}`, `Tanggal: ${formatDateId(p.tgl)}`, `Jam: ${jam(p.jadwal)}`,
    `Rute: ${rute(p.rute)}`, `Kursi: ${(p.seats || []).join(', ')}`, `Mobil: ${CARS[p.armada].nama}`, `Supir: ${p.driver}`, 'Terima kasih.',
  ].join('\n');
}

// orders: pesanan travel dari satu trip (tanggal + rute + jam + mobil).
export function manifestText(orders) {
  const f = orders[0];
  const rows = orders.flatMap((p) => (p.seats || []).map((s) => ({ s, p }))).sort((a, b) => a.s - b.s);
  return [
    '*DAFTAR PENUMPANG HAMCO TRANS*', `Tanggal: ${formatDateId(f.tgl)}`, `Jam: ${jam(f.jadwal)}`, `Rute: ${rute(f.rute)}`,
    `Mobil: ${CARS[f.armada].nama}`, `Supir: ${f.driver}`, '',
    ...rows.map(({ s, p }) => `${s}. ${p.nama} - ${p.hp || '-'}`), '',
    `Total: ${rows.length}/${CARS[f.armada].kursi} kursi`,
  ].join('\n');
}
