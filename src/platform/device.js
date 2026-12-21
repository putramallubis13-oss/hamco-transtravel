// Fitur HP: WhatsApp, bagikan, file cadangan. Di browser memakai pengganti sederhana.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AppLauncher } from '@capacitor/app-launcher';
import { toWaNumber } from '../domain/text.js';
import { backupFileName, filesToPrune } from '../domain/backup.js';
import { serializeBackup } from '../legacy/calc.js';

const native = () => Capacitor.isNativePlatform();
const BACKUP_DIR = 'HamcoTrans';

export async function openWhatsApp(phone08, text) {
  const phone = toWaNumber(phone08);
  const msg = encodeURIComponent(text);
  if (native()) {
    let res;
    try {
      res = await AppLauncher.openUrl({ url: `whatsapp://send?phone=${phone}&text=${msg}` });
    } catch {
      res = null;
    }
    if (!res?.completed) throw new Error('WhatsApp tidak bisa dibuka. Pastikan WhatsApp terpasang di HP ini.');
    return;
  }
  window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
}

export async function shareText(text, title = 'Hamco Trans') {
  if (native()) {
    await Share.share({ title, text, dialogTitle: title });
    return;
  }
  if (navigator.share) {
    await navigator.share({ title, text });
    return;
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

function download(name, text, mime = 'application/json') {
  const url = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Cadangan ke folder Documents/HamcoTrans (tetap ada walau aplikasi dihapus).
export async function writeAutoBackup(state, now = new Date()) {
  const text = serializeBackup(state, now);
  let name = backupFileName(now);
  if (!native()) {
    download(name, text);
    return name;
  }
  const write = (n) => Filesystem.writeFile({
    path: `${BACKUP_DIR}/${n}`, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true,
  });
  try {
    await write(name);
  } catch {
    // File dengan nama sama mungkin dibuat oleh pemasangan lama dan tidak bisa ditimpa.
    name = name.replace('.json', `-${now.getHours()}${now.getMinutes()}${now.getSeconds()}.json`);
    await write(name);
  }
  try {
    const { files } = await Filesystem.readdir({ path: BACKUP_DIR, directory: Directory.Documents });
    for (const old of filesToPrune(files.map((f) => f.name))) {
      await Filesystem.deleteFile({ path: `${BACKUP_DIR}/${old}`, directory: Directory.Documents }).catch(() => {});
    }
  } catch { /* gagal merapikan bukan masalah besar */ }
  return name;
}

// Kirim file cadangan ke luar HP (WhatsApp, Google Drive, dll.).
export async function shareBackup(state, now = new Date()) {
  const text = serializeBackup(state, now);
  const name = backupFileName(now);
  if (!native()) {
    download(name, text);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: 'Cadangan Hamco Trans', files: [uri], dialogTitle: 'Kirim cadangan ke…' });
}

// Android 10 ke bawah butuh izin penyimpanan untuk folder Documents.
export async function ensureStoragePermission() {
  if (!native()) return true;
  try {
    const st = await Filesystem.checkPermissions();
    if (st.publicStorage === 'granted') return true;
    const req = await Filesystem.requestPermissions();
    return req.publicStorage === 'granted';
  } catch {
    return true;
  }
}

// Simpan file (Excel, dll.) lalu buka menu Bagikan. Di browser: diunduh.
export async function shareFile(name, text, mime = 'application/octet-stream', title = 'Hamco Trans') {
  if (!native()) {
    download(name, text, mime);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title, files: [uri], dialogTitle: title });
}

// PDF dari jsPDF (base64 tanpa awalan data:).
export async function sharePdf(name, base64, title = 'Laporan Hamco Trans') {
  if (!native()) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    download(name, new Blob([bytes], { type: 'application/pdf' }));
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: base64, directory: Directory.Cache });
  await Share.share({ title, files: [uri], dialogTitle: title });
}
