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

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const rp = (n) => (n < 0 ? '−' : '') + 'Rp ' + String(Math.abs(Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dmy = (t) => t.split('-').reverse().join('/');

// Slip gaji ringkas untuk dibagikan lewat WhatsApp. g = catatan gaji_rw dengan slip.
export function slipText(g) {
  const s = g.slip, [y, m] = (g.periode || g.tgl.slice(0, 7)).split('-');
  return [
    '*SLIP GAJI HAMCO TRANS*', `Supir   : ${g.driver}`, `Periode : ${BULAN[+m - 1]} ${y}`, `Dibayar : ${dmy(g.tgl)}`, '',
    '*PENDAPATAN*', `Gaji pokok: ${rp(s.pokok)}`,
    `Fee travel (${s.pnp} pnp, ${s.trips} trip): ${rp(s.feeTravel)}`, `Fee rental (${s.hari} hari, ${s.rentals} rental): ${rp(s.feeRental)}`,
    `Total pendapatan: ${rp(s.pendapatan)}`, '',
    '*POTONGAN*', `BPJS: ${rp(s.bpjs)}`, `Angsuran bank: ${rp(s.angsuran)}`, `Potongan lain: ${rp(s.potongan)}`, `Kasbon: ${rp(s.kasbon)}`,
    ...s.kasbonList.map((k) => `  - ${dmy(k.tgl).slice(0, 5)} ${k.ket}: ${rp(k.jumlah)}`),
    `Total potongan: ${rp(s.totalPotongan)}`, '',
    `*GAJI BERSIH DIBAYAR: ${rp(s.bersih)}*`, '', 'Terima kasih atas kerja kerasnya.', '— Admin Hamco Trans',
  ].join('\n');
}
