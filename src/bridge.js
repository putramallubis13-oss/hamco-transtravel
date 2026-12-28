// Jembatan antara aplikasi (public/legacy/app.js) dan fitur HP: penyimpanan, cadangan, berbagi, WhatsApp.
import './legacy/style.css';
import './legacy/icons.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import * as calc from './legacy/calc.js';
import { ticketText, manifestText, slipText, tripReportText, memberMessage, memberCardText } from './legacy/texts.js';
import { buildLrPdf, buildMonthPdf, buildTripPdf, buildSlipPdf } from './legacy/pdf.js';
import { normalizePhone, formatDateId } from './domain/text.js';
import { shouldAutoBackup, isShareReminderDue } from './domain/backup.js';
import { loadStateWithStatus, saveState } from './platform/persist.js';
import { openWhatsApp, shareText, writeAutoBackup, shareBackup, shareFile, sharePdf, ensureStoragePermission } from './platform/device.js';

window.HTCalc = { ...calc, ticketText, manifestText, slipText, tripReportText, memberMessage, memberCardText, normalizePhone, formatDateId };

window.HTStore = {
  isNative: Capacitor.isNativePlatform(),
  async load() {
    try {
      const { state, corrupt } = await loadStateWithStatus();
      return { data: state, corrupt };
    } catch {
      return { data: calc.emptyData(), corrupt: true };
    }
  },
  save: (data) => saveState(data),
  // Cadangan mingguan otomatis (hanya di HP). Mengembalikan nama file atau null.
  async autoBackupIfDue(data) {
    if (!Capacitor.isNativePlatform() || !shouldAutoBackup(data)) return null;
    if (!(await ensureStoragePermission())) throw new Error('Izin penyimpanan ditolak.');
    return writeAutoBackup(data);
  },
  async backupNow(data) {
    if (!(await ensureStoragePermission())) throw new Error('Izin penyimpanan ditolak.');
    return writeAutoBackup(data);
  },
  shareBackup: (data) => shareBackup(data),
  parseBackup: (text) => calc.parseBackup(text),
  shareReminderDue: (meta) => isShareReminderDue(meta),
  shareFile,
  sharePdf: (name, lr, meta) => sharePdf(name, buildLrPdf(lr, meta)),
  shareMonthPdf: (name, rep, meta) => sharePdf(name, buildMonthPdf(rep, meta), 'Laporan Bulanan Hamco Trans'),
  shareTripPdf: (name, rep, meta) => sharePdf(name, buildTripPdf(rep, meta), 'Laporan Trip Supir Hamco Trans'),
  shareSlipPdf: (name, g, meta) => sharePdf(name, buildSlipPdf(g, meta), 'Slip Gaji Hamco Trans'),
  openWhatsApp,
  shareText,
  exitApp: () => (Capacitor.isNativePlatform() ? App.exitApp() : undefined),
};

// Tombol Kembali Android: diatur aplikasi (tutup jendela → Beranda → tanya keluar).
if (Capacitor.isNativePlatform()) App.addListener('backButton', () => window.htBack && window.htBack());

window.dispatchEvent(new Event('ht-ready'));
