// Simpan/muat seluruh data. Di HP: file di penyimpanan pribadi aplikasi.
// Di browser (versi coba): localStorage.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { emptyState } from '../domain/fleet.js';
import { parseBackup } from '../domain/backup.js';

const FILE = 'state.json';
const TMP = 'state.tmp.json';
const CORRUPT = 'state.corrupt.json';
const LS_KEY = 'hamco-state';

const native = () => Capacitor.isNativePlatform();

// Teks JSON → state yang sudah divalidasi, atau null.
function decode(text) {
  try {
    const r = parseBackup(JSON.stringify({ app: 'hamco-trans', version: 1, state: JSON.parse(text) }));
    return r.ok ? r.state : null;
  } catch {
    return null;
  }
}

export async function loadState() {
  if (!native()) {
    let text = null;
    try { text = localStorage.getItem(LS_KEY); } catch { /* storage tidak tersedia */ }
    return (text && decode(text)) || emptyState();
  }
  const read = async (path) => {
    try {
      return (await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 })).data;
    } catch {
      return null;
    }
  };
  const text = await read(FILE);
  if (text === null) {
    // Aplikasi mungkin tertutup tepat saat menyimpan: pakai file sementara bila utuh.
    const tmp = await read(TMP);
    return (tmp && decode(tmp)) || emptyState();
  }
  const state = decode(text);
  if (state) return state;
  // File rusak: simpan salinannya, jangan dibuang.
  await Filesystem.writeFile({ path: CORRUPT, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
  return emptyState();
}

export async function saveState(state) {
  const text = JSON.stringify(state);
  if (!native()) {
    localStorage.setItem(LS_KEY, text);
    return;
  }
  await Filesystem.writeFile({ path: TMP, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
  const move = () => Filesystem.rename({ from: TMP, to: FILE, directory: Directory.Data, toDirectory: Directory.Data });
  try {
    await move();
  } catch {
    // Sebagian versi Android menolak menimpa file: hapus dulu, lalu pindahkan.
    await Filesystem.deleteFile({ path: FILE, directory: Directory.Data }).catch(() => {});
    await move();
  }
}
