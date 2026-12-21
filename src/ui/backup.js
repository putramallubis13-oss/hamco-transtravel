// Layar cadangan: buat, bagikan, pulihkan.
import { parseBackup } from '../domain/backup.js';
import { message } from '../domain/messages.js';
import { writeAutoBackup, shareBackup, ensureStoragePermission } from '../platform/device.js';
import { esc, toast, confirmSheet } from './dom.js';

function when(iso) {
  if (!iso) return 'belum pernah';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export async function runAutoBackup(app, now = new Date()) {
  if (!(await ensureStoragePermission())) throw new Error('Izin penyimpanan ditolak.');
  const name = await writeAutoBackup(app.state, now);
  app.setMeta({ lastAutoBackup: now.toISOString() });
  return name;
}

export function renderBackup(app, root) {
  const m = app.state.meta;
  root.innerHTML = `
    <header class="top"><a class="icon-btn" href="#/" aria-label="Kembali">←</a><h1>Cadangan data</h1></header>
    <div class="card pad">
      <p>Cadangan otomatis dibuat setiap minggu ke folder <b>Documents/HamcoTrans</b> di HP.</p>
      <p class="sub">Cadangan terakhir: <b>${esc(when(m.lastAutoBackup))}</b><br>
      Terakhir dikirim ke luar HP: <b>${esc(when(m.lastShareBackup))}</b></p>
      <button class="btn primary block" data-now>Buat cadangan sekarang</button>
    </div>
    <div class="card pad">
      <p>Supaya aman kalau HP hilang, kirim cadangan ke WhatsApp atau Google Drive Anda sendiri.</p>
      <button class="btn wa block" data-share>Bagikan cadangan</button>
    </div>
    <div class="card pad">
      <p>Ambil data dari file cadangan. <b>Data di HP ini akan diganti.</b></p>
      <label class="btn block file-btn">Pulihkan dari file<input type="file" hidden data-file></label>
    </div>`;

  root.querySelector('[data-now]').onclick = async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const name = await runAutoBackup(app);
      toast(`Cadangan tersimpan: ${name}`, 'ok');
    } catch (e) {
      toast(`Gagal membuat cadangan. ${e.message || ''}`);
    } finally {
      btn.disabled = false;
    }
  };
  root.querySelector('[data-share]').onclick = async () => {
    try {
      await shareBackup(app.state);
      app.setMeta({ lastShareBackup: new Date().toISOString() });
    } catch { /* dibatalkan */ }
  };
  root.querySelector('[data-file]').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const r = parseBackup(await file.text());
    if (!r.ok) return toast(message(r.error));
    const n = r.state.bookings.length;
    confirmSheet(`Data di HP ini akan diganti dengan isi cadangan (${n} pesanan). Lanjutkan?`, 'Ya, pulihkan', () => {
      app.replaceState(r.state);
      toast('Data berhasil dipulihkan.', 'ok');
    });
  };
}
