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
