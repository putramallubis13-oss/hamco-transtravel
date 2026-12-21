// Fitur HP: WhatsApp, bagikan, file cadangan. Di browser memakai pengganti sederhana.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AppLauncher } from '@capacitor/app-launcher';
import { toWaNumber } from '../domain/text.js';
import { serializeBackup, backupFileName, filesToPrune } from '../domain/backup.js';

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

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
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
