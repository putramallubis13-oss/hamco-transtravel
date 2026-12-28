/* Hamco Trans — versi offline. Diubah dari hamco_trans_utama.html milik pemilik:
   data disimpan di HP (HTStore), semua perhitungan uang lewat HTCalc (teruji). */
'use strict';
var DATA = null;            // seluruh data (lihat src/legacy/calc.js emptyData)
var C = null, S = null;     // HTCalc, HTStore
var pinVal = '', fStat = '', curArm = 'hiace', selS = [], stTipe = 'travel';
var curPeriod = 'bulan', logFilter = 'semua', curLRTab = 'all', rwFilter = 'Selesai';
var corruptAtStart = false;

/* ── HELPERS ── */
function $(id) { return document.getElementById(id); }
function getToday() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fmtRp(n) { n = Math.round(n || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); }
function escH(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function T(m, t) { var e = $('tst'); e.textContent = m; e.style.background = t === 'err' ? '#e74c3c' : '#27ae60'; e.classList.add('show'); clearTimeout(T._t); T._t = setTimeout(function () { e.classList.remove('show'); }, 2800); }
function intVal(id) { return parseInt(($(id) || {}).value, 10) || 0; }
function carName(a) { return C.CARS[a] ? C.CARS[a].nama : a; }
function ini(drv) { return drv === 'Rahmad' ? 'RD' : 'SK'; }
function avCls(drv) { return drv === 'Rahmad' ? 'av-b' : 'av-g'; }
function nextId(prefix, arr) {
  var n = 0; arr.forEach(function (x) { var m = String(x.id || '').match(new RegExp('^' + prefix + '-(\\d+)$')); if (m) n = Math.max(n, +m[1]); });
  return prefix + '-' + String(n + 1).padStart(3, '0');
}
function nextPesananId() {
  var t = getToday(), tag = 'HT-' + t.slice(8, 10) + t.slice(5, 7) + t.slice(2, 4) + '-', n = 0;
  DATA.pesanan.forEach(function (p) { if (p.id.indexOf(tag) === 0) n = Math.max(n, parseInt(p.id.slice(tag.length), 10) || 0); });
  return tag + String(n + 1).padStart(3, '0');
}
function setSS(ok, msg) { var e = $('sync-status'); e.className = 'sync-badge ' + (ok ? 'ok' : 'error'); e.innerHTML = '<i class="ti ' + (ok ? 'ti-device-mobile' : 'ti-alert-triangle') + '" style="font-size:10px"></i>' + escH(msg); }
function persist() {
  if (corruptAtStart) { setSS(false, 'Data rusak'); return Promise.resolve(); } // jangan timpa data rusak sebelum dipulihkan
  return S.save(DATA).then(function () { setSS(true, 'Tersimpan'); }, function () { setSS(false, 'Gagal simpan'); T('Gagal menyimpan data! Coba lagi.', 'err'); });
}
function addLog(tipe, aksi, det, color) {
  DATA.logs.unshift({ tipe: tipe, aksi: aksi, det: det || '', color: color || '#6b7a99', waktu: new Date().toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) });
  if (DATA.logs.length > 300) DATA.logs.length = 300;
}
function lockedOn(tgl) { return C.isMonthLocked(DATA, tgl); }
function lockMsg(tgl) { T('Bulan ' + namaPeriode(String(tgl).slice(0, 7)) + ' sudah dikunci. Buka kunci di Laporan → Bulanan.', 'err'); }
function cpTxt(t) { try { navigator.clipboard.writeText(t).then(function () { T('Tersalin: ' + t); }, function () { T(t); }); } catch (e) { T(t); } }
function confirmM(title, text, okLabel, onOk) {
  $('m-title').textContent = title; $('m-sub').textContent = '';
  $('m-body').innerHTML = '<div style="font-size:12px;margin-bottom:12px">' + escH(text) + '</div><div style="display:flex;gap:7px"><button class="btn-pr" style="background:#ccc;color:#333" onclick="closeM()">Tidak</button><button class="btn-dn" style="margin-top:3px" id="m-ok">' + escH(okLabel) + '</button></div>';
  $('m-ok').onclick = function () { closeM(); onOk(); };
  $('mov').classList.remove('h');
}
function closeM() { $('mov').classList.add('h'); }

/* ── START ── */
function boot() {
  if (DATA || !window.HTStore) return;
  C = window.HTCalc; S = window.HTStore;
  S.load().then(function (r) {
    DATA = r.data; corruptAtStart = r.corrupt;
    var t = getToday();
    ['f-tgl', 'st-tgl', 'b-tgl', 'r-mul', 'r-sel'].forEach(function (id) { $(id).value = t; });
    $('rek-bln').value = t.slice(0, 7); $('gaji-bln').value = t.slice(0, 7);
    $('pin-hint').textContent = DATA.settings.pin === '1234' ? 'PIN awal: 1234' : '';
    $('bln-pick').value = t.slice(0, 7); swArm('hiace'); renderSetorForm(); cekKonflikR();
  });
}
window.addEventListener('ht-ready', boot);
if (window.HTStore) boot();

/* ── PIN & SESI ── */
function pinI(d) { if (!DATA || pinVal.length >= 4) return; pinVal += d; updDots(); if (pinVal.length === 4) setTimeout(checkPin, 150); }
function pinD() { pinVal = pinVal.slice(0, -1); updDots(); }
function updDots() { for (var i = 0; i < 4; i++) $('d' + i).className = 'pin-dot' + (i < pinVal.length ? ' filled' : ''); }
function checkPin() {
  if (pinVal === DATA.settings.pin) {
    $('pin-screen').classList.add('h'); pinVal = ''; updDots();
    addLog('sistem', 'Login berhasil', '', '#27ae60'); persist();
    startSession(); renderAll();
    if (corruptAtStart) {
      SW('kontrol'); renderCorrupt();
      T('Data di HP ini rusak dan tidak bisa dibaca. Pulihkan dari file cadangan terakhir.', 'err');
      return;
    }
    S.autoBackupIfDue(DATA).then(function (name) {
      if (name) { DATA.meta.lastAutoBackup = new Date().toISOString(); persist(); renderBackupInfo(); }
    }, function () { T('Cadangan otomatis gagal. Buka Kontrol untuk mencoba lagi.', 'err'); });
  } else {
    $('pin-err').textContent = 'PIN salah.'; pinVal = ''; updDots();
    setTimeout(function () { $('pin-err').textContent = ''; }, 2000);
  }
}
var sessionTimer = null, sessionLeft = 1800;
function startSession() {
  sessionLeft = 1800; $('session-bar').style.display = 'flex'; $('session-bar').style.background = 'var(--warn)';
  clearInterval(sessionTimer);
  sessionTimer = setInterval(function () {
    sessionLeft--;
    var m = Math.floor(sessionLeft / 60), s = sessionLeft % 60;
    $('session-timer').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    if (sessionLeft <= 300) $('session-bar').style.background = 'var(--dn)';
    if (sessionLeft <= 0) { logout(); T('Sesi habis - silakan login kembali', 'err'); }
  }, 1000);
}
function resetSession() { sessionLeft = 1800; $('session-bar').style.background = 'var(--warn)'; T('Sesi diperpanjang 30 menit'); }
['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { if (sessionLeft > 0 && sessionLeft < 1800) sessionLeft = Math.min(1800, sessionLeft + 30); }, true); });
function logout() { clearInterval(sessionTimer); $('session-bar').style.display = 'none'; closeM(); $('pin-screen').classList.remove('h'); pinVal = ''; updDots(); }
function gantiPin() {
  var l = $('pin-lama').value, b = $('pin-baru').value, k = $('pin-konfirm').value;
  if (l !== DATA.settings.pin) { T('PIN lama salah', 'err'); return; }
  if (!/^\d{4}$/.test(b)) { T('PIN harus 4 angka', 'err'); return; }
  if (b !== k) { T('Konfirmasi tidak cocok', 'err'); return; }
  DATA.settings.pin = b; ['pin-lama', 'pin-baru', 'pin-konfirm'].forEach(function (x) { $(x).value = ''; });
  addLog('sistem', 'PIN diubah', '', '#e8a020'); persist(); T('PIN berhasil diubah!');
}

/* ── NAVIGASI ── */
function SW(name) {
  document.querySelectorAll('.pg').forEach(function (p) { p.classList.remove('active'); });
  document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.pg === name); });
  $('pg-' + name).classList.add('active');
  window.scrollTo(0, 0);
  if (name === 'dashboard') renderDash();
  if (name === 'pesanan') renderP();
  if (name === 'tambah') { selS = []; onTripChange(); cekKonflikR(); }
  if (name === 'setoran') { renderSetorForm(); renderRekon(); }
  if (name === 'laporan') { renderLaporan(); if ($('lap-view-lr').style.display !== 'none') renderLR(); if ($('lap-view-bln').style.display !== 'none') renderBulanan(); }
  if (name === 'gaji') renderGaji();
  if (name === 'member') renderMember();
  if (name === 'riwayat') swRwUtama('pesanan', $('rwt-pes'));
  if (name === 'kontrol') renderKontrol();
}
function renderAll() { renderDash(); renderP(); renderRekon(); renderLaporan(); renderGaji(); renderKontrol(); }
$('mov').addEventListener('click', function (e) { if (e.target === this) closeM(); });

/* ── TAMBAH: TRAVEL ── */
function swType(t) { var isT = t === 'travel'; $('f-travel').style.display = isT ? 'block' : 'none'; $('f-rental').style.display = isT ? 'none' : 'block'; $('tb-tv').className = 'tbtn' + (isT ? ' active' : ''); $('tb-rt').className = 'tbtn' + (!isT ? ' active' : ''); }
function curTrip() { return { tgl: $('f-tgl').value, rute: $('f-rute').value, jadwal: $('f-jadwal').value, armada: curArm }; }
function swArm(a) {
  curArm = a; selS = [];
  $('at-hiace').className = 'atab' + (a === 'hiace' ? ' active' : '');
  $('at-hyundai').className = 'atab' + (a === 'hyundai' ? ' active' : '');
  var td = DATA ? C.tripDriver(DATA, curTrip()) : null;
  $('f-drv').value = td || C.CARS[a].supirAwal;
  onTripChange();
}
function onTripChange() {
  if (!DATA) return;
  var trip = curTrip(), td = C.tripDriver(DATA, trip);
  var drvSel = $('f-drv');
  if (td) { drvSel.value = td; drvSel.disabled = true; } else drvSel.disabled = false;
  ['hiace', 'hyundai'].forEach(function (a) {
    var d = C.tripDriver(DATA, { tgl: trip.tgl, rute: trip.rute, jadwal: trip.jadwal, armada: a });
    var n = C.bookedSeats(DATA, { tgl: trip.tgl, rute: trip.rute, jadwal: trip.jadwal, armada: a }).length;
    $('at-' + a + '-sub').textContent = (d || 'Belum ada supir') + ' · ' + n + '/' + C.CARS[a].kursi + ' terisi';
  });
  var bk = C.bookedSeats(DATA, trip);
  selS = selS.filter(function (s) { return bk.indexOf(s) === -1; });
  $('sp-title').textContent = carName(curArm) + ' - ' + drvSel.value;
  redrawFS(); cekKonflik();
}
var CONFLICT_MSG = {
  CAR_BUSY: 'Mobil ini sudah dipakai trip arah sebaliknya di jam yang sama.',
  DRIVER_BUSY: 'Supir ini sudah bertugas di trip lain di jam yang sama.',
  DRIVER_TRIP: 'Trip ini sudah punya supir lain.',
  RENTAL_ACTIVE: 'Mobil atau supir ini sedang rental di tanggal ini.',
};
function cekKonflik() {
  var t = curTrip(); t.driver = $('f-drv').value;
  var box = $('conflict-box'), btn = $('btn-simpan');
  if (!t.tgl) { box.className = 'conflict-box'; btn.disabled = false; btn.style.opacity = '1'; return; }
  var code = C.travelConflict(DATA, t);
  var sisa = C.CARS[curArm].kursi - C.bookedSeats(DATA, t).length;
  if (code || sisa <= 0) {
    $('conflict-msg').textContent = code ? CONFLICT_MSG[code] : 'Semua kursi ' + carName(curArm) + ' sudah penuh untuk trip ini.';
    box.className = 'conflict-box show'; btn.disabled = true; btn.style.opacity = '0.5';
  } else if (sisa < C.CARS[curArm].kursi) {
    $('conflict-msg').textContent = 'Info: sisa ' + sisa + ' kursi kosong di trip ini.';
    box.className = 'conflict-box info'; btn.disabled = false; btn.style.opacity = '1';
  } else { box.className = 'conflict-box'; btn.disabled = false; btn.style.opacity = '1'; }
}
function drawSeats(gId, armada, bk, sel, onT) {
  var g = $(gId); g.innerHTML = '';
  C.CARS[armada].rows.forEach(function (row, i) {
    var r = document.createElement('div'); r.className = 'srow';
    row.forEach(function (num) {
      var e = document.createElement('div'), b = bk.indexOf(num) !== -1, s = sel.indexOf(num) !== -1;
      e.className = 's' + (s ? ' sel' : b ? ' bkd' : ''); e.textContent = num; e.dataset.seat = num;
      if (!b) e.addEventListener('click', function () { onT(num); });
      r.appendChild(e);
    });
    if (i === 0) { var gap = document.createElement('div'); gap.className = 'sgap'; r.appendChild(gap); }
    g.appendChild(r);
  });
}
function togFS(num) { var i = selS.indexOf(num); if (i === -1) selS.push(num); else selS.splice(i, 1); selS.sort(function (a, b) { return a - b; }); redrawFS(); }
function redrawFS() {
  drawSeats('sg', curArm, C.bookedSeats(DATA, curTrip()), selS, togFS);
  var n = selS.length; $('sp-cnt').textContent = n + ' dipilih';
  $('ssel').style.display = n ? 'flex' : 'none';
  if (n) { $('ssel-t').textContent = 'Kursi ' + selS.join(', '); $('ssel-c').textContent = n; }
}
function simpan(force) {
  var nama = $('f-nama').value.trim(), t = curTrip(), drv = $('f-drv').value;
  if (!nama || !t.tgl || !selS.length) { T('Isi nama, tanggal, dan pilih kursi', 'err'); return; }
  var hpRaw = $('f-hp').value.trim(), hp = hpRaw ? C.normalizePhone(hpRaw) : '';
  if (hpRaw && !hp) { T('Nomor HP tidak valid. Contoh: 081234567890', 'err'); return; }
  t.driver = drv;
  var code = C.travelConflict(DATA, t);
  if (code) { T(CONFLICT_MSG[code], 'err'); return; }
  var bk = C.bookedSeats(DATA, t), bentrok = selS.filter(function (s) { return bk.indexOf(s) !== -1; });
  if (bentrok.length) { T('Kursi ' + bentrok.join(', ') + ' sudah terisi', 'err'); return; }
  var dup = force === true ? null : C.findDuplicate(DATA, t, nama, hp);
  if (dup) {
    confirmM('Pesanan dobel?', dup.nama + (dup.hp ? ' / ' + dup.hp : '') + ' sudah ada di trip ini (kursi ' + dup.seats.join(', ') + '). Tetap simpan?', 'Ya, simpan', function () { simpan(true); });
    return;
  }
  var diskon = hp ? C.memberDiscountSeats(DATA, hp, selS) : []; // otomatis, tidak bisa ditumpuk
  var id = nextPesananId();
  var p = { id: id, tipe: 'travel', nama: nama, hp: hp, rute: t.rute, armada: curArm, driver: drv, tgl: t.tgl, jadwal: t.jadwal, seats: selS.slice(), pnp: selS.length, diskonSeats: diskon, created_at: new Date().toISOString(), catatan: $('f-cat').value.trim(), status: 'Menunggu', histori: [{ waktu: new Date().toLocaleString('id-ID'), aksi: 'Dibuat' }] };
  DATA.pesanan.unshift(p); addLog('pesanan', 'Pesanan baru ' + id, nama + ' · kursi ' + p.seats.join(', '), '#2980b9'); persist();
  selS = []; ['f-nama', 'f-hp', 'f-cat'].forEach(function (x) { $(x).value = ''; }); memberHint();
  onTripChange(); renderDash();
  showSaved(p);
}
function showSaved(p) {
  $('m-title').textContent = 'Pesanan tersimpan'; $('m-sub').textContent = p.id;
  var memS = p.hp ? C.memberByHp(DATA, p.hp) : null;
  $('m-body').innerHTML = (memS ? '<div class="pill" style="background:#f3e8ff;color:#6b21a8;margin-bottom:6px">Member ' + escH(memS.id) + '</div>' : '') +
    ((p.diskonSeats || []).length ? '<div style="font-size:11px;color:#6b21a8;font-weight:700;margin-bottom:6px">HARGA MEMBER Rp 50.000: kursi ' + p.diskonSeats.join(', ') + '</div>' : '') +
    '<div style="font-size:12px;margin-bottom:10px"><b>' + escH(p.nama) + '</b> · ' + (p.tipe === 'travel' ? 'Kursi ' + p.seats.join(', ') + ' · ' + escH(p.tgl) + ' ' + escH(p.jadwal) : escH(p.mulai) + ' → ' + escH(p.selesai)) + '</div>' +
    (p.tipe === 'travel' && p.hp ? '<button class="btn-pr wa-btn" onclick="sendTicket(\'' + p.id + '\')"><i class="ti ti-brand-whatsapp"></i> Kirim tiket WA</button>' : '') +
    '<button class="btn-pr" style="background:#eee;color:#333;margin-top:6px" onclick="closeM()">Tutup</button>';
  $('mov').classList.remove('h');
}
function sendTicket(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; });
  if (!p || !p.hp) { T('Pesanan ini tidak punya nomor HP', 'err'); return; }
  S.openWhatsApp(p.hp, C.ticketText(p)).catch(function (e) { T(e.message || 'Tidak bisa membuka WhatsApp', 'err'); });
}

/* ── TAMBAH: RENTAL ── */
function onRentalArm() { $('r-drv').value = C.CARS[$('r-arm').value].supirAwal; cekKonflikR(); }
function cekKonflikR() {
  if (!DATA) return;
  var mul = $('r-mul').value, sel = $('r-sel').value || mul, box = $('conflict-box-r'), btn = $('btn-simpan-r');
  if (!mul) { box.className = 'conflict-box'; btn.disabled = false; btn.style.opacity = '1'; return; }
  if (sel < mul) { $('conflict-msg-r').textContent = 'Tanggal selesai sebelum tanggal mulai.'; box.className = 'conflict-box show'; btn.disabled = true; btn.style.opacity = '0.5'; return; }
  var ids = C.rentalConflict(DATA, { armada: $('r-arm').value, driver: $('r-drv').value, mulai: mul, selesai: sel });
  if (ids.length) {
    $('conflict-msg-r').textContent = 'Tidak bisa — mobil atau supir masih ada pesanan aktif: ' + ids.join(', ');
    box.className = 'conflict-box show'; btn.disabled = true; btn.style.opacity = '0.5';
  } else {
    $('conflict-msg-r').textContent = 'Durasi ' + C.rentalDays(mul, sel) + ' hari · fee supir ' + fmtRp(C.FEE_RT * C.rentalDays(mul, sel));
    box.className = 'conflict-box info'; btn.disabled = false; btn.style.opacity = '1';
  }
}
function simpanR() {
  var nama = $('r-nama').value.trim(), mul = $('r-mul').value, sel = $('r-sel').value, tujuan = $('r-rute').value.trim();
  if (!nama || !mul || !sel || !tujuan) { T('Isi nama, tanggal, dan tujuan', 'err'); return; }
  if ($('btn-simpan-r').disabled) { T('Ada bentrok jadwal', 'err'); return; }
  var hpRaw = $('r-hp').value.trim(), hp = hpRaw ? C.normalizePhone(hpRaw) : '';
  if (hpRaw && !hp) { T('Nomor HP tidak valid. Contoh: 081234567890', 'err'); return; }
  var id = nextPesananId();
  var p = { id: id, tipe: 'rental', nama: nama, hp: hp, rute: tujuan, armada: $('r-arm').value, driver: $('r-drv').value, tgl: mul, mulai: mul, selesai: sel, hari: C.rentalDays(mul, sel), created_at: new Date().toISOString(), catatan: $('r-cat').value.trim(), status: 'Menunggu', histori: [{ waktu: new Date().toLocaleString('id-ID'), aksi: 'Dibuat' }] };
  DATA.pesanan.unshift(p); addLog('pesanan', 'Rental baru ' + id, nama + ' · ' + p.hari + ' hari', '#27ae60'); persist();
  ['r-nama', 'r-hp', 'r-rute', 'r-cat'].forEach(function (x) { $(x).value = ''; });
  cekKonflikR(); renderDash(); showSaved(p);
}

/* ── AUTOCOMPLETE ── */
function getPelanggan() {
  var map = {};
  DATA.pesanan.forEach(function (p) { if (!p.nama) return; var k = p.nama.toLowerCase(); if (!map[k]) map[k] = { nama: p.nama, hp: '', count: 0 }; map[k].count++; if (p.hp) map[k].hp = p.hp; });
  return Object.keys(map).map(function (k) { return map[k]; });
}
function showAC(namaId, hpId, acId) {
  var q = $(namaId).value.trim().toLowerCase(), ac = $(acId);
  if (!q) { ac.style.display = 'none'; return; }
  var list = getPelanggan().filter(function (x) { return x.nama.toLowerCase().indexOf(q) === 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
  if (!list.length) { ac.style.display = 'none'; return; }
  ac.style.display = 'block'; ac.innerHTML = '';
  list.forEach(function (x) {
    var row = document.createElement('div');
    row.style.cssText = 'padding:9px 12px;cursor:pointer;border-bottom:.5px solid var(--bd);display:flex;align-items:center;gap:9px';
    row.innerHTML = '<div style="width:28px;height:28px;border-radius:50%;background:var(--pr);color:var(--ac);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">' + escH(x.nama.charAt(0).toUpperCase()) + '</div><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600">' + escH(x.nama) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(x.hp || 'Belum ada HP') + '</div></div><div style="font-size:9px;color:var(--mt);background:#eaf4fb;padding:1px 6px;border-radius:20px">' + x.count + 'x</div>';
    row.onclick = function () { $(namaId).value = x.nama; if (x.hp) $(hpId).value = x.hp; ac.style.display = 'none'; if (hpId === 'f-hp') memberHint(); };
    ac.appendChild(row);
  });
}
document.addEventListener('click', function (e) { document.querySelectorAll('.ac-box').forEach(function (ac) { if (!ac.contains(e.target) && e.target.id !== 'f-nama' && e.target.id !== 'r-nama') ac.style.display = 'none'; }); });

/* ── PESANAN ── */
function setFS(s, el) { fStat = s; document.querySelectorAll('#fil-status .fbtn').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active'); renderP(); }
function sCls(s) { return s === 'Jalan' ? 'p-j' : s === 'Selesai' ? 'p-s' : s === 'Batal' ? 'p-b' : 'p-p'; }
function tujuan(r) { var p = String(r || '').split(' - '); return p[p.length - 1]; }
function grupKey(p) { return [p.tgl, p.rute, p.jadwal, p.armada].join('|'); }
function toggleDetail(gid) { var el = $('det-' + gid); if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none'; }
var GROUPS = {};
function renderP() {
  if (!DATA) return;
  var tgl = $('fil-tgl').value, drv = $('fil-drv').value, q = $('fil-cari').value.trim().toLowerCase();
  var data = DATA.pesanan.filter(function (p) {
    if (fStat) { if (p.status !== fStat) return false; } else if (p.status === 'Selesai' || p.status === 'Batal') return false;
    if (tgl && C.datesOf(p).indexOf(tgl) === -1) return false;
    if (drv && p.driver !== drv) return false;
    if (q && (p.nama + ' ' + (p.hp || '') + ' ' + p.id + ' ' + p.rute).toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  var el = $('pesanan-list');
  if (!data.length) { el.innerHTML = '<div class="kosong"><i class="ti ti-inbox"></i><div style="font-size:11px">' + (q ? 'Tidak ada hasil pencarian.' : 'Tidak ada pesanan.') + '</div></div>'; return; }
  GROUPS = {}; var order = [];
  data.filter(function (p) { return p.tipe === 'travel'; }).forEach(function (p) { var k = grupKey(p); if (!GROUPS[k]) { GROUPS[k] = []; order.push(k); } GROUPS[k].push(p); });
  order.sort(function (a, b) { var pa = a.split('|'), pb = b.split('|'); if (pa[0] !== pb[0]) return pb[0] > pa[0] ? 1 : -1; return pa[2] > pb[2] ? 1 : -1; });
  var html = '';
  order.forEach(function (k, gi) {
    var pes = GROUPS[k], f = pes[0], totPnp = pes.reduce(function (s, p) { return s + p.pnp; }, 0);
    var seats = [].concat.apply([], pes.map(function (p) { return p.seats; })).sort(function (a, b) { return a - b; });
    var st = C.tripStatus(DATA, tripOf(f));
    var gid = 'g' + gi;
    html += '<div style="background:var(--cd);border-radius:12px;border:.5px solid var(--bd);margin-bottom:9px;overflow:hidden">' +
      '<div style="background:' + (f.driver === 'Rahmad' ? '#1a3a5c' : '#1a5c3a') + ';padding:11px 13px;cursor:pointer" onclick="toggleDetail(\'' + gid + '\')">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px"><div style="display:flex;align-items:center;gap:7px"><i class="ti ti-map-pin" style="font-size:14px;color:var(--ac)"></i><div><div style="font-size:14px;font-weight:700;color:#fff">→ ' + escH(tujuan(f.rute)) + '</div><div style="font-size:10px;color:rgba(255,255,255,.7)">' + escH(f.tgl) + ' · ' + escH(f.jadwal) + '</div></div></div>' +
        '<div style="text-align:right"><div style="font-size:14px;font-weight:700;color:var(--ac)">' + totPnp + '/' + C.CARS[f.armada].kursi + '</div><div style="font-size:10px;color:rgba(255,255,255,.6)">penumpang</div></div></div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between"><span style="font-size:9px;color:rgba(255,255,255,.75)">' + carName(f.armada) + ' · ' + escH(f.driver) + ' · Kursi ' + seats.join(', ') + '</span><span class="pill ' + sCls(st) + '">' + st + '</span></div>' +
      '</div><div id="det-' + gid + '" style="display:none">' +
      pes.map(function (p) {
        var act = p.status !== 'Batal' && p.status !== 'Selesai';
        return '<div style="padding:11px 13px;border-bottom:.5px solid var(--bd)"><div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:7px">' +
          '<div style="background:var(--pr);border-radius:8px;padding:5px 9px;min-width:36px;text-align:center;flex-shrink:0"><div style="font-size:9px;color:rgba(255,255,255,.65)">Kursi</div><div style="font-size:13px;font-weight:700;color:var(--ac)">' + p.seats.join(' ') + '</div></div>' +
          '<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700" data-copy="' + escH(p.nama) + '" onclick="cpTxt(this.dataset.copy)">' + escH(p.nama) + '</div>' +
          (p.hp ? '<div style="font-size:13px;font-weight:600;color:#2980b9;margin-top:2px" data-copy="' + escH(p.hp) + '" onclick="cpTxt(this.dataset.copy)">' + escH(p.hp) + '</div>' : '') +
          '<div style="font-size:10px;color:var(--mt);margin-top:2px">' + escH(p.id) + (p.catatan ? ' · ' + escH(p.catatan) : '') + '</div>' +
          (p.hp && C.memberByHp(DATA, p.hp) ? '<span class="pill" style="background:#f3e8ff;color:#6b21a8">Member ' + escH(C.memberByHp(DATA, p.hp).id) + '</span> ' : '') +
          ((p.diskonSeats || []).length ? '<span class="pill" style="background:#6b21a8;color:#fff">HARGA MEMBER Rp 50.000 · kursi ' + p.diskonSeats.join(', ') + '</span>' : '') + '</div>' +
          '<div class="pill ' + sCls(p.status) + '">' + p.status + '</div></div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
          (act ? '<button class="abtn abtn-e" style="font-size:9px;padding:3px 9px" onclick="openEdit(\'' + p.id + '\')">Edit</button>' : '') +
          (act && p.hp ? '<button class="abtn" style="font-size:9px;padding:3px 9px;color:#128c4a" onclick="sendTicket(\'' + p.id + '\')">Tiket WA</button>' : '') +
          '</div></div>';
      }).join('') +
      '<div style="background:#f4f6fa;padding:9px 13px;display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:10px;color:var(--mt)">' + pes.length + ' pesanan · ' + totPnp + ' penumpang</span>' +
      '<span style="display:flex;gap:5px">' +
      (st === 'Menunggu' ? '<button class="abtn abtn-j" style="font-size:10px;padding:4px 10px" onclick="tripStatusBtn(\'' + escH(k) + '\',\'Jalan\')">Jalan semua</button>' : '') +
      (st === 'Menunggu' || st === 'Jalan' ? '<button class="abtn abtn-s" style="font-size:10px;padding:4px 10px" onclick="tripStatusBtn(\'' + escH(k) + '\',\'Selesai\')">Selesai semua</button>' : '') +
      (st === 'Menunggu' || st === 'Jalan' ? '<button class="abtn" style="font-size:10px;padding:4px 10px" onclick="gantiSupirTrip(\'' + escH(k) + '\')"><i class="ti ti-steering-wheel"></i> Ganti supir</button>' : '') +
      '<button class="abtn abtn-e" style="font-size:9px;padding:4px 10px" onclick="shareManifest(\'' + escH(k) + '\')"><i class="ti ti-share"></i> Daftar</button></span></div></div></div>';
  });
  data.filter(function (p) { return p.tipe === 'rental'; }).sort(function (a, b) { return b.mulai > a.mulai ? 1 : -1; }).forEach(function (p) {
    var gid = 'r_' + p.id, act = p.status !== 'Batal' && p.status !== 'Selesai';
    html += '<div style="background:var(--cd);border-radius:12px;border:.5px solid #a9dfbf;margin-bottom:9px;overflow:hidden">' +
      '<div style="background:linear-gradient(135deg,#1a5c3a,#27ae60);padding:11px 13px;cursor:pointer" onclick="toggleDetail(\'' + gid + '\')"><div style="display:flex;align-items:center;justify-content:space-between"><div>' +
      '<div style="font-size:8px;font-weight:700;background:rgba(255,255,255,.2);color:#fff;padding:2px 7px;border-radius:20px;display:inline-block;margin-bottom:4px">RENTAL</div>' +
      '<div style="font-size:14px;font-weight:700;color:#fff">' + escH(p.nama) + '</div><div style="font-size:10px;color:rgba(255,255,255,.8)">' + escH(p.mulai) + ' → ' + escH(p.selesai) + ' · ' + p.hari + ' hari · ' + carName(p.armada) + ' · ' + escH(p.driver) + '</div></div>' +
      '<div class="pill ' + sCls(p.status) + '">' + p.status + '</div></div></div>' +
      '<div id="det-' + gid + '" style="display:none;padding:11px 13px"><div style="font-size:10px;color:var(--mt);margin-bottom:6px">' + escH(p.id) + ' · Tujuan: ' + escH(p.rute) + '</div>' +
      (p.hp ? '<div style="font-size:14px;font-weight:700;color:#2980b9;margin-bottom:4px" data-copy="' + escH(p.hp) + '" onclick="cpTxt(this.dataset.copy)">' + escH(p.hp) + '</div>' : '') +
      (p.catatan ? '<div style="font-size:10px;margin-bottom:7px">' + escH(p.catatan) + '</div>' : '') +
      '<div style="display:flex;gap:5px">' +
      (act ? '<button class="abtn abtn-e" style="font-size:9px;padding:3px 9px" onclick="openEdit(\'' + p.id + '\')">Edit</button>' : '') +
      (p.status === 'Menunggu' ? '<button class="abtn abtn-j" style="font-size:9px;padding:3px 9px" onclick="setStatus(\'' + p.id + '\',\'Jalan\')">Jalan</button>' : '') +
      (p.status === 'Jalan' ? '<button class="abtn abtn-s" style="font-size:9px;padding:3px 9px" onclick="setStatus(\'' + p.id + '\',\'Selesai\')">Selesai</button>' : '') +
      (act ? '<button class="abtn" style="font-size:9px;padding:3px 9px" onclick="gantiSupirRental(\'' + p.id + '\')">Ganti supir</button>' : '') +
      '</div></div></div>';
  });
  el.innerHTML = html;
}
function tripOf(p) { return { tgl: p.tgl, rute: p.rute, jadwal: p.jadwal, armada: p.armada }; }
function tripFromKey(k) { var x = k.split('|'); return { tgl: x[0], rute: x[1], jadwal: x[2], armada: x[3] }; }
function tripStatusBtn(k, st, sudah) {
  var t = tripFromKey(k);
  if (st === 'Selesai' && lockedOn(t.tgl)) { lockMsg(t.tgl); return; }
  if (st === 'Selesai' && !sudah) {
    var n = DATA.pesanan.filter(function (p) { return grupKey(p) === k && (p.status === 'Menunggu' || p.status === 'Jalan'); }).length;
    confirmM('Selesaikan trip?', (t.tgl > getToday() ? 'PERHATIAN: trip ini tanggal ' + t.tgl + ' (belum hari ini). ' : '') + n + ' pesanan di trip ' + t.tgl + ' ' + t.jadwal + ' akan ditandai Selesai dan tidak bisa dibatalkan lagi. Lanjutkan?', 'Ya, selesai', function () { tripStatusBtn(k, st, true); if ($('pg-setoran').classList.contains('active')) renderSetorForm(); });
    return;
  }
  var ids = C.setTripStatus(DATA, t, st, new Date().toLocaleString('id-ID'));
  if (!ids.length) return;
  addLog('pesanan', 'Trip ' + t.tgl + ' ' + t.jadwal + ' → ' + st, ids.length + ' pesanan · ' + carName(t.armada), '#27ae60'); persist();
  renderP(); renderDash(); T('Trip → ' + st + ' (' + ids.length + ' pesanan)');
  if (st === 'Selesai') showMemberReminders(ids);
}
function showMemberReminders(ids) {
  var seen = {}, list = [];
  DATA.pesanan.forEach(function (p) { if (ids.indexOf(p.id) === -1 || !p.hp) return; var m = C.memberByHp(DATA, p.hp); if (m && !seen[m.id]) { seen[m.id] = 1; list.push(m); } });
  if (!list.length) return;
  $('m-title').textContent = 'Kirim info ke member'; $('m-sub').textContent = list.length + ' member di trip ini';
  $('m-body').innerHTML = list.map(function (m) {
    var st = C.memberStats(DATA, m.id);
    return '<div class="pick" style="display:block"><div><b>' + escH(m.nama) + '</b> · ' + escH(m.id) + '</div><div style="font-size:10px;color:var(--mt);margin:4px 0 6px">' + escH(C.memberMessage(m, st)) + '</div>' +
      '<button class="abtn" style="font-size:10px;padding:4px 10px;color:#128c4a" onclick="waMember(\'' + m.id + '\')"><i class="ti ti-brand-whatsapp"></i> Kirim WA</button></div>';
  }).join('') + '<button class="btn-pr" style="background:#eee;color:#333;margin-top:6px" onclick="closeM()">Tutup</button>';
  $('mov').classList.remove('h');
}
function shareManifest(k) {
  var all = DATA.pesanan.filter(function (p) { return p.tipe === 'travel' && p.status !== 'Batal' && grupKey(p) === k; });
  if (!all.length) return;
  S.shareText(C.manifestText(all), 'Daftar penumpang').then(function (r) { if (r === 'copied') T('Daftar penumpang disalin'); }, function () {});
}
function setStatus(id, ns) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  if (ns === 'Selesai' && lockedOn(p.tgl || p.mulai)) { lockMsg(p.tgl || p.mulai); return; }
  p.status = ns; p.histori.push({ waktu: new Date().toLocaleString('id-ID'), aksi: 'Status ' + ns });
  addLog('pesanan', 'Status ' + id + ' → ' + ns, p.nama, '#27ae60'); persist(); renderP(); renderDash(); T('Status → ' + ns);
}
function openEdit(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  $('m-title').textContent = 'Edit Pesanan'; $('m-sub').textContent = p.id;
  var b = '<div class="fg"><div class="fl">Nama</div><input class="fi" id="e-nama" value="' + escH(p.nama) + '"></div><div class="fg"><div class="fl">No. HP</div><input class="fi" type="tel" id="e-hp" value="' + escH(p.hp || '') + '"></div>';
  if (p.tipe === 'travel') b += '<div style="font-size:10px;color:var(--mt);margin-bottom:7px">Untuk pindah jadwal atau kursi: batalkan pesanan ini lalu buat pesanan baru.</div>';
  b += '<div class="fg"><div class="fl">Catatan</div><textarea class="fi" id="e-cat" rows="2">' + escH(p.catatan || '') + '</textarea></div><button class="btn-pr" onclick="saveEdit(\'' + id + '\')">Simpan</button><button class="btn-dn" onclick="batalkan(\'' + id + '\')">Batalkan Pesanan</button>';
  $('m-body').innerHTML = b; $('mov').classList.remove('h');
}
function saveEdit(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  var n = $('e-nama').value.trim(), hpRaw = $('e-hp').value.trim(), hp = hpRaw ? C.normalizePhone(hpRaw) : '';
  if (!n) { T('Nama wajib diisi', 'err'); return; }
  if (hpRaw && !hp) { T('Nomor HP tidak valid', 'err'); return; }
  if ((p.diskonSeats || []).length && hp !== p.hp) { T('Pesanan ini memakai potongan member, No. HP tidak bisa diubah. Batalkan lalu buat pesanan baru.', 'err'); return; }
  p.nama = n; p.hp = hp; p.catatan = $('e-cat').value.trim();
  addLog('pesanan', 'Edit pesanan ' + id, p.nama, '#e8a020'); persist(); closeM(); renderP(); T('Pesanan diperbarui!');
}
function batalkan(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  var covered = DATA.setoran.some(function (s) { return (s.pesanan_ids || []).indexOf(id) !== -1; });
  if (covered) { T('Pesanan ini sudah masuk setoran, tidak bisa dibatalkan', 'err'); return; }
  if (lockedOn(p.tgl)) { lockMsg(p.tgl); return; }
  confirmM('Batalkan pesanan?', 'Batalkan ' + id + ' atas nama ' + p.nama + '?', 'Ya, batalkan', function () {
    p.status = 'Batal'; p.histori.push({ waktu: new Date().toLocaleString('id-ID'), aksi: 'Dibatalkan' });
    addLog('pesanan', 'Pesanan dibatalkan ' + id, p.nama, '#e74c3c'); persist(); renderP(); renderDash(); onTripChange(); T('Pesanan dibatalkan', 'err');
  });
}

/* ── SETORAN ── */
var biayaRows = [];
function swStTipe(t) { stTipe = t; $('st-tv').className = 'tbtn' + (t === 'travel' ? ' active' : ''); $('st-rt').className = 'tbtn' + (t === 'rental' ? ' active' : ''); renderSetorForm(); }
function renderSetorForm() {
  if (!DATA) return;
  var list = C.uncoveredOrders(DATA, $('st-drv').value, $('st-tgl').value, stTipe);
  $('st-pick').innerHTML = list.length ? list.map(function (p) {
    return '<label class="pick"><input type="checkbox" class="st-p" value="' + p.id + '" checked onchange="hitSetor()"><span style="flex:1"><b>' + escH(p.id) + '</b> · ' + escH(p.nama) + '<br><span style="color:var(--mt)">' + (p.tipe === 'travel' ? escH(p.jadwal) + ' · ' + escH(p.rute) + ' · ' + p.pnp + ' pnp' : escH(p.mulai) + ' → ' + escH(p.selesai) + ' · ' + p.hari + ' hari') + '</span></span><span style="color:#1e7e44;font-weight:600">' + fmtRp(C.feeFor(p)) + '</span></label>';
  }).join('') : '<div style="font-size:10px;color:var(--mt);margin-bottom:8px">Tidak ada pesanan ' + stTipe + ' ' + escH($('st-drv').value) + ' yang sudah Selesai dan belum disetor di tanggal ini.</div>';
  var pend = C.pendingOrders(DATA, $('st-drv').value, $('st-tgl').value, stTipe);
  if (pend.length) {
    $('st-pick').innerHTML += '<div style="font-size:10px;color:#9a6b0a;margin:4px 0">Pesanan belum Selesai (belum bisa disetor):</div>' + pend.map(function (p) {
      return '<div class="pick" style="background:#fef9e7"><span style="flex:1"><b>' + escH(p.id) + '</b> · ' + escH(p.nama) + ' · ' + p.status + '</span><button class="abtn abtn-s" style="font-size:9px;padding:3px 9px" onclick="selesaiDariSetoran(\'' + p.id + '\')">Tandai Selesai' + (p.tipe === 'travel' ? ' (1 trip)' : '') + '</button></div>';
    }).join('');
  }
  if (!biayaRows.length) biayaRows = [{ nama: 'BBM', jumlah: '' }];
  drawBiayaRows(); hitSetor();
}
function drawBiayaRows() {
  $('st-biaya').innerHTML = biayaRows.map(function (b, i) {
    return '<div class="bk-row"><input class="fi" placeholder="Nama biaya" value="' + escH(b.nama) + '" oninput="biayaRows[' + i + '].nama=this.value"><input class="fi" type="number" inputmode="numeric" placeholder="Rp" value="' + escH(b.jumlah) + '" oninput="biayaRows[' + i + '].jumlah=this.value;hitSetor()"><button class="bk-del" onclick="delBiayaRow(' + i + ')" aria-label="Hapus">×</button></div>';
  }).join('');
}
function addBiayaRow() { biayaRows.push({ nama: '', jumlah: '' }); drawBiayaRows(); }
function delBiayaRow(i) { biayaRows.splice(i, 1); drawBiayaRows(); hitSetor(); }
function selesaiDariSetoran(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  if (p.tipe === 'travel') tripStatusBtn(grupKey(p), 'Selesai'); else setStatus(id, 'Selesai');
  renderSetorForm();
}
function pickedOrders() {
  var ids = Array.prototype.map.call(document.querySelectorAll('.st-p:checked'), function (c) { return c.value; });
  // hanya pesanan Selesai yang belum disetor, untuk supir/tanggal/jenis ini
  return C.uncoveredOrders(DATA, $('st-drv').value, $('st-tgl').value, stTipe).filter(function (p) { return ids.indexOf(p.id) !== -1; });
}
function hitSetor() {
  var kotor = intVal('st-kotor'), biaya = biayaRows.reduce(function (s, b) { return s + (parseInt(b.jumlah, 10) || 0); }, 0);
  var fee = pickedOrders().reduce(function (s, p) { return s + C.feeFor(p); }, 0);
  $('st-s-kotor').textContent = fmtRp(kotor); $('st-s-biaya').textContent = '−' + fmtRp(biaya); $('st-s-fee').textContent = fmtRp(fee);
  $('st-s-bersih').textContent = fmtRp(kotor - biaya);
}
function simpanSetor() {
  var drv = $('st-drv').value, tgl = $('st-tgl').value, kotor = intVal('st-kotor');
  if (!tgl || kotor <= 0) { T('Isi tanggal dan pendapatan', 'err'); return; }
  if (lockedOn(tgl)) { lockMsg(tgl); return; }
  var bd = biayaRows.map(function (b) { return { nama: String(b.nama || '').trim() || 'Biaya', jumlah: parseInt(b.jumlah, 10) || 0 }; }).filter(function (b) { return b.jumlah > 0; });
  var tb = bd.reduce(function (s, b) { return s + b.jumlah; }, 0);
  if (tb > kotor) { T('Potongan biaya lebih besar dari pendapatan', 'err'); return; }
  var orders = pickedOrders();
  if (!orders.length) { T('Pilih minimal satu pesanan yang sudah Selesai. Tandai pesanan Selesai dulu.', 'err'); return; }
  var id = nextId('ST', DATA.setoran), now = new Date().toISOString();
  var s = { id: id, driver: drv, tgl: tgl, tipe_setoran: stTipe, pesanan_ids: orders.map(function (p) { return p.id; }),
    pesanan_detail: orders.map(function (p) { return { id: p.id, pnp: p.pnp || 0, hari: p.hari || 0 }; }),
    jumlah_kotor: kotor, biaya_detail: bd, total_biaya: tb, jumlah: kotor - tb, keterangan: $('st-ket').value.trim(),
    status: 'Dikonfirmasi', created_at: now, confirmed_at: now };
  DATA.setoran.unshift(s);
  var fee = 0;
  orders.forEach(function (p) {
    var f = C.feeFor(p); if (f <= 0) return;
    DATA.fee_log.push({ id: nextId('FE', DATA.fee_log), driver: drv, tgl: tgl, pesanan_id: p.id, tipe: p.tipe, jumlah: f,
      detail: p.id + (p.tipe === 'travel' ? ' · ' + p.pnp + ' pnp x Rp 5.000' : ' · ' + p.hari + ' hari x Rp 100.000'), stor_id: id, paid: false });
    fee += f;
  });
  addLog('setoran', 'Setoran ' + id, drv + ' · ' + fmtRp(s.jumlah) + (fee ? ' · fee ' + fmtRp(fee) : ''), '#27ae60'); persist();
  $('st-kotor').value = ''; $('st-ket').value = ''; biayaRows = [];
  renderSetorForm(); renderRekon(); renderDash(); T(id + ' tersimpan' + (fee ? ' · fee ' + fmtRp(fee) : ''));
}
function hapusSetor(id) {
  var s = DATA.setoran.find(function (x) { return x.id === id; }); if (!s) return;
  if (lockedOn(s.tgl)) { lockMsg(s.tgl); return; }
  if (DATA.fee_log.some(function (f) { return f.stor_id === id && f.paid; })) { T('Fee setoran ini sudah dibayar lewat gaji, tidak bisa dihapus', 'err'); return; }
  confirmM('Hapus setoran?', 'Hapus ' + id + ' (' + s.driver + ', ' + fmtRp(s.jumlah) + ')? Fee-nya ikut dihapus.', 'Ya, hapus', function () {
    DATA.setoran = DATA.setoran.filter(function (x) { return x.id !== id; });
    DATA.fee_log = DATA.fee_log.filter(function (f) { return f.stor_id !== id; });
    addLog('setoran', 'Setoran dihapus ' + id, s.driver, '#e74c3c'); persist(); renderSetorForm(); renderRekon(); renderDash(); T('Setoran dihapus', 'err');
  });
}
function renderRekon() {
  if (!DATA) return;
  var bln = $('rek-bln').value || getToday().slice(0, 7), drvF = $('rek-drv').value;
  var list = DATA.setoran.filter(function (s) { return (s.tgl || '').indexOf(bln) === 0 && (!drvF || s.driver === drvF); }).sort(function (a, b) { return b.tgl > a.tgl ? 1 : b.tgl < a.tgl ? -1 : (b.id > a.id ? 1 : -1); });
  var el = $('rekon-list');
  if (!list.length) { el.innerHTML = '<div class="kosong"><i class="ti ti-inbox"></i><div style="font-size:11px">Belum ada setoran bulan ini.</div></div>'; return; }
  el.innerHTML = list.map(function (s) {
    var tv = (s.tipe_setoran || 'travel') === 'travel', fee = DATA.fee_log.filter(function (f) { return f.stor_id === s.id; }).reduce(function (a, f) { return a + f.jumlah; }, 0);
    return '<div class="setor-hist"><div class="sh-header"><div class="drv-av ' + avCls(s.driver) + '" style="width:30px;height:30px;font-size:11px">' + ini(s.driver) + '</div><div style="flex:1">' +
      '<div style="display:flex;align-items:center;gap:5px;margin-bottom:3px"><span style="font-size:9px;font-weight:700;padding:1px 6px;border-radius:20px;background:' + (tv ? '#eaf4fb' : '#eafaf1') + ';color:' + (tv ? '#1a6fa0' : '#1e7e44') + '">' + (tv ? 'TRAVEL' : 'RENTAL') + '</span><span style="font-size:10px;color:var(--mt)">' + escH(s.id) + ' · ' + escH(s.tgl) + '</span></div>' +
      '<div class="sh-bersih">' + fmtRp(s.jumlah) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(s.driver) + (s.pesanan_ids.length ? ' · ' + s.pesanan_ids.map(escH).join(', ') : '') + '</div></div>' +
      (lockedOn(s.tgl) ? '<i class="ti ti-lock" style="color:var(--mt)"></i>' : '<button class="abtn" style="color:var(--dn);font-size:9px" onclick="hapusSetor(\'' + s.id + '\')">Hapus</button>') + '</div>' +
      '<div class="rincian-box"><div class="rin-row"><span>Pendapatan</span><span>' + fmtRp(s.jumlah_kotor) + '</span></div>' +
      s.biaya_detail.map(function (b) { return '<div class="rin-row"><span style="color:var(--dn)">' + escH(b.nama) + '</span><span style="color:var(--dn)">−' + fmtRp(b.jumlah) + '</span></div>'; }).join('') +
      '<div class="rin-total"><span>Bersih</span><span style="color:var(--sc)">' + fmtRp(s.jumlah) + '</span></div>' +
      (fee ? '<div style="font-size:9px;color:#1e7e44;margin-top:4px">Fee supir: <b>' + fmtRp(fee) + '</b></div>' : '') +
      (s.keterangan ? '<div style="font-size:9px;color:var(--mt);margin-top:2px">' + escH(s.keterangan) + '</div>' : '') + '</div></div>';
  }).join('');
}

/* ── PENGELUARAN & LAPORAN ── */
function simpanBiaya() {
  var nama = $('b-nama').value.trim(), jml = intVal('b-jml'), drv = $('b-drv').value, tgl = $('b-tgl').value || getToday();
  if (!nama || jml <= 0) { T('Isi nama dan jumlah', 'err'); return; }
  if (lockedOn(tgl)) { lockMsg(tgl); return; }
  var b = { id: nextId('BY', DATA.biaya), kategori: $('b-kat').value, tgl: tgl, nama: nama, jumlah: jml, driver: drv || null };
  DATA.biaya.unshift(b); addLog('biaya', 'Pengeluaran', nama + ' · ' + fmtRp(jml), '#e74c3c'); persist();
  $('b-nama').value = ''; $('b-jml').value = ''; $('b-drv').value = '';
  renderLaporan(); renderDash(); T('Pengeluaran disimpan!');
}
function hapusBiaya(id) {
  var b = DATA.biaya.find(function (x) { return x.id === id; }); if (!b) return;
  if (lockedOn(b.tgl)) { lockMsg(b.tgl); return; }
  if (b.kategori === 'Gaji Driver' || b.auto) { T('Pengeluaran gaji/kasbon tidak bisa dihapus di sini', 'err'); return; }
  confirmM('Hapus pengeluaran?', b.nama + ' · ' + fmtRp(b.jumlah), 'Hapus', function () {
    DATA.biaya = DATA.biaya.filter(function (x) { return x.id !== id; }); persist(); renderLaporan(); renderDash(); T('Dihapus');
  });
}
function setPeriod(p, el) { curPeriod = p; document.querySelectorAll('.ptab.pp').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active'); renderLaporan(); }
function periodRange() {
  var t = getToday();
  if (curPeriod === 'bulan') return { dari: t.slice(0, 7) + '-01', sampai: t.slice(0, 7) + '-31' };
  if (curPeriod === 'minggu') { var d = new Date(); d.setDate(d.getDate() - 6); return { dari: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), sampai: t }; }
  return { dari: '0000-01-01', sampai: '9999-12-31' };
}
function renderLaporan() {
  if (!DATA) return;
  var r = periodRange(), lr = C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: 'all' });
  var pesP = DATA.pesanan.filter(function (p) { return p.status !== 'Batal' && p.tgl >= r.dari && p.tgl <= r.sampai; });
  $('lap-laba').textContent = fmtRp(lr.laba); $('lap-total').textContent = fmtRp(lr.pendapatan); $('lap-biaya-tot').textContent = fmtRp(lr.totalPengeluaran);
  $('laba-box').className = 'laba-box ' + (lr.laba >= 0 ? 'profit' : 'loss');
  $('lap-tv').textContent = fmtRp(lr.travel); $('lap-rt').textContent = fmtRp(lr.rental);
  $('lap-pnp').textContent = pesP.filter(function (p) { return p.tipe === 'travel'; }).reduce(function (s, p) { return s + p.pnp; }, 0);
  $('lap-hari').textContent = pesP.filter(function (p) { return p.tipe === 'rental'; }).reduce(function (s, p) { return s + p.hari; }, 0);
  renderKas();
  var days = [], maxV = 0;
  for (var i = 6; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); days.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
  var dd = days.map(function (day) { var x = C.labaRugi(DATA, { dari: day, sampai: day, driver: 'all' }); maxV = Math.max(maxV, x.pendapatan, x.totalPengeluaran); return { day: day, st: x.pendapatan, by: x.totalPengeluaran }; });
  $('chart-bars').innerHTML = dd.map(function (d) {
    var h = function (v) { return maxV > 0 ? Math.max(3, Math.round(v / maxV * 60)) : 3; };
    return '<div class="bc"><div class="bar-stack">' + (d.by ? '<div class="bar-fill" style="background:var(--dn);width:75%;height:' + h(d.by) + 'px"></div>' : '') + (d.st ? '<div class="bar-fill" style="background:var(--sc);width:75%;height:' + h(d.st) + 'px"></div>' : '') + '</div><div class="bar-lbl">' + d.day.slice(5).replace('-', '/') + '</div></div>';
  }).join('');
  var by = DATA.biaya.filter(function (b) { return b.tgl >= r.dari && b.tgl <= r.sampai; });
  $('biaya-list').innerHTML = by.length ? by.map(function (b) {
    return '<div class="biaya-item"><div class="biaya-info"><div class="biaya-n">' + escH(b.nama) + '</div><div class="biaya-d">' + escH(b.tgl) + ' · ' + escH(b.kategori) + '</div></div><div style="text-align:right"><div class="biaya-jml">' + fmtRp(b.jumlah) + '</div>' +
      (lockedOn(b.tgl) || b.kategori === 'Gaji Driver' || b.auto ? '' : '<button onclick="hapusBiaya(\'' + b.id + '\')" style="font-size:8px;padding:2px 7px;border-radius:20px;border:.5px solid var(--bd);background:var(--cd);color:var(--dn);margin-top:2px">Hapus</button>') + '</div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-inbox"></i><div style="font-size:11px">Belum ada pengeluaran.</div></div>';
}
function renderKas() {
  var setor = DATA.setoran.reduce(function (s, x) { return s + (x.jumlah || 0); }, 0);
  var biaya = DATA.biaya.reduce(function (s, b) { return s + (b.jumlah || 0); }, 0);
  var harus = setor - biaya, kf = intVal('kas-fisik'), sel = kf - harus;
  $('kas-setor').textContent = fmtRp(setor); $('kas-biaya').textContent = fmtRp(biaya); $('kas-harus').textContent = fmtRp(harus);
  $('kas-selisih').textContent = fmtRp(Math.abs(sel)); $('kas-selisih').style.color = sel === 0 ? 'var(--sc)' : sel > 0 ? 'var(--ac)' : 'var(--dn)';
  $('kas-status').textContent = $('kas-fisik').value === '' ? 'Isi kas fisik untuk rekonsiliasi.' : sel === 0 ? 'Kas sesuai' : sel > 0 ? 'Kas lebih ' + fmtRp(sel) : 'Kas kurang ' + fmtRp(-sel);
}
function swLapView(v) {
  ['umum', 'bln', 'lr'].forEach(function (x) { $('lap-view-' + x).style.display = x === v ? 'block' : 'none'; $('lv-' + x).classList.toggle('active', x === v); });
  if (v === 'bln') renderBulanan();
  if (v === 'lr') { if (!$('lr-dari').value) $('lr-dari').value = getToday().slice(0, 7) + '-01'; if (!$('lr-sampai').value) $('lr-sampai').value = getToday(); renderLR(); renderLapRiwayat(); }
}
function swLRTab(tab, el) { curLRTab = tab; document.querySelectorAll('#lr-tabs .fbtn').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active'); renderLR(); }
function lrRange() { return { dari: $('lr-dari').value || getToday().slice(0, 7) + '-01', sampai: $('lr-sampai').value || getToday() }; }
function renderLR() {
  var r = lrRange(), lr = C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: curLRTab }), up = lr.laba >= 0;
  var margin = lr.pendapatan > 0 ? Math.round(lr.laba / lr.pendapatan * 100) : 0;
  $('lr-content').innerHTML =
    '<div style="background:var(--pr);border-radius:11px;padding:14px;margin-bottom:9px;color:#fff"><div style="font-size:9px;opacity:.7;margin-bottom:2px">Laba Rugi · ' + escH(r.dari) + ' s/d ' + escH(r.sampai) + '</div>' +
    '<div style="font-size:24px;font-weight:700;color:' + (up ? '#2ecc71' : '#e74c3c') + '">' + (up && lr.laba > 0 ? '+' : '') + fmtRp(lr.laba) + '</div><div style="font-size:9px;opacity:.7;margin-bottom:10px">' + (up ? 'LABA BERSIH' : 'RUGI BERSIH') + '</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">' +
    [['Pendapatan', fmtRp(lr.pendapatan), '#2ecc71'], ['Pengeluaran', fmtRp(lr.totalPengeluaran), '#e74c3c'], ['Margin', margin + '%', margin >= 0 ? '#2ecc71' : '#e74c3c']].map(function (x) { return '<div style="background:rgba(255,255,255,.1);border-radius:8px;padding:8px;text-align:center"><div style="font-size:9px;opacity:.7">' + x[0] + '</div><div style="font-size:11px;font-weight:700;color:' + x[2] + '">' + x[1] + '</div></div>'; }).join('') + '</div></div>' +
    '<div class="card"><div style="font-size:11px;font-weight:700;color:#1a6fa0;margin-bottom:6px">Pendapatan (setoran)</div><div class="row-sb"><span class="rl">Travel</span><span class="rv">' + fmtRp(lr.travel) + '</span></div><div class="row-sb"><span class="rl">Rental</span><span class="rv">' + fmtRp(lr.rental) + '</span></div><div class="divider"></div><div class="row-sb"><b style="font-size:11px">Total</b><b style="color:var(--sc)">' + fmtRp(lr.pendapatan) + '</b></div></div>' +
    '<div class="card"><div style="font-size:11px;font-weight:700;color:#a02020;margin-bottom:6px">Pengeluaran</div>' + (Object.keys(lr.pengeluaranByKat).map(function (k) { return '<div class="row-sb"><span class="rl">' + escH(k) + '</span><span class="rv" style="color:var(--dn)">' + fmtRp(lr.pengeluaranByKat[k]) + '</span></div>'; }).join('') || '<div class="rl">Tidak ada.</div>') +
    '<div class="divider"></div><div class="row-sb"><b style="font-size:11px">Total</b><b style="color:var(--dn)">' + fmtRp(lr.totalPengeluaran) + '</b></div></div>';
}
function renderLapRiwayat() {
  var list = DATA.laporan_periode.slice().sort(function (a, b) { return (b.created_at || '') > (a.created_at || '') ? 1 : -1; });
  $('lap-riwayat-list').innerHTML = list.length ? list.map(function (l) {
    return '<div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><span class="gaji-badge g-lunas">' + escH(l.driver) + '</span><div style="font-size:12px;font-weight:700;margin-top:4px">' + escH(l.dari) + ' s/d ' + escH(l.sampai) + '</div>' + (l.jumlah_gaji ? '<div style="font-size:10px;color:var(--mt)">Gaji: ' + fmtRp(l.jumlah_gaji) + '</div>' : '') + '</div>' +
      '<button onclick="downloadLapPeriode(\'' + l.id + '\')" style="padding:8px 12px;background:#1a5c3a;color:#fff;border:none;border-radius:8px;font-size:10px;font-weight:600"><i class="ti ti-file-spreadsheet"></i> Excel</button></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-file-invoice"></i><div style="font-size:11px">Laporan muncul otomatis setelah gaji dibayarkan.</div></div>';
}
function downloadLapPeriode(id) {
  var l = DATA.laporan_periode.find(function (x) { return x.id === id; }); if (!l) return;
  exportExcel(l.dari, l.sampai, l.driver === 'Keseluruhan' ? 'all' : l.driver);
}
function exportExcelLR() { var r = lrRange(); exportExcel(r.dari, r.sampai, curLRTab); }
function exportExcel(dari, sampai, drv) {
  var judul = drv === 'all' ? 'Keseluruhan' : drv, rows = [];
  var inR = function (t) { return t && t >= dari && t <= sampai; }, okD = function (d) { return drv === 'all' || d === drv; };
  DATA.setoran.filter(function (s) { return inR(s.tgl) && okD(s.driver); }).forEach(function (s) {
    rows.push({ tgl: s.tgl, ket: 'Setoran ' + s.tipe_setoran + ' ' + s.id + ' (' + s.driver + ')', debit: s.jumlah_kotor, kredit: 0, kat: 'Pendapatan' });
    s.biaya_detail.forEach(function (b) { rows.push({ tgl: s.tgl, ket: b.nama + ' (' + s.driver + ')', debit: 0, kredit: b.jumlah, kat: 'Biaya Perjalanan' }); });
  });
  DATA.biaya.filter(function (b) { return inR(b.tgl) && (drv === 'all' || b.driver === drv); }).forEach(function (b) { rows.push({ tgl: b.tgl, ket: b.nama, debit: 0, kredit: b.jumlah, kat: b.kategori }); });
  rows.sort(function (a, b) { return a.tgl > b.tgl ? 1 : a.tgl < b.tgl ? -1 : 0; });
  var f = function (t) { return t.split('-').reverse().join('/'); }, n = function (x) { return x ? x.toLocaleString('id-ID') : ''; };
  var saldo = 0, td = 0, tk = 0, hS = 'background:#2B6CB0;color:#fff;font-weight:bold;text-align:center;border:1px solid #1A3A5C';
  var h = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table border="1" cellpadding="4" style="border-collapse:collapse;font-family:Calibri,Arial;font-size:11pt">' +
    '<tr><td colspan="7" style="background:#1A3A5C;color:#fff;font-size:16pt;font-weight:bold;text-align:center">HAMCO TRANS</td></tr>' +
    '<tr><td colspan="7" style="background:#1A3A5C;color:#fff;font-weight:bold;text-align:center">LAPORAN KEUANGAN - ' + escH(judul.toUpperCase()) + '</td></tr>' +
    '<tr><td colspan="7" style="background:#2C5282;color:#fff;text-align:center">Periode: ' + f(dari) + ' s/d ' + f(sampai) + '</td></tr>' +
    '<tr>' + ['No', 'Tanggal', 'Keterangan', 'Kategori', 'Debit (Rp)', 'Kredit (Rp)', 'Saldo (Rp)'].map(function (x) { return '<td style="' + hS + '">' + x + '</td>'; }).join('') + '</tr>';
  rows.forEach(function (r, i) {
    saldo += r.debit - r.kredit; td += r.debit; tk += r.kredit;
    var bg = i % 2 ? '#FFFFFF' : '#EBF4FF';
    h += '<tr style="background:' + bg + '"><td style="text-align:center">' + (i + 1) + '</td><td>' + f(r.tgl) + '</td><td>' + escH(r.ket) + '</td><td>' + escH(r.kat) + '</td><td style="text-align:right;color:#15803D">' + n(r.debit) + '</td><td style="text-align:right;color:#B91C1C">' + n(r.kredit) + '</td><td style="text-align:right;font-weight:bold">' + saldo.toLocaleString('id-ID') + '</td></tr>';
  });
  h += '<tr style="background:#1A3A5C;color:#fff;font-weight:bold"><td colspan="4" style="text-align:center">TOTAL</td><td style="text-align:right">' + td.toLocaleString('id-ID') + '</td><td style="text-align:right">' + tk.toLocaleString('id-ID') + '</td><td style="text-align:right">' + saldo.toLocaleString('id-ID') + '</td></tr></table></body></html>';
  S.shareFile('HAMCO_TRANS_' + judul.replace(/\s/g, '_') + '_' + dari + '_sd_' + sampai + '.xls', h, 'application/vnd.ms-excel', 'Laporan Excel')
    .then(function () { T('Excel siap dibagikan'); }, function () { T('Excel batal / gagal dibuat', 'err'); });
}
function exportPDF() {
  var r = lrRange(), lr = C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: curLRTab });
  var judul = curLRTab === 'all' ? 'Keseluruhan' : curLRTab;
  S.sharePdf('HAMCO_Laba_Rugi_' + judul + '_' + r.dari + '_sd_' + r.sampai + '.pdf', lr, { judul: judul, dari: r.dari, sampai: r.sampai, dicetak: C.formatDateId(getToday()) })
    .then(function () { T('PDF siap dibagikan'); }, function () { T('PDF batal / gagal dibuat', 'err'); });
}

/* ── GAJI & KASBON ── */
var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function periode() { return $('gaji-bln').value || getToday().slice(0, 7); }
function namaPeriode(pr) { var x = pr.split('-'); return BULAN[+x[1] - 1] + ' ' + x[0]; }
function renderGaji() {
  if (!DATA) return;
  var tot = 0, pr = periode();
  $('gaji-period-label').textContent = 'Sisa gaji yang harus dibayar — ' + namaPeriode(pr);
  $('gaji-cards').innerHTML = C.DRIVERS.map(function (drv) {
    var c = DATA.gaji_comp[drv], fee = C.unpaidFee(DATA, drv), kb = C.kasbonSinceLastGaji(DATA, drv), net = C.gajiNet(DATA, drv, pr), sisa = C.gajiSisa(DATA, drv, pr), paid = C.pokokPaid(DATA, drv, pr);
    tot += sisa; $('gaji-tot-' + drv).textContent = fmtRp(sisa);
    var badge = sisa === 0 && paid ? ['Lunas', 'g-lunas'] : paid ? ['Ada fee baru', 'g-sebagian'] : ['Belum Dibayar', 'g-belum'];
    var fees = DATA.fee_log.filter(function (f) { return f.driver === drv && !f.paid; });
    var rw = DATA.gaji_rw.filter(function (g) { return g.driver === drv; }).slice(0, 5);
    var row = function (l, v, col) { return '<div class="row-sb"><span class="rl"' + (col ? ' style="color:' + col + '"' : '') + '>' + l + '</span><span class="rv"' + (col ? ' style="color:' + col + '"' : '') + '>' + v + '</span></div>'; };
    return '<div class="gaji-card"><div class="gaji-head"><div class="drv-av ' + avCls(drv) + '">' + ini(drv) + '</div><div style="flex:1"><div style="font-size:13px;font-weight:700">' + drv + '</div><div style="font-size:10px;color:var(--mt)">Supir</div></div><span class="gaji-badge ' + badge[1] + '">' + badge[0] + '</span></div>' +
      (paid ? row('Gaji pokok ' + namaPeriode(pr), 'sudah dibayar', 'var(--sc)') : row('Gaji Pokok', fmtRp(c.pokok)) + row('Potongan Lain', '−' + fmtRp(c.potongan), 'var(--dn)') + row('BPJS', '−' + fmtRp(c.bpjs), '#6b21a8') + row('Angsuran Bank', '−' + fmtRp(c.angsuran), '#b7770d')) +
      row('Fee (otomatis)', fmtRp(fee), '#1e7e44') + (kb ? row('Kasbon', '−' + fmtRp(kb), 'var(--warn)') : '') +
      '<div class="divider"></div><div class="row-sb"><span style="font-size:11px;font-weight:600">Total</span><span style="font-size:14px;font-weight:700;color:var(--sc)">' + fmtRp(net) + '</span></div>' +
      '<div class="row-sb"><span class="rl">Sisa</span><span class="rv" style="font-weight:700;color:' + (sisa ? 'var(--dn)' : 'var(--sc)') + '">' + fmtRp(sisa) + '</span></div>' +
      (fees.length ? '<div class="fee-box"><div class="fee-title">Rincian fee belum dibayar</div>' + fees.map(function (f) { return '<div class="fee-item"><span>' + escH(f.tgl) + ' · ' + escH(f.detail) + '</span><span>' + fmtRp(f.jumlah) + '</span></div>'; }).join('') + '<div class="fee-total"><span>Total Fee</span><span>' + fmtRp(fee) + '</span></div></div>' : '<div style="font-size:10px;color:var(--mt);padding:5px 0">Fee muncul otomatis saat setoran disimpan.</div>') +
      '<div style="display:flex;gap:7px;margin-top:8px"><button onclick="openGajiForm(\'' + drv + '\')" style="flex:1;padding:8px;border-radius:7px;background:var(--pr);color:#fff;border:none;font-size:10px;font-weight:600">Atur Gaji Pokok</button><button onclick="bayarGaji(\'' + drv + '\')" style="flex:1;padding:8px;border-radius:7px;background:var(--sc);color:#fff;border:none;font-size:10px;font-weight:600">Bayar Gaji</button></div>' +
      '<button onclick="openTripReport(\'' + drv + '\', periode())" style="width:100%;margin-top:6px;padding:8px;border-radius:7px;background:#eaf4fb;color:#1a6fa0;border:.5px solid #b5d4f4;font-size:10px;font-weight:600"><i class="ti ti-route"></i> Laporan Trip ' + drv + ' (' + namaPeriode(pr) + ')</button>' +
      '<div class="gaji-rw">' + (rw.length ? rw.map(function (g) { return '<div class="gaji-rw-item"><span style="color:var(--mt)">' + escH(g.tgl) + ' · ' + escH(g.keterangan) + '</span><span style="font-weight:700;color:var(--sc)">' + fmtRp(g.jumlah) + slipBtn(g) + '</span></div>'; }).join('') : '<div style="font-size:10px;color:var(--mt);text-align:center;padding:5px">Belum ada riwayat.</div>') + '</div></div>';
  }).join('');
  $('gaji-total').textContent = fmtRp(tot);
  $('gaji-rw-all').innerHTML = DATA.gaji_rw.length ? DATA.gaji_rw.map(function (g) { return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:11px;font-weight:600">' + escH(g.driver) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(g.tgl) + ' · ' + escH(g.keterangan) + '</div></div><div style="font-size:13px;font-weight:700;color:var(--sc)">' + fmtRp(g.jumlah) + '</div></div></div>'; }).join('') : '<div class="kosong"><i class="ti ti-wallet"></i><div style="font-size:11px">Belum ada riwayat.</div></div>';
  hitKasbonAdmin(); renderKasbon();
}
function openGajiForm(drv) {
  var c = DATA.gaji_comp[drv];
  $('m-title').textContent = 'Atur Gaji Pokok'; $('m-sub').textContent = drv;
  $('m-body').innerHTML = [['gf-pokok', 'Gaji Pokok', c.pokok], ['gf-potongan', 'Potongan Lain', c.potongan], ['gf-bpjs', 'BPJS', c.bpjs], ['gf-angsuran', 'Angsuran Bank', c.angsuran]].map(function (x) { return '<div class="fg"><div class="fl">' + x[1] + ' (Rp)</div><input class="fi" type="number" inputmode="numeric" id="' + x[0] + '" value="' + (x[2] || 0) + '"></div>'; }).join('') +
    '<button class="btn-pr" onclick="simpanKompGaji(\'' + drv + '\')">Simpan</button>';
  $('mov').classList.remove('h');
}
function simpanKompGaji(drv) {
  var c = DATA.gaji_comp[drv];
  c.pokok = intVal('gf-pokok'); c.potongan = intVal('gf-potongan'); c.bpjs = intVal('gf-bpjs'); c.angsuran = intVal('gf-angsuran');
  addLog('gaji', 'Komponen gaji diubah', drv, '#e8a020'); persist(); closeM(); renderGaji(); T('Disimpan!');
}
function bayarGaji(drv) {
  var c = DATA.gaji_comp[drv], pr = periode(), sisa = C.gajiSisa(DATA, drv, pr), paid = C.pokokPaid(DATA, drv, pr);
  if (!C.canBayarGaji(DATA, drv, pr)) { T('Gaji ' + namaPeriode(pr) + ' sudah lunas', 'err'); return; }
  $('m-title').textContent = 'Bayar Gaji ' + namaPeriode(pr); $('m-sub').textContent = drv + ' · Sisa: ' + fmtRp(sisa);
  $('m-body').innerHTML = '<div style="background:var(--bg);border-radius:8px;padding:9px 12px;margin-bottom:9px;font-size:11px">' +
    (paid ? '<div class="row-sb"><span class="rl">Gaji pokok</span><span>sudah dibayar</span></div>' : '<div class="row-sb"><span class="rl">Gaji pokok</span><span>' + fmtRp(c.pokok) + '</span></div><div class="row-sb"><span class="rl">Potongan + BPJS + angsuran</span><span>−' + fmtRp(c.potongan + c.bpjs + c.angsuran) + '</span></div>') +
    '<div class="row-sb"><span class="rl">Fee</span><span>' + fmtRp(C.unpaidFee(DATA, drv)) + '</span></div><div class="row-sb"><span class="rl">Kasbon</span><span>−' + fmtRp(C.kasbonSinceLastGaji(DATA, drv)) + '</span></div>' +
    '<div class="divider"></div><div class="row-sb"><b>Dibayar sekarang</b><b style="color:var(--dn)">' + fmtRp(sisa) + '</b></div></div>' +
    '<div class="fg"><div class="fl">Tanggal Bayar</div><input class="fi" type="date" id="gp-tgl" value="' + getToday() + '"></div><div class="fg"><div class="fl">Keterangan</div><input class="fi" type="text" id="gp-ket" placeholder="Gaji ' + drv + '"></div>' +
    (sisa > 0 ? '' : '<div style="font-size:10px;color:var(--mt);margin-bottom:6px">Seluruh gaji bulan ini sudah diambil sebagai kasbon. Tutup gaji bulan ini supaya kasbon tidak dipotong lagi bulan depan.</div>') +
    '<button class="btn-pr" style="background:var(--sc)" onclick="prosesBayarGaji(\'' + drv + '\')">' + (sisa > 0 ? 'Bayar ' + fmtRp(sisa) : 'Tutup gaji ' + namaPeriode(pr) + ' (Rp 0)') + '</button>';
  $('mov').classList.remove('h');
}
function prosesBayarGaji(drv) {
  var tgl = $('gp-tgl').value, ket = $('gp-ket').value.trim() || 'Pembayaran gaji', pr = periode();
  if (!tgl) { T('Pilih tanggal', 'err'); return; }
  if (!C.canBayarGaji(DATA, drv, pr)) { closeM(); return; }
  if (lockedOn(tgl)) { lockMsg(tgl); return; }
  var r = C.payGaji(DATA, drv, { tgl: tgl, periode: pr, ket: ket, now: new Date().toISOString() });
  addLog('gaji', 'Gaji dibayar - ' + drv + ' (' + namaPeriode(pr) + ')', fmtRp(r.jumlah), '#27ae60'); persist();
  renderGaji(); renderLaporan(); renderDash(); T('Gaji ' + drv + ' ' + namaPeriode(pr) + ': ' + fmtRp(r.jumlah));
  $('m-title').textContent = 'Gaji dibayar'; $('m-sub').textContent = drv + ' · ' + namaPeriode(pr);
  $('m-body').innerHTML = '<div style="font-size:22px;font-weight:700;color:var(--sc);margin-bottom:10px">' + fmtRp(r.jumlah) + '</div>' +
    '<button class="btn-pr wa-btn" onclick="shareSlip(\'' + r.id + '\')"><i class="ti ti-brand-whatsapp"></i> Bagikan slip gaji (WA)</button>' +
    '<button class="btn-pr" style="background:#c0392b;margin-top:6px" onclick="shareSlipPdf(\'' + r.id + '\')"><i class="ti ti-file-type-pdf"></i> Bagikan slip sebagai PDF</button>' +
    '<button class="btn-pr" style="background:#eee;color:#333;margin-top:6px" onclick="closeM()">Tutup</button>';
}
function shareSlip(id) {
  var g = DATA.gaji_rw.find(function (x) { return x.id === id; });
  if (!g || !g.slip) { T('Slip tidak tersedia untuk pembayaran ini', 'err'); return; }
  S.shareText(C.slipText(g), 'Slip gaji ' + g.driver).then(function (r) { if (r === 'copied') T('Slip gaji disalin'); }, function () {});
}
function slipBtn(g) {
  if (!g.slip) return '';
  return ' <button class="abtn" style="font-size:9px;padding:2px 8px;color:#128c4a" onclick="shareSlip(\'' + g.id + '\')">Slip</button>' +
    ' <button class="abtn" style="font-size:9px;padding:2px 8px;color:#c0392b" onclick="shareSlipPdf(\'' + g.id + '\')">PDF</button>';
}
function shareSlipPdf(id) {
  var g = DATA.gaji_rw.find(function (x) { return x.id === id; });
  if (!g || !g.slip) { T('Slip tidak tersedia untuk pembayaran ini', 'err'); return; }
  S.shareSlipPdf('HAMCO_Slip_Gaji_' + g.driver + '_' + (g.periode || g.tgl.slice(0, 7)) + '.pdf', g, { dicetak: C.formatDateId(getToday()) })
    .catch(function () { T('PDF gagal dibuat', 'err'); });
}
function hitKasbonAdmin() {
  var drv = $('kb-drv').value, saldo = C.gajiSisa(DATA, drv, periode()), jml = intVal('kb-jml');
  $('kb-saldo').textContent = fmtRp(saldo);
  $('kb-preview').style.display = jml > 0 ? 'block' : 'none';
  $('kb-prev-sisa').textContent = fmtRp(saldo - jml); $('kb-prev-sisa').style.color = saldo - jml >= 0 ? 'var(--ac)' : '#ff9b9b';
}
function simpanKasbon() {
  var drv = $('kb-drv').value, jml = intVal('kb-jml'), ket = $('kb-ket').value.trim(), saldo = C.gajiSisa(DATA, drv, periode());
  if (jml <= 0) { T('Masukkan jumlah kasbon', 'err'); return; }
  if (!ket) { T('Masukkan keterangan', 'err'); return; }
  if (jml > saldo) { T('Kasbon melebihi sisa gaji (' + fmtRp(saldo) + ')', 'err'); return; }
  var t = getToday(), now = new Date().toISOString();
  if (lockedOn(t)) { lockMsg(t); return; }
  DATA.kasbon.unshift({ id: nextId('KB', DATA.kasbon), driver: drv, jumlah: jml, keterangan: ket, tgl: t, status: 'Dicairkan', created_at: now });
  DATA.biaya.unshift({ id: nextId('BY', DATA.biaya), kategori: 'Gaji Driver', tgl: t, nama: 'Kasbon ' + drv + ' - ' + ket, jumlah: jml, driver: drv, auto: true });
  addLog('gaji', 'Kasbon ' + drv, fmtRp(jml), '#f39c12'); persist();
  $('kb-jml').value = ''; $('kb-ket').value = '';
  renderGaji(); renderLaporan(); T('Kasbon ' + drv + ' ' + fmtRp(jml) + ' dipotong');
}
function renderKasbon() {
  $('kasbon-list-admin').innerHTML = DATA.kasbon.length ? DATA.kasbon.map(function (k) {
    return '<div style="display:flex;align-items:center;gap:9px;background:#fef9e7;border-radius:9px;padding:9px 11px;margin-bottom:6px"><div class="drv-av ' + avCls(k.driver) + '" style="width:30px;height:30px;font-size:11px">' + ini(k.driver) + '</div><div style="flex:1"><div style="font-size:11px;font-weight:700">' + escH(k.driver) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(k.tgl) + ' · ' + escH(k.keterangan) + '</div></div><div style="font-size:13px;font-weight:700;color:var(--warn)">' + fmtRp(k.jumlah) + '</div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-coin"></i><div style="font-size:11px">Belum ada kasbon.</div></div>';
}

/* ── RIWAYAT ── */
function swRwUtama(tab, el) {
  document.querySelectorAll('.rw-sub-btn').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active');
  $('rw-panel-pesanan').style.display = tab === 'pesanan' ? 'block' : 'none';
  $('rw-panel-setoran').style.display = tab === 'travel' || tab === 'rental' ? 'block' : 'none';
  $('rw-panel-gaji').style.display = tab === 'gaji' ? 'block' : 'none';
  if (tab === 'pesanan') renderRiwayatUtama();
  if (tab === 'travel' || tab === 'rental') renderRwSetor(tab);
  if (tab === 'gaji') renderRwGaji();
}
function setRwFilter(f, el) { rwFilter = f; document.querySelectorAll('#rw-panel-pesanan .fbtn').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active'); renderRiwayatUtama(); }
function renderRiwayatUtama() {
  var data = DATA.pesanan.filter(function (p) { return rwFilter === 'all' ? p.status === 'Selesai' || p.status === 'Batal' : p.status === rwFilter; }).sort(function (a, b) { return (b.tgl || '') > (a.tgl || '') ? 1 : -1; });
  $('riwayat-utama-list').innerHTML = data.length ? data.map(function (p) {
    return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:12px;font-weight:700">' + escH(p.nama) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(p.id) + ' · ' + (p.tipe === 'travel' ? escH(p.tgl) + ' ' + escH(p.jadwal) + ' · kursi ' + p.seats.join(', ') : 'Rental ' + escH(p.mulai) + ' → ' + escH(p.selesai)) + ' · ' + carName(p.armada) + ' · ' + escH(p.driver) + '</div></div><span class="pill ' + sCls(p.status) + '">' + p.status + '</span></div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-history"></i><div style="font-size:11px">Belum ada riwayat.</div></div>';
}
function renderRwSetor(tipe) {
  var data = DATA.setoran.filter(function (s) { return (s.tipe_setoran || 'travel') === tipe; });
  $('riwayat-setor-utama-list').innerHTML = data.length ? data.map(function (s) {
    return '<div class="setor-hist"><div class="sh-header"><div style="flex:1"><div style="font-size:10px;color:var(--mt)">' + escH(s.id) + ' · ' + escH(s.driver) + ' · ' + escH(s.tgl) + '</div><div class="sh-bersih">' + fmtRp(s.jumlah) + '</div><div style="font-size:10px;color:var(--mt)">Pendapatan ' + fmtRp(s.jumlah_kotor) + ' − biaya ' + fmtRp(s.total_biaya) + '</div></div><span class="sh-status ss-ok">Tercatat</span></div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-inbox"></i><div style="font-size:11px">Belum ada setoran ' + tipe + '.</div></div>';
}
function renderRwGaji() {
  $('riwayat-gaji-list').innerHTML = DATA.gaji_rw.length ? DATA.gaji_rw.map(function (g) {
    return '<div class="setor-hist"><div class="sh-header"><div class="drv-av ' + avCls(g.driver) + '" style="width:32px;height:32px;font-size:11px">' + ini(g.driver) + '</div><div style="flex:1"><div style="font-size:11px;font-weight:700">' + escH(g.driver) + ' <span style="font-weight:400;color:var(--mt)">' + escH(g.tgl) + '</span></div><div class="sh-bersih" style="color:var(--sc)">' + fmtRp(g.jumlah) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(g.keterangan) + '</div></div><span class="sh-status ss-ok">Dibayar</span>' + slipBtn(g) + '</div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-wallet"></i><div style="font-size:11px">Belum ada pembayaran gaji.</div></div>';
}

/* ── KONTROL & CADANGAN ── */
function filterLog(f, el) { logFilter = f; document.querySelectorAll('#log-filter .fbtn').forEach(function (b) { b.classList.remove('active'); }); el.classList.add('active'); renderKontrol(); }
function renderKontrol() {
  if (!DATA) return;
  var data = logFilter === 'semua' ? DATA.logs : DATA.logs.filter(function (l) { return l.tipe === logFilter; });
  $('log-list').innerHTML = data.slice(0, 40).map(function (l) { return '<div class="log-item"><div class="log-dot" style="background:' + escH(l.color) + '"></div><div><div style="font-size:10px;font-weight:600">' + escH(l.aksi) + '</div><div style="font-size:9px;color:var(--mt)">' + escH(l.det) + '</div><div style="font-size:9px;color:var(--mt)">' + escH(l.waktu) + '</div></div></div>'; }).join('') || '<div style="font-size:10px;color:var(--mt);text-align:center;padding:10px">Belum ada log.</div>';
  var lm = DATA.settings.lockedMonths.slice().sort().reverse();
  $('locked-list').innerHTML = lm.length ? lm.map(function (m) { return '<div class="card"><div style="font-size:11px;font-weight:600"><i class="ti ti-lock"></i> ' + escH(namaPeriode(m)) + '</div></div>'; }).join('') : '<div class="kosong"><i class="ti ti-lock-open"></i><div style="font-size:11px">Belum ada bulan terkunci.</div></div>';
  renderBackupInfo();
}
function renderCorrupt() {
  var el = $('corrupt-box'); if (!el) return;
  el.innerHTML = corruptAtStart ? '<div class="servis-alert"><div style="font-size:11px;font-weight:700;margin-bottom:4px">Data di HP ini rusak</div><div style="font-size:10px;line-height:1.5;margin-bottom:7px">Pulihkan dari file cadangan terakhir di bawah. Selama belum dipulihkan, tidak ada yang disimpan.</div><button onclick="startEmpty()" style="background:rgba(255,255,255,.2);border:none;border-radius:7px;color:#fff;padding:6px 12px;font-size:10px;font-weight:600">Mulai dengan data kosong</button></div>' : '';
}
function startEmpty() {
  confirmM('Mulai dengan data kosong?', 'Data lama yang rusak tetap disimpan terpisah di HP, tapi aplikasi mulai dari nol. Lanjutkan?', 'Ya, mulai baru', function () {
    corruptAtStart = false; renderCorrupt(); addLog('sistem', 'Mulai dengan data kosong', '', '#e74c3c'); persist(); renderAll();
  });
}
function when(iso) { if (!iso) return 'belum pernah'; var d = new Date(iso); return d.toLocaleDateString('id-ID') + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }
function renderBackupInfo() {
  $('bk-last').textContent = when(DATA.meta.lastAutoBackup); $('bk-share').textContent = when(DATA.meta.lastShareBackup);
  $('backup-banner').innerHTML = S.shareReminderDue(DATA.meta) ? '<div class="backup-banner" onclick="SW(\'kontrol\')"><i class="ti ti-alert-circle"></i> Sudah lama tidak mengirim cadangan ke luar HP. Ketuk untuk mengirim.</div>' : '';
}
function backupNow(btn) {
  if (btn.disabled) return; btn.disabled = true;
  S.backupNow(DATA).then(function (name) { DATA.meta.lastAutoBackup = new Date().toISOString(); persist(); renderBackupInfo(); T('Cadangan tersimpan: ' + name); },
    function (e) { T('Gagal membuat cadangan. ' + (e && e.message || ''), 'err'); }).then(function () { btn.disabled = false; });
}
function shareBackupNow() {
  S.shareBackup(DATA).then(function () { DATA.meta.lastShareBackup = new Date().toISOString(); persist(); renderBackupInfo(); renderDash(); }, function () {});
}
function restoreFile(input) {
  var file = input.files && input.files[0]; input.value = ''; if (!file) return;
  file.text().then(function (text) {
    var r = S.parseBackup(text);
    if (!r.ok) { T(r.error === 'BACKUP_NEWER' ? 'Cadangan dari versi aplikasi yang lebih baru.' : 'File ini bukan cadangan Hamco Trans yang valid. Data tidak diubah.', 'err'); return; }
    confirmM('Pulihkan data?', 'Data di HP ini akan diganti dengan isi cadangan (' + r.data.pesanan.length + ' pesanan, ' + r.data.setoran.length + ' setoran). Data sekarang dicadangkan dulu. Lanjutkan?', 'Ya, pulihkan', function () {
      var before = corruptAtStart ? Promise.resolve() : S.backupNow(DATA);
      before.then(function () {
        DATA = r.data; corruptAtStart = false; renderCorrupt();
        addLog('sistem', 'Data dipulihkan dari cadangan', file.name, '#e8a020'); persist(); renderAll(); T('Data berhasil dipulihkan');
      }, function (e) { T('Gagal mencadangkan data sekarang, pemulihan dibatalkan. ' + (e && e.message || ''), 'err'); });
    });
  });
}

/* ── BERANDA ── */
function renderDash() {
  if (!DATA) return;
  var t = getToday(), bln = t.slice(0, 7), r = { dari: bln + '-01', sampai: bln + '-31' };
  var lr = C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: 'all' });
  $('db-tot').textContent = fmtRp(lr.pendapatan);
  $('db-rd').textContent = fmtRp(C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: 'Rahmad' }).pendapatan);
  $('db-sk').textContent = fmtRp(C.labaRugi(DATA, { dari: r.dari, sampai: r.sampai, driver: 'Saka' }).pendapatan);
  $('db-laba').textContent = fmtRp(lr.laba);
  $('db-aktif').textContent = DATA.pesanan.filter(function (p) { return p.status === 'Menunggu' || p.status === 'Jalan'; }).length;
  $('db-pnp').textContent = DATA.pesanan.filter(function (p) { return p.tipe === 'travel' && p.status !== 'Batal' && (p.tgl || '').indexOf(bln) === 0; }).reduce(function (s, p) { return s + p.pnp; }, 0);
  $('db-fee').textContent = fmtRp(C.unpaidFee(DATA, 'Rahmad') + C.unpaidFee(DATA, 'Saka'));
  $('db-biaya').textContent = fmtRp(lr.totalPengeluaran);
  $('db-log').innerHTML = DATA.logs.slice(0, 4).map(function (l) { return '<div class="log-item"><div class="log-dot" style="background:' + escH(l.color) + '"></div><div><div style="font-size:10px;font-weight:600">' + escH(l.aksi) + '</div><div style="font-size:9px;color:var(--mt)">' + escH(l.waktu) + '</div></div></div>'; }).join('') || '<div style="font-size:10px;color:var(--mt);text-align:center;padding:10px">Belum ada aktivitas.</div>';
  renderBackupInfo();
}

/* ── LAPORAN BULANAN ── */
function blnYm() { return $('bln-pick').value || getToday().slice(0, 7); }
function renderBulanan() {
  if (!DATA) return;
  var ym = blnYm(), r = C.monthReport(DATA, ym), lk = DATA.settings.lockedMonths.indexOf(ym) !== -1;
  $('bln-lock').innerHTML = lk ? '<i class="ti ti-lock-open"></i> Buka kunci' : '<i class="ti ti-lock"></i> Kunci ' + escH(namaPeriode(ym));
  $('bln-lock').style.background = lk ? 'var(--dn)' : 'var(--pr)';
  var cmp = function (a, b, upIsBad) { var d = a - b, good = upIsBad ? d <= 0 : d >= 0; return '<span style="font-size:9px;color:' + (good ? '#2ecc71' : '#ffd0d0') + '">' + (d >= 0 ? '▲ ' : '▼ ') + fmtRp(Math.abs(d)) + ' vs ' + escH(namaPeriode(r.prevYm)) + '</span>'; };
  var up = r.lr.laba >= 0;
  $('bln-content').innerHTML =
    (lk ? '<div class="conflict-box show" style="margin-bottom:9px"><i class="ti ti-lock"></i><div>Bulan ini terkunci. Transaksi bertanggal ' + escH(namaPeriode(ym)) + ' tidak bisa ditambah, dihapus, atau diubah.</div></div>' : '') +
    '<div class="laba-box ' + (up ? 'profit' : 'loss') + '" style="color:#fff"><div style="font-size:9px;opacity:.8">Laba bersih ' + escH(namaPeriode(ym)) + '</div><div style="font-size:24px;font-weight:700;margin:3px 0">' + fmtRp(r.lr.laba) + '</div>' + cmp(r.lr.laba, r.prevLr.laba) +
    '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px"><div><div style="font-size:8px;opacity:.75">Setoran</div><div style="font-size:12px;font-weight:700">' + fmtRp(r.lr.pendapatan) + '</div>' + cmp(r.lr.pendapatan, r.prevLr.pendapatan) + '</div>' +
    '<div><div style="font-size:8px;opacity:.75">Pengeluaran</div><div style="font-size:12px;font-weight:700">' + fmtRp(r.lr.totalPengeluaran) + '</div>' + cmp(r.lr.totalPengeluaran, r.prevLr.totalPengeluaran, true) + '</div></div></div>' +
    '<div class="sg">' + [['Trip Travel', r.trips, 'b'], ['Penumpang', r.pnp, 'a'], ['Hari Rental', r.hariRental, 'g'], ['Pesanan Batal', r.batal, 'r']].map(function (x) { return '<div class="st"><div class="slbl">' + x[0] + '</div><div class="sv ' + x[2] + '">' + x[1] + '</div></div>'; }).join('') + '</div>' +
    '<div class="sec">Per Supir</div>' + C.DRIVERS.map(function (d) {
      var x = r.perDriver[d], row = function (l, v) { return '<div class="row-sb"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; };
      return '<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div class="drv-av ' + avCls(d) + '" style="width:28px;height:28px;font-size:10px">' + ini(d) + '</div><b style="font-size:12px">' + d + '</b></div>' +
        row('Setoran (kotor)', fmtRp(x.setoran)) + row('Setoran bersih', fmtRp(x.bersih)) + row('Penumpang', x.pnp) + row('Hari rental', x.hari) + row('Fee', fmtRp(x.fee)) + row('Kasbon', fmtRp(x.kasbon)) + row('Gaji dibayar', fmtRp(x.gaji)) +
        '<button onclick="openTripReport(\'' + d + '\', \'' + ym + '\')" class="abtn abtn-e" style="font-size:10px;padding:4px 10px;margin-top:6px"><i class="ti ti-route"></i> Laporan trip</button></div>';
    }).join('') +
    '<div class="sec">Pengeluaran per Kategori</div><div class="card">' + (Object.keys(r.lr.pengeluaranByKat).map(function (k) { return '<div class="row-sb"><span class="rl">' + escH(k) + '</span><span class="rv" style="color:var(--dn)">' + fmtRp(r.lr.pengeluaranByKat[k]) + '</span></div>'; }).join('') || '<div class="rl">Tidak ada pengeluaran.</div>') +
    '<div class="divider"></div><div class="row-sb"><b style="font-size:11px">Total</b><b style="color:var(--dn)">' + fmtRp(r.lr.totalPengeluaran) + '</b></div></div>' +
    '<div class="sec">Rincian per Hari</div><div style="overflow-x:auto;border-radius:9px;border:.5px solid var(--bd);background:var(--cd)"><table class="servis-tbl"><thead><tr><th>Tanggal</th><th style="text-align:right">Setoran</th><th style="text-align:right">Pengeluaran</th><th style="text-align:right">Saldo</th></tr></thead><tbody>' +
    (r.daily.map(function (d) { return '<tr><td>' + escH(d.tgl.slice(8) + '/' + d.tgl.slice(5, 7)) + '</td><td style="text-align:right;color:var(--sc)">' + fmtRp(d.setoran) + '</td><td style="text-align:right;color:var(--dn)">' + fmtRp(d.pengeluaran) + '</td><td style="text-align:right;font-weight:700">' + fmtRp(d.saldo) + '</td></tr>'; }).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--mt)">Belum ada transaksi.</td></tr>') +
    '</tbody></table></div>';
}
function toggleMonthLock() {
  var ym = blnYm(), lm = DATA.settings.lockedMonths, i = lm.indexOf(ym);
  if (i === -1) {
    confirmM('Kunci ' + namaPeriode(ym) + '?', 'Setelah dikunci, setoran, pengeluaran, gaji, kasbon, dan pembatalan bertanggal ' + namaPeriode(ym) + ' tidak bisa diubah sampai kuncinya dibuka.', 'Ya, kunci', function () {
      lm.push(ym); addLog('sistem', 'Bulan dikunci', namaPeriode(ym), '#e8a020'); persist(); renderBulanan(); renderLaporan(); renderRekon(); T(namaPeriode(ym) + ' dikunci');
    });
  } else {
    confirmM('Buka kunci ' + namaPeriode(ym) + '?', 'Transaksi bulan ' + namaPeriode(ym) + ' akan bisa diubah lagi. Lanjutkan?', 'Ya, buka kunci', function () {
      lm.splice(lm.indexOf(ym), 1); addLog('sistem', 'Kunci bulan dibuka', namaPeriode(ym), '#e8a020'); persist(); renderBulanan(); renderLaporan(); renderRekon(); T('Kunci ' + namaPeriode(ym) + ' dibuka');
    });
  }
}
function exportBulananPDF() {
  var ym = blnYm();
  S.shareMonthPdf('HAMCO_Laporan_Bulanan_' + ym + '.pdf', C.monthReport(DATA, ym), { namaBulan: namaPeriode(ym), dicetak: C.formatDateId(getToday()) })
    .then(function () { T('PDF siap dibagikan'); }, function () { T('PDF batal / gagal dibuat', 'err'); });
}
function exportBulananExcel() { var ym = blnYm(); exportExcel(ym + '-01', ym + '-31', 'all'); }

/* ── LAPORAN TRIP SUPIR ── */
function openTripReport(drv, ym) {
  var text = C.tripReportText(C.driverTrips(DATA, drv, ym), drv, ym);
  $('m-title').textContent = 'Laporan Trip ' + drv; $('m-sub').textContent = namaPeriode(ym);
  $('m-body').innerHTML = '<pre style="white-space:pre-wrap;font-family:inherit;font-size:11px;background:var(--bg);border-radius:8px;padding:10px;margin-bottom:9px;max-height:50vh;overflow:auto">' + escH(text) + '</pre>' +
    '<button class="btn-pr wa-btn" id="tr-share"><i class="ti ti-brand-whatsapp"></i> Bagikan ke supir (WA)</button>' +
    '<button class="btn-pr" id="tr-pdf" style="background:#c0392b;margin-top:6px"><i class="ti ti-file-type-pdf"></i> Bagikan sebagai PDF</button>' +
    '<button class="btn-pr" style="background:#eee;color:#333;margin-top:6px" onclick="closeM()">Tutup</button>';
  $('tr-pdf').onclick = function () {
    S.shareTripPdf('HAMCO_Laporan_Trip_' + drv + '_' + ym + '.pdf', C.driverTrips(DATA, drv, ym), { driver: drv, namaBulan: namaPeriode(ym), dicetak: C.formatDateId(getToday()) })
      .catch(function () { T('PDF gagal dibuat', 'err'); });
  };
  $('tr-share').onclick = function () { S.shareText(text, 'Laporan trip ' + drv).then(function (r) { if (r === 'copied') T('Laporan trip disalin'); }, function () {}); };
  $('mov').classList.remove('h');
}

/* ── MEMBER ── */
var MEMBER_ERR = { NAME_REQUIRED: 'Nama wajib diisi', PHONE_INVALID: 'Nomor HP tidak valid. Contoh: 081234567890', HP_TAKEN: 'No. HP ini sudah terdaftar sebagai member' };
function daftarMember() {
  var r = C.registerMember(DATA, { nama: $('mb-nama').value, hp: $('mb-hp').value, now: new Date().toISOString() });
  if (!r.ok) { var ex = r.error === 'HP_TAKEN' ? C.memberByHp(DATA, $('mb-hp').value) : null; T(MEMBER_ERR[r.error] + (ex ? ' (' + ex.id + ' · ' + ex.nama + ')' : ''), 'err'); return; }
  addLog('sistem', 'Member baru ' + r.member.id, r.member.nama, '#6b21a8'); persist();
  $('mb-nama').value = ''; $('mb-hp').value = ''; renderMember(); T('Member ' + r.member.id + ' terdaftar');
}
function dots(st) { var n = st.available > 0 ? 5 : st.progress, h = ''; for (var i = 0; i < 5; i++) h += '<span style="display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:3px;background:' + (i < n ? '#6b21a8' : '#e9ddf7') + '"></span>'; return h; }
function renderMember() {
  if (!DATA) return;
  var q = $('mb-cari').value.trim().toLowerCase();
  var list = DATA.members.filter(function (m) { return !q || (m.nama + ' ' + m.hp + ' ' + m.id).toLowerCase().indexOf(q) !== -1; }).slice().reverse();
  $('mb-list').innerHTML = list.length ? list.map(function (m) {
    var st = C.memberStats(DATA, m.id);
    return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><div style="font-size:12px;font-weight:700">' + escH(m.id) + ' · ' + escH(m.nama) + '</div><div style="font-size:10px;color:var(--mt)">' + escH(m.hp) + '</div></div>' +
      (st.available ? '<span class="pill" style="background:#6b21a8;color:#fff">🎁 ' + st.available + ' kursi Rp 50.000</span>' : '') + '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin:8px 0">' + dots(st) + '<span style="font-size:11px;font-weight:700;color:#6b21a8">' + (st.available ? '5/5' : st.progress + '/5') + ' kursi</span></div>' +
      '<div style="display:flex;gap:6px"><button class="abtn" style="font-size:10px;padding:4px 10px;color:#128c4a" onclick="waMember(\'' + m.id + '\')"><i class="ti ti-brand-whatsapp"></i> Kirim WA</button>' +
      '<button class="abtn abtn-e" style="font-size:10px;padding:4px 10px" onclick="kartuMember(\'' + m.id + '\')"><i class="ti ti-id-badge"></i> Kartu</button>' +
      '<button class="abtn" style="font-size:10px;padding:4px 10px" onclick="editMember(\'' + m.id + '\')"><i class="ti ti-edit"></i> Edit</button></div></div>';
  }).join('') : '<div class="kosong"><i class="ti ti-id-badge"></i><div style="font-size:11px">' + (q ? 'Tidak ditemukan.' : 'Belum ada member.') + '</div></div>';
}
function memberOf(id) { return DATA.members.find(function (m) { return m.id === id; }); }
function waMember(id) {
  var m = memberOf(id); if (!m) return;
  S.openWhatsApp(m.hp, C.memberMessage(m, C.memberStats(DATA, id))).catch(function (e) { T(e.message || 'Tidak bisa membuka WhatsApp', 'err'); });
}
function kartuMember(id) {
  var m = memberOf(id); if (!m) return;
  S.shareText(C.memberCardText(m, C.memberStats(DATA, id)), 'Kartu member ' + m.id).then(function (r) { if (r === 'copied') T('Kartu member disalin'); }, function () {});
}

function memberHint() {
  var el = $('f-member'), hp = C.normalizePhone($('f-hp').value), m = hp ? C.memberByHp(DATA, hp) : null;
  if (!m) { el.innerHTML = ''; return; }
  var st = C.memberStats(DATA, m.id), next = st.available ? 'kursi berikutnya' : 'kursi ke-' + (5 - st.progress + 1) + ' dari sekarang';
  el.innerHTML = '<div class="pill" style="background:#f3e8ff;color:#6b21a8;display:block;padding:6px 9px;margin-bottom:7px;font-size:10px">Member ' + escH(m.id) + ' · ' + escH(m.nama) + ' · ' + st.progress + '/5 kursi · ' + next + ' otomatis Rp 50.000</div>';
}

function editMember(id) {
  var m = memberOf(id); if (!m) return;
  $('m-title').textContent = 'Edit member'; $('m-sub').textContent = m.id;
  $('m-body').innerHTML = '<div class="fg"><div class="fl">Nama lengkap</div><input class="fi" id="me-nama" value="' + escH(m.nama) + '"></div>' +
    '<div class="fg"><div class="fl">No. HP</div><input class="fi" type="tel" id="me-hp" value="' + escH(m.hp) + '"></div>' +
    '<div style="font-size:10px;color:var(--mt);margin-bottom:6px">Kalau No. HP diganti, pesanan lama member ini ikut pindah ke nomor baru supaya hitungannya tidak hilang.</div>' +
    '<button class="btn-pr" id="me-save">Simpan</button><button class="btn-dn" id="me-del">Hapus member</button>';
  $('me-save').onclick = function () {
    var r = C.updateMember(DATA, id, { nama: $('me-nama').value, hp: $('me-hp').value });
    if (!r.ok) { T(MEMBER_ERR[r.error] || 'Gagal', 'err'); return; }
    addLog('sistem', 'Member diubah ' + id, r.member.nama, '#6b21a8'); persist(); closeM(); renderMember(); T('Member ' + id + ' diperbarui');
  };
  $('me-del').onclick = function () {
    confirmM('Hapus member ' + m.id + '?', m.nama + ' tidak lagi jadi member. Pesanannya tetap ada, tapi hitungan kursinya hilang. Lanjutkan?', 'Ya, hapus', function () {
      C.deleteMember(DATA, id); addLog('sistem', 'Member dihapus ' + id, m.nama, '#e74c3c'); persist(); renderMember(); T('Member ' + id + ' dihapus', 'err');
    });
  };
  $('mov').classList.remove('h');
}

/* ── TOMBOL KEMBALI (Android) ── */
function htBack() {
  if (!$('mov').classList.contains('h')) { closeM(); return; }
  if (!$('pin-screen').classList.contains('h')) { S.exitApp && S.exitApp(); return; }
  if (!$('pg-dashboard').classList.contains('active')) { SW('dashboard'); return; }
  confirmM('Keluar dari aplikasi?', 'Semua data sudah tersimpan di HP.', 'Keluar', function () { S.exitApp && S.exitApp(); });
}

/* ── GANTI SUPIR ── */
var GANTI_ERR = { DRIVER_BUSY: 'Supir itu sudah bertugas di trip atau rental lain di waktu yang sama.', RENTAL_ACTIVE: 'Supir itu sedang rental di tanggal ini.', TRIP_DONE: 'Trip ini sudah Selesai, supir tidak bisa diganti.', INVALID: 'Pilihan supir tidak valid.', NOT_FOUND: 'Trip tidak ditemukan.' };
function gantiSupirForm(title, now, onSave) {
  $('m-title').textContent = title; $('m-sub').textContent = 'Supir sekarang: ' + now;
  $('m-body').innerHTML = '<div class="fg"><div class="fl">Supir pengganti</div><select class="fi" id="gs-drv">' + C.DRIVERS.map(function (d) { return '<option' + (d === now ? ' disabled' : ' selected') + '>' + d + '</option>'; }).join('') + '</select></div>' +
    '<div style="font-size:10px;color:var(--mt);margin-bottom:6px">Fee supir mengikuti supir yang tercatat saat setoran.</div><button class="btn-pr" id="gs-save">Simpan</button>';
  $('gs-save').onclick = function () { onSave($('gs-drv').value); };
  $('mov').classList.remove('h');
}
function gantiSupirTrip(k) {
  var t = tripFromKey(k);
  if (lockedOn(t.tgl)) { lockMsg(t.tgl); return; }
  var now = C.tripDriver(DATA, t);
  gantiSupirForm('Ganti supir trip ' + t.tgl + ' ' + t.jadwal, now, function (drv) {
    var r = C.changeTripDriver(DATA, t, drv);
    if (!r.ok) { T(GANTI_ERR[r.error] || 'Gagal', 'err'); return; }
    addLog('pesanan', 'Supir trip diganti ' + now + ' → ' + drv, t.tgl + ' ' + t.jadwal + ' · ' + carName(t.armada), '#e8a020'); persist();
    closeM(); renderP(); onTripChange(); T('Supir trip diganti ke ' + drv);
  });
}
function gantiSupirRental(id) {
  var p = DATA.pesanan.find(function (x) { return x.id === id; }); if (!p) return;
  if (lockedOn(p.mulai)) { lockMsg(p.mulai); return; }
  var now = p.driver;
  gantiSupirForm('Ganti supir rental ' + p.id, now, function (drv) {
    var r = C.changeRentalDriver(DATA, id, drv);
    if (!r.ok) { T(GANTI_ERR[r.error] || 'Gagal', 'err'); return; }
    addLog('pesanan', 'Supir rental diganti ' + now + ' → ' + drv, p.id, '#e8a020'); persist();
    closeM(); renderP(); T('Supir rental diganti ke ' + drv);
  });
}
