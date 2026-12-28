// Laporan laba rugi sebagai PDF, dibuat di HP tanpa internet.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const rp = (n) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const tgl = (t) => (t ? t.split('-').reverse().join('/') : '');

// Mengembalikan isi PDF sebagai base64 (tanpa awalan data:).
export function buildLrPdf(lr, { judul, dari, sampai, dicetak }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const navy = [26, 58, 92];
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...navy).text('HAMCO TRANS — Laporan Laba Rugi', 40, 50);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90)
    .text(`${judul} · Periode ${tgl(dari)} s/d ${tgl(sampai)} · Dicetak ${dicetak}`, 40, 68);
  const body = [
    [{ content: 'PENDAPATAN (SETORAN)', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [234, 244, 251] } }],
    ['Setoran travel', rp(lr.travel)],
    ['Setoran rental', rp(lr.rental)],
    [{ content: 'Total pendapatan', styles: { fontStyle: 'bold' } }, { content: rp(lr.pendapatan), styles: { fontStyle: 'bold' } }],
    [{ content: 'PENGELUARAN', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [253, 236, 234] } }],
    ...Object.entries(lr.pengeluaranByKat).map(([k, v]) => [k, rp(v)]),
    [{ content: 'Total pengeluaran', styles: { fontStyle: 'bold' } }, { content: rp(lr.totalPengeluaran), styles: { fontStyle: 'bold' } }],
  ];
  autoTable(doc, {
    startY: 86, head: [['Keterangan', 'Jumlah']], body, theme: 'grid',
    headStyles: { fillColor: navy }, columnStyles: { 1: { halign: 'right' } }, styles: { fontSize: 10 },
  });
  const y = doc.lastAutoTable.finalY + 18;
  const untung = lr.laba >= 0;
  doc.setFillColor(...(untung ? [39, 174, 96] : [231, 76, 60])).rect(40, y, 515, 30, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(255)
    .text(untung ? 'LABA BERSIH' : 'RUGI BERSIH', 50, y + 20)
    .text(rp(lr.laba), 545, y + 20, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(150)
    .text('Dokumen ini dibuat otomatis oleh aplikasi Hamco Trans.', 40, y + 50);
  return doc.output('datauristring').split(',')[1];
}

// Laporan bulanan lengkap sebagai PDF (base64).
export function buildMonthPdf(rep, { namaBulan, dicetak }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const navy = [26, 58, 92];
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...navy).text(`HAMCO TRANS — Laporan Bulanan ${namaBulan}`, 40, 50);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90).text(`Dicetak ${dicetak}`, 40, 66);
  const diff = (a, b) => { const d = a - b; return (d >= 0 ? '+' : '−') + rp(Math.abs(d)).slice(3); };
  const t = (head, body, startY) => {
    autoTable(doc, { startY, head: [head], body, theme: 'grid', headStyles: { fillColor: navy }, styles: { fontSize: 9 },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { halign: i === 0 ? 'left' : 'right' }])) });
    return doc.lastAutoTable.finalY + 14;
  };
  let y = t(['Ringkasan', 'Bulan ini', 'Bulan lalu', 'Selisih'], [
    ['Setoran', rp(rep.lr.pendapatan), rp(rep.prevLr.pendapatan), diff(rep.lr.pendapatan, rep.prevLr.pendapatan)],
    ['Pengeluaran', rp(rep.lr.totalPengeluaran), rp(rep.prevLr.totalPengeluaran), diff(rep.lr.totalPengeluaran, rep.prevLr.totalPengeluaran)],
    ['Laba bersih', rp(rep.lr.laba), rp(rep.prevLr.laba), diff(rep.lr.laba, rep.prevLr.laba)],
  ], 80);
  y = t(['Operasional', 'Jumlah'], [['Trip travel', String(rep.trips)], ['Penumpang', String(rep.pnp)], ['Hari rental', String(rep.hariRental)], ['Pesanan batal', String(rep.batal)]], y);
  y = t(['Supir', 'Setoran', 'Penumpang', 'Hari rental', 'Fee', 'Kasbon', 'Gaji dibayar'],
    Object.entries(rep.perDriver).map(([n, d]) => [n, rp(d.setoran), String(d.pnp), String(d.hari), rp(d.fee), rp(d.kasbon), rp(d.gaji)]), y);
  y = t(['Pengeluaran per kategori', 'Jumlah'], Object.entries(rep.lr.pengeluaranByKat).map(([k, v]) => [k, rp(v)]).concat([['Total', rp(rep.lr.totalPengeluaran)]]), y);
  t(['Tanggal', 'Setoran', 'Pengeluaran', 'Saldo'], rep.daily.map((d) => [tgl(d.tgl), rp(d.setoran), rp(d.pengeluaran), rp(d.saldo)]), y);
  return doc.output('datauristring').split(',')[1];
}

const CAR_NAMA = { hiace: 'Hiace', hyundai: 'Hyundai' };
const RUTE_SINGKAT = { 'Lubuk Sikaping - Padang': 'Lubuk Sikaping > Padang', 'Padang - Lubuk Sikaping': 'Padang > Lubuk Sikaping' };
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const statusTxt = (st) => (st === 'Selesai' ? 'Selesai' : 'Belum selesai');
const NAVY = [26, 58, 92];

function header(doc, title, sub) {
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...NAVY).text(title, 40, 50);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90).text(sub, 40, 66);
}
function footer(doc, y) {
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(150).text('Dokumen ini dibuat otomatis oleh aplikasi Hamco Trans.', 40, y);
}

// Laporan trip satu supir dalam satu bulan (base64).
export function buildTripPdf(rep, { driver, namaBulan, dicetak }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  header(doc, 'HAMCO TRANS - Laporan Trip Supir', `Supir: ${driver} · Periode ${namaBulan} · Dicetak ${dicetak}`);
  const t = (head, body, startY, empty) => {
    autoTable(doc, { startY, head: [head], body: body.length ? body : [[{ content: empty, colSpan: head.length, styles: { halign: 'center', textColor: 120 } }]],
      theme: 'grid', headStyles: { fillColor: NAVY }, styles: { fontSize: 9 } });
    return doc.lastAutoTable.finalY + 16;
  };
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...NAVY).text('Travel', 40, 90);
  let y = t(['Tanggal', 'Jam', 'Rute', 'Mobil', 'Penumpang', 'Status'],
    rep.trips.map((x) => [tgl(x.tgl), x.jadwal.split(' ')[0], RUTE_SINGKAT[x.rute] || x.rute, CAR_NAMA[x.armada] || x.armada, String(x.pnp), statusTxt(x.status)]), 96, 'Tidak ada trip.');
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...NAVY).text('Rental', 40, y);
  y = t(['Mulai', 'Selesai', 'Tujuan', 'Mobil', 'Hari', 'Status'],
    rep.rentals.map((r) => [tgl(r.mulai), tgl(r.selesai), r.tujuan, CAR_NAMA[r.armada] || r.armada, String(r.hari), statusTxt(r.status)]), y + 6, 'Tidak ada rental.');
  autoTable(doc, { startY: y, head: [['Total', '']], theme: 'grid', headStyles: { fillColor: NAVY }, styles: { fontSize: 10 }, columnStyles: { 1: { halign: 'right' } },
    body: [['Trip travel', `${rep.totalTrip} trip, ${rep.totalPnp} penumpang`], ['Rental', `${rep.totalHari} hari`],
      [{ content: 'Fee (yang sudah selesai)', styles: { fontStyle: 'bold' } }, { content: rp(rep.fee), styles: { fontStyle: 'bold' } }]] });
  y = doc.lastAutoTable.finalY + 20;
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90).text('Mohon dicek. Kalau ada yang tidak sesuai, kabari admin.', 40, y);
  footer(doc, y + 18);
  return doc.output('datauristring').split(',')[1];
}

// Slip gaji supir (base64).
export function buildSlipPdf(g, { dicetak }) {
  const s = g.slip, [yy, mm] = (g.periode || g.tgl.slice(0, 7)).split('-');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  header(doc, 'HAMCO TRANS - SLIP GAJI', `Supir: ${g.driver} · Periode ${BULAN_ID[+mm - 1]} ${yy} · Dibayar ${tgl(g.tgl)} · Dicetak ${dicetak}`);
  const bold = (c) => ({ content: c, styles: { fontStyle: 'bold' } });
  autoTable(doc, { startY: 86, head: [['Pendapatan', 'Jumlah']], theme: 'grid', headStyles: { fillColor: NAVY }, styles: { fontSize: 10 }, columnStyles: { 1: { halign: 'right' } },
    body: [['Gaji pokok', rp(s.pokok)], [`Fee travel (${s.pnp} penumpang, ${s.trips} trip)`, rp(s.feeTravel)],
      [`Fee rental (${s.hari} hari, ${s.rentals} rental)`, rp(s.feeRental)], [bold('Total pendapatan'), bold(rp(s.pendapatan))]] });
  autoTable(doc, { startY: doc.lastAutoTable.finalY + 14, head: [['Potongan', 'Jumlah']], theme: 'grid', headStyles: { fillColor: [192, 57, 43] }, styles: { fontSize: 10 }, columnStyles: { 1: { halign: 'right' } },
    body: [['BPJS', rp(s.bpjs)], ['Angsuran bank', rp(s.angsuran)], ['Potongan lain', rp(s.potongan)], ['Kasbon', rp(s.kasbon)],
      ...(s.kasbonList || []).map((k) => [`   - ${tgl(k.tgl)} ${k.ket}`, rp(k.jumlah)]), [bold('Total potongan'), bold(rp(s.totalPotongan))]] });
  const y = doc.lastAutoTable.finalY + 18;
  doc.setFillColor(39, 174, 96).rect(40, y, 515, 32, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(255).text('GAJI BERSIH DIBAYAR', 50, y + 21).text(rp(s.bersih), 545, y + 21, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(60).text('Terima kasih atas kerja kerasnya.', 40, y + 60).text('Admin Hamco Trans', 40, y + 76);
  footer(doc, y + 100);
  return doc.output('datauristring').split(',')[1];
}
