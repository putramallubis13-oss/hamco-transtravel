import './ui/style.css';
import { Capacitor } from '@capacitor/core';
import { emptyState } from './domain/fleet.js';
import { message } from './domain/messages.js';
import { isAutoBackupDue } from './domain/backup.js';
import { loadState, saveState } from './platform/persist.js';
import { route } from './ui/router.js';
import { toast } from './ui/dom.js';
import { runAutoBackup } from './ui/backup.js';

const root = document.getElementById('app');
let state = emptyState();

async function persist() {
  try {
    await saveState(state);
  } catch {
    toast('Gagal menyimpan data! Coba lagi.');
  }
}

function render() {
  route(app, root);
}

const app = {
  get state() { return state; },
  // Terapkan hasil aturan: simpan bila berhasil, tampilkan pesan bila gagal.
  apply(result) {
    if (!result.ok) {
      toast(message(result.error));
      return false;
    }
    state = result.state;
    persist();
    render();
    return true;
  },
  replaceState(next) {
    state = next;
    persist();
    render();
  },
  setMeta(patch) {
    state = { ...state, meta: { ...state.meta, ...patch } };
    persist();
    render();
  },
  go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  },
};

window.addEventListener('hashchange', () => {
  document.getElementById('sheet')?.remove();
  render();
  window.scrollTo(0, 0);
});

(async () => {
  state = await loadState();
  render();
  // Cadangan otomatis mingguan hanya di HP (versi coba di browser tidak mengunduh file sendiri).
  if (Capacitor.isNativePlatform() && isAutoBackupDue(state.meta)) {
    try {
      await runAutoBackup(app);
    } catch {
      toast('Cadangan otomatis gagal. Buka menu 💾 untuk mencoba lagi.');
    }
  }
})();
