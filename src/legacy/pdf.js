// Laporan Hamco Trans sebagai PDF, dibuat di HP tanpa internet.
// Semua PDF memakai satu tampilan: kop dengan logo, kotak info, tabel rapi, dan kaki halaman bernomor.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { LOGO_JPG, LOGO_RATIO } from './logo.js';

const rp = (n) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const tgl = (t) => (t ? t.split('-').reverse().join('/') : '');

const NAVY = [19, 48, 77];
const GOLD = [214, 160, 42];
const INK = [33, 37, 41];
const MUTED = [110, 120, 132];
const LINE = [222, 227, 233];
const SOFT = [245, 247, 250];
const GREEN = [30, 132, 73];
const RED = [192, 57, 43];

const PAGE_W = 595.28;
const M = 40; // margin
const CONTENT_W = PAGE_W - M * 2;
const TOP_NEXT = 78; // ruang kop di halaman lanjutan

const COMPANY = 'Hamco Trans';
const TAGLINE = 'Travel & Rental · Lubuk Sikaping - Padang';
const CONTACT = 'WhatsApp 0822-8493-7337';

const CAR_NAMA = { hiace: 'Hiace', hyundai: 'Hyundai' };
const RUTE_SINGKAT = { 'Lubuk Sikaping - Padang': 'Lubuk Sikaping > Padang', 'Padang - Lubuk Sikaping': 'Padang > Lubuk Sikaping' };
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const statusTxt = (st) => (st === 'Selesai' ? 'Selesai' : 'Belum selesai');

function newDoc(title) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false });
  doc.setProperties({ title: `${COMPANY} - ${title}`, author: COMPANY, creator: 'Aplikasi Hamco Trans' });
  return doc;
}

// Kop halaman pertama: logo, judul dokumen, garis emas. Mengembalikan posisi y berikutnya.
function letterhead(doc, title, subtitle) {
  const logoH = 40;
  doc.addImage(LOGO_JPG, 'JPEG', M, 34, logoH * LOGO_RATIO, logoH);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
    .text(TAGLINE, PAGE_W - M, 44, { align: 'right' })
    .text(CONTACT, PAGE_W - M, 56, { align: 'right' });
  doc.setDrawColor(...GOLD).setLineWidth(2).line(M, 90, PAGE_W - M, 90);
  doc.setDrawColor(...NAVY).setLineWidth(0.6).line(M, 93.5, PAGE_W - M, 93.5);
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...NAVY).text(title.toUpperCase(), M, 124);
  if (subtitle) doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...MUTED).text(subtitle, M, 140);
  return subtitle ? 156 : 140;
}

// Kotak info berisi pasangan label/nilai, dibagi rata dalam satu baris.
function infoBox(doc, y, items) {
  const h = 42, w = CONTENT_W / items.length;
  doc.setFillColor(...SOFT).setDrawColor(...LINE).setLineWidth(0.6).roundedRect(M, y, CONTENT_W, h, 4, 4, 'FD');
  items.forEach(([label, value], i) => {
    const x = M + 14 + i * w;
    if (i > 0) doc.setDrawColor(...LINE).line(M + i * w, y + 8, M + i * w, y + h - 8);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED).text(label.toUpperCase(), x, y + 16);
    doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(...INK).text(String(value), x, y + 31);
  });
  return y + h + 18;
}

// Kartu angka utama. tone: 'navy' | 'green' | 'red'.
function kpiCards(doc, y, cards) {
  const gap = 10, h = 58, w = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
  cards.forEach(({ label, value, note, tone }, i) => {
    const x = M + i * (w + gap);
    const accent = tone === 'green' ? GREEN : tone === 'red' ? RED : NAVY;
    doc.setFillColor(255, 255, 255).setDrawColor(...LINE).setLineWidth(0.6).roundedRect(x, y, w, h, 4, 4, 'FD');
    doc.setFillColor(...accent).rect(x, y + 6, 3, h - 12, 'F');
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED).text(label.toUpperCase(), x + 14, y + 17);
    doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...accent).text(String(value), x + 14, y + 37);
    if (note) doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED).text(note, x + 14, y + 50);
  });
  return y + h + 22;
}

function sectionTitle(doc, y, text) {
  doc.setFillColor(...GOLD).rect(M, y - 8, 3, 11, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(...NAVY).text(text, M + 9, y + 1);
  return y + 10;
}

// Tabel standar. right: indeks kolom rata kanan. totalRow: baris terakhir ditebalkan.
function table(doc, y, head, body, { right = [], empty = 'Tidak ada data.', totalRow = false, widths = {} } = {}) {
  const rows = body.length ? body : [[{ content: empty, colSpan: head.length, styles: { halign: 'center', textColor: MUTED, fontStyle: 'italic' } }]];
  const columnStyles = {};
  head.forEach((_, i) => { columnStyles[i] = { halign: right.includes(i) ? 'right' : 'left', ...(widths[i] ? { cellWidth: widths[i] } : {}) }; });
  autoTable(doc, {
    startY: y, head: [head], body: rows, theme: 'plain',
    margin: { left: M, right: M, top: TOP_NEXT, bottom: 60 },
    styles: { font: 'helvetica', fontSize: 9, textColor: INK, cellPadding: { top: 6, bottom: 6, left: 8, right: 8 }, lineColor: LINE, lineWidth: { bottom: 0.5 } },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', fontSize: 8.5, lineWidth: 0 },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles,
    didParseCell: (d) => {
      if (d.section === 'head' && right.includes(d.column.index)) d.cell.styles.halign = 'right';
      if (totalRow && body.length && d.section === 'body' && d.row.index === body.length - 1) {
        d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [232, 238, 245]; d.cell.styles.textColor = NAVY;
      }
    },
  });
  return doc.lastAutoTable.finalY + 22;
}

// Pindah halaman bila sisa ruang kurang dari h.
function ensureSpace(doc, y, h) {
  if (y + h > 842 - 70) { doc.addPage(); return TOP_NEXT; }
  return y;
}

// Pita hasil akhir (laba / gaji bersih).
function resultBand(doc, y, label, value, tone = 'green') {
  y = ensureSpace(doc, y, 50);
  doc.setFillColor(...(tone === 'red' ? RED : GREEN)).roundedRect(M, y, CONTENT_W, 38, 4, 4, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(255).text(label, M + 16, y + 24)
    .setFontSize(15).text(value, PAGE_W - M - 16, y + 25, { align: 'right' });
  return y + 58;
}

function signatures(doc, y, left, right, kota = 'Lubuk Sikaping') {
  y = ensureSpace(doc, y, 110);
  const colW = 190, x1 = M, x2 = PAGE_W - M - colW;
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...INK);
  doc.text(left.label, x1, y).text(`${kota}, ${right.date}`, x2, y - 14).text(right.label, x2, y);
  doc.setDrawColor(...INK).setLineWidth(0.6).line(x1, y + 62, x1 + colW, y + 62).line(x2, y + 62, x2 + colW, y + 62);
  doc.setFont('helvetica', 'bold').text(left.name, x1, y + 76).text(right.name, x2, y + 76);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED).text(left.role, x1, y + 88).text(right.role, x2, y + 88);
  return y + 104;
}

function note(doc, y, text) {
  y = ensureSpace(doc, y, 30);
  doc.setFont('helvetica', 'italic').setFontSize(8.5).setTextColor(...MUTED).text(text, M, y, { maxWidth: CONTENT_W });
  return y + 18;
}

// Kop kecil di halaman lanjutan dan kaki halaman bernomor di semua halaman.
function finish(doc, title, dicetak) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    if (i > 1) {
      doc.addImage(LOGO_JPG, 'JPEG', M, 28, 26 * LOGO_RATIO, 26);
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...NAVY).text(title, PAGE_W - M, 44, { align: 'right' });
      doc.setDrawColor(...GOLD).setLineWidth(1).line(M, 62, PAGE_W - M, 62);
    }
    doc.setDrawColor(...LINE).setLineWidth(0.6).line(M, 806, PAGE_W - M, 806);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED)
      .text(`${COMPANY} · Dicetak ${dicetak} · Dokumen dibuat otomatis oleh aplikasi Hamco Trans`, M, 820)
      .text(`Halaman ${i} dari ${n}`, PAGE_W - M, 820, { align: 'right' });
  }
  return doc.output('datauristring').split(',')[1];
}

// ── Laporan laba rugi ──
export function buildLrPdf(lr, { judul, dari, sampai, dicetak }) {
  const doc = newDoc('Laporan Laba Rugi');
  let y = letterhead(doc, 'Laporan Laba Rugi', judul);
  y = infoBox(doc, y, [['Periode', `${tgl(dari)} - ${tgl(sampai)}`], ['Cakupan', judul], ['Dicetak', dicetak]]);
  const untung = lr.laba >= 0;
  y = kpiCards(doc, y, [
    { label: 'Pendapatan (setoran)', value: rp(lr.pendapatan), tone: 'navy' },
    { label: 'Pengeluaran', value: rp(lr.totalPengeluaran), tone: 'red' },
    { label: untung ? 'Laba bersih' : 'Rugi bersih', value: rp(lr.laba), tone: untung ? 'green' : 'red' },
  ]);
  y = sectionTitle(doc, y, 'Pendapatan');
  y = table(doc, y, ['Keterangan', 'Jumlah'], [['Setoran travel', rp(lr.travel)], ['Setoran rental', rp(lr.rental)], ['Total pendapatan', rp(lr.pendapatan)]], { right: [1], totalRow: true });
  y = sectionTitle(doc, y, 'Pengeluaran');
  const peng = Object.entries(lr.pengeluaranByKat || {}).map(([k, v]) => [k, rp(v)]);
  y = table(doc, y, ['Kategori', 'Jumlah'], peng.length ? [...peng, ['Total pengeluaran', rp(lr.totalPengeluaran)]] : [], { right: [1], totalRow: true, empty: 'Tidak ada pengeluaran.' });
  resultBand(doc, y, untung ? 'LABA BERSIH' : 'RUGI BERSIH', rp(lr.laba), untung ? 'green' : 'red');
  return finish(doc, 'Laporan Laba Rugi', dicetak);
}

// ── Laporan bulanan ──
export function buildMonthPdf(rep, { namaBulan, dicetak }) {
  const doc = newDoc(`Laporan Bulanan ${namaBulan}`);
  let y = letterhead(doc, 'Laporan Bulanan', namaBulan);
  y = infoBox(doc, y, [['Periode', namaBulan], ['Trip travel', `${rep.trips} trip`], ['Penumpang', `${rep.pnp} orang`], ['Dicetak', dicetak]]);
  const diff = (a, b) => { const d = a - b; return (d >= 0 ? '+' : '-') + rp(Math.abs(d)).slice(3); };
  const untung = rep.lr.laba >= 0;
  y = kpiCards(doc, y, [
    { label: 'Setoran', value: rp(rep.lr.pendapatan), note: `vs bulan lalu ${diff(rep.lr.pendapatan, rep.prevLr.pendapatan)}`, tone: 'navy' },
    { label: 'Pengeluaran', value: rp(rep.lr.totalPengeluaran), note: `vs bulan lalu ${diff(rep.lr.totalPengeluaran, rep.prevLr.totalPengeluaran)}`, tone: 'red' },
    { label: 'Laba bersih', value: rp(rep.lr.laba), note: `vs bulan lalu ${diff(rep.lr.laba, rep.prevLr.laba)}`, tone: untung ? 'green' : 'red' },
  ]);
  y = sectionTitle(doc, y, 'Ringkasan dibanding bulan lalu');
  y = table(doc, y, ['Keterangan', 'Bulan ini', 'Bulan lalu', 'Selisih'], [
    ['Setoran', rp(rep.lr.pendapatan), rp(rep.prevLr.pendapatan), diff(rep.lr.pendapatan, rep.prevLr.pendapatan)],
    ['Pengeluaran', rp(rep.lr.totalPengeluaran), rp(rep.prevLr.totalPengeluaran), diff(rep.lr.totalPengeluaran, rep.prevLr.totalPengeluaran)],
    ['Laba bersih', rp(rep.lr.laba), rp(rep.prevLr.laba), diff(rep.lr.laba, rep.prevLr.laba)],
  ], { right: [1, 2, 3], totalRow: true });
  y = sectionTitle(doc, ensureSpace(doc, y, 160), 'Operasional');
  y = table(doc, y, ['Keterangan', 'Jumlah'], [['Trip travel', String(rep.trips)], ['Penumpang', String(rep.pnp)], ['Hari rental', String(rep.hariRental)], ['Pesanan batal', String(rep.batal)]], { right: [1] });
  y = sectionTitle(doc, ensureSpace(doc, y, 60 + 22 * Math.max(1, Object.keys(rep.perDriver).length)), 'Kinerja per supir');
  y = table(doc, y, ['Supir', 'Setoran', 'Penumpang', 'Hari rental', 'Fee', 'Kasbon', 'Gaji dibayar'],
    Object.entries(rep.perDriver).map(([n, d]) => [n, rp(d.setoran), String(d.pnp), String(d.hari), rp(d.fee), rp(d.kasbon), rp(d.gaji)]), { right: [1, 2, 3, 4, 5, 6] });
  const peng = Object.entries(rep.lr.pengeluaranByKat).map(([k, v]) => [k, rp(v)]);
  y = sectionTitle(doc, ensureSpace(doc, y, 60 + 22 * (peng.length + 1)), 'Pengeluaran per kategori');
  y = table(doc, y, ['Kategori', 'Jumlah'], peng.length ? [...peng, ['Total', rp(rep.lr.totalPengeluaran)]] : [], { right: [1], totalRow: true, empty: 'Tidak ada pengeluaran.' });
  y = sectionTitle(doc, ensureSpace(doc, y, 100), 'Arus kas harian');
  table(doc, y, ['Tanggal', 'Setoran', 'Pengeluaran', 'Saldo berjalan'], rep.daily.map((d) => [tgl(d.tgl), rp(d.setoran), rp(d.pengeluaran), rp(d.saldo)]), { right: [1, 2, 3], empty: 'Tidak ada transaksi.' });
  return finish(doc, `Laporan Bulanan ${namaBulan}`, dicetak);
}

// ── Laporan trip satu supir ──
export function buildTripPdf(rep, { driver, namaBulan, dicetak }) {
  const doc = newDoc(`Laporan Trip ${driver}`);
  let y = letterhead(doc, 'Laporan Trip Supir', namaBulan);
  y = infoBox(doc, y, [['Supir', driver], ['Periode', namaBulan], ['Dicetak', dicetak]]);
  y = kpiCards(doc, y, [
    { label: 'Trip travel', value: `${rep.totalTrip} trip`, note: `${rep.totalPnp} penumpang`, tone: 'navy' },
    { label: 'Rental', value: `${rep.totalHari} hari`, note: `${rep.rentals.length} pesanan`, tone: 'navy' },
    { label: 'Fee (yang sudah selesai)', value: rp(rep.fee), tone: 'green' },
  ]);
  y = sectionTitle(doc, y, 'Travel');
  y = table(doc, y, ['Tanggal', 'Jam', 'Rute', 'Mobil', 'Penumpang', 'Status'],
    rep.trips.map((x) => [tgl(x.tgl), x.jadwal.split(' ')[0], RUTE_SINGKAT[x.rute] || x.rute, CAR_NAMA[x.armada] || x.armada, String(x.pnp), statusTxt(x.status)]),
    { right: [4], empty: 'Tidak ada trip.' });
  y = sectionTitle(doc, ensureSpace(doc, y, 90), 'Rental');
  y = table(doc, y, ['Mulai', 'Selesai', 'Tujuan', 'Mobil', 'Hari', 'Status'],
    rep.rentals.map((r) => [tgl(r.mulai), tgl(r.selesai), r.tujuan, CAR_NAMA[r.armada] || r.armada, String(r.hari), statusTxt(r.status)]),
    { right: [4], empty: 'Tidak ada rental.' });
  y = sectionTitle(doc, ensureSpace(doc, y, 110), 'Total');
  y = table(doc, y, ['Keterangan', 'Jumlah'], [['Trip travel', `${rep.totalTrip} trip, ${rep.totalPnp} penumpang`], ['Rental', `${rep.totalHari} hari`], ['Fee (yang sudah selesai)', rp(rep.fee)]], { right: [1], totalRow: true });
  y = note(doc, y, 'Mohon dicek. Kalau ada yang tidak sesuai, kabari admin.');
  signatures(doc, y + 18, { label: 'Diperiksa oleh,', name: driver, role: 'Supir' }, { label: 'Dibuat oleh,', name: 'Admin Hamco Trans', role: 'Admin', date: dicetak });
  return finish(doc, `Laporan Trip ${driver} · ${namaBulan}`, dicetak);
}

// ── Slip gaji ──
export function buildSlipPdf(g, { dicetak }) {
  const s = g.slip, [yy, mm] = (g.periode || g.tgl.slice(0, 7)).split('-');
  const periode = `${BULAN_ID[+mm - 1]} ${yy}`;
  const doc = newDoc(`Slip Gaji ${g.driver} ${periode}`);
  let y = letterhead(doc, 'Slip Gaji', `Periode ${periode}`);
  y = infoBox(doc, y, [['Nama supir', g.driver], ['Periode', periode], ['Tanggal dibayar', tgl(g.tgl)], ['No. slip', g.id || '-']]);
  y = sectionTitle(doc, y, 'Pendapatan');
  y = table(doc, y, ['Keterangan', 'Jumlah'], [
    ['Gaji pokok', rp(s.pokok)],
    [`Fee travel (${s.pnp} penumpang, ${s.trips} trip)`, rp(s.feeTravel)],
    [`Fee rental (${s.hari} hari, ${s.rentals} rental)`, rp(s.feeRental)],
    ['Total pendapatan', rp(s.pendapatan)],
  ], { right: [1], totalRow: true });
  y = sectionTitle(doc, y, 'Potongan');
  y = table(doc, y, ['Keterangan', 'Jumlah'], [
    ['BPJS', rp(s.bpjs)], ['Angsuran bank', rp(s.angsuran)], ['Potongan lain', rp(s.potongan)], ['Kasbon', rp(s.kasbon)],
    ...(s.kasbonList || []).map((k) => [`     ${tgl(k.tgl)} · ${k.ket}`, rp(k.jumlah)]),
    ['Total potongan', rp(s.totalPotongan)],
  ], { right: [1], totalRow: true });
  y = resultBand(doc, y, 'GAJI BERSIH DIBAYAR', rp(s.bersih));
  y = note(doc, y, 'Terima kasih atas kerja kerasnya.');
  signatures(doc, y + 18, { label: 'Diterima oleh,', name: g.driver, role: 'Supir' }, { label: 'Dibayar oleh,', name: 'Admin Hamco Trans', role: 'Admin', date: tgl(g.tgl) });
  return finish(doc, `Slip Gaji ${g.driver} · ${periode}`, dicetak);
}
