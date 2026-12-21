// Bantuan kecil untuk tampilan: escape teks, toast, lembar bawah (bottom sheet), konfirmasi.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastTimer;
export function toast(msg, kind = 'error') {
  let el = document.getElementById('toast');
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'toast', role: 'status' });
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), 3500);
}

export function closeSheet() {
  document.getElementById('sheet')?.remove();
}

// Membuka lembar bawah. `bind(root)` memasang event pada isinya.
export function openSheet(html, bind) {
  closeSheet();
  const wrap = document.createElement('div');
  wrap.id = 'sheet';
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeSheet(); });
  document.body.appendChild(wrap);
  bind?.(wrap.querySelector('.sheet'));
  wrap.querySelector('input, select')?.focus();
}

export function confirmSheet(text, okLabel, onOk, danger = true) {
  openSheet(
    `<p class="sheet-text">${esc(text)}</p>
     <div class="row-btns"><button class="btn" data-no>Tidak</button>
     <button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel)}</button></div>`,
    (root) => {
      root.querySelector('[data-no]').onclick = closeSheet;
      root.querySelector('[data-yes]').onclick = () => { closeSheet(); onOk(); };
    },
  );
}
