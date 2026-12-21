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
