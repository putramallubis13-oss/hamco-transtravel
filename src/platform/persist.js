// Simpan/muat seluruh data. Di HP: file di penyimpanan pribadi aplikasi.
// Di browser (versi coba): localStorage.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { emptyState } from '../domain/fleet.js';
import { parseBackup } from '../domain/backup.js';

const FILE = 'state.json';
const TMP = 'state.tmp.json';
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

async function read(path) {
  try {
    return (await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 })).data;
  } catch {
    return null;
  }
}

// Mengembalikan { state, corrupt }. corrupt = true bila data di HP rusak dan tidak bisa dipakai.
export async function loadStateWithStatus() {
  if (!native()) {
    let text = null;
    try { text = localStorage.getItem(LS_KEY); } catch { /* storage tidak tersedia */ }
    if (!text) return { state: emptyState(), corrupt: false };
    const s = decode(text);
    return s ? { state: s, corrupt: false } : { state: emptyState(), corrupt: true };
  }
  const text = await read(FILE);
  const state = text === null ? null : decode(text);
  if (state) return { state, corrupt: false };
  // state.json hilang atau rusak: pakai file sementara bila utuh
  // (aplikasi mungkin tertutup tepat saat menyimpan).
  const tmp = await read(TMP);
  const fromTmp = tmp && decode(tmp);
  if (fromTmp) return { state: fromTmp, corrupt: false };
  if (text === null) return { state: emptyState(), corrupt: false }; // belum pernah disimpan
  // File rusak: simpan salinannya (nama unik), jangan dibuang.
  try {
    await Filesystem.writeFile({ path: `state.corrupt-${Date.now()}.json`, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
  } catch { /* tetap lanjut */ }
  return { state: emptyState(), corrupt: true };
}

export async function loadState() {
  return (await loadStateWithStatus()).state;
}

async function writeNow(state) {
  const text = JSON.stringify(state);
  if (!native()) {
    localStorage.setItem(LS_KEY, text);
    return;
  }
  await Filesystem.writeFile({ path: TMP, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
  const move = () => Filesystem.rename({ from: TMP, to: FILE, directory: Directory.Data, toDirectory: Directory.Data });
  try {
    await move();
  } catch (err) {
    // Sebagian versi Android menolak menimpa file. Hapus state.json hanya bila file sementara masih ada.
    if ((await read(TMP)) === null) throw err;
    await Filesystem.deleteFile({ path: FILE, directory: Directory.Data }).catch(() => {});
    await move();
  }
}

// Penyimpanan dijalankan satu per satu, supaya dua simpanan tidak saling menimpa.
let queue = Promise.resolve();
export function saveState(state) {
  const run = queue.then(() => writeNow(state), () => writeNow(state));
  queue = run.catch(() => {});
  return run;
}
