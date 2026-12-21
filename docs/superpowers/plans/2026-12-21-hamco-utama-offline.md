# Hamco Utama Offline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the owner's `hamco_trans_utama.html` into an offline APK with the changes in the v2 spec.

**Architecture:**
- The owner's markup, CSS and script stay close to the original, so the look and behaviour match:
  - markup in `index.html`
  - CSS in `src/legacy/style.css`
  - the script as a classic script, `public/legacy/app.js`, which keeps its inline `onclick` globals
- Every money and rule calculation moves into a pure, tested ES module, `src/legacy/calc.js`.
- A module bridge, `src/bridge.js`, exposes these on `window` before `app.js` boots:
  - `calc.js` as `HTCalc`
  - storage, backup, share and WhatsApp as `HTStore`
- All data is one JSON document, version 2, saved through the existing serialised `saveState` queue.

**Tech Stack:** Vite 6, Vitest, Capacitor 9 (filesystem, share, app-launcher), `@tabler/icons-webfont@2.44.0`, `jspdf`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-21-hamco-utama-offline-design.md`

## Global Constraints
- Everything works with no network.
- No ticket prices anywhere.
- Drivers are `Rahmad` and `Saka`.
- Cars:
  - `hiace`: "Hiace", 9 seats
  - `hyundai`: "Hyundai", 7 seats
- Routes: `Lubuk Sikaping - Padang` and `Padang - Lubuk Sikaping`.
- Times: `10.00 - Pagi` and `17.00 - Sore`.
- Fees: `FEE_TV = 5000` per passenger; `FEE_RT = 100000` per day.
- The UI is in Indonesian.

## Review Focus
1. **Gaji consistency.** The Bayar Gaji amount must equal the card's Sisa, kasbon included.
2. **Seat conflicts.** 10.00 and 17.00 are separate trips. A car or driver can't be on both directions at the same date and time.
3. **Backups.** A v1 backup file or another app's file is rejected on restore, and the data is unchanged.
4. **Fee on setoran.** Fee is counted once per order. A second setoran can't include an order already covered.
5. **Persistence.** PIN, locks and everything else survive an app restart.

### Task 1: Pure calculations (`src/legacy/calc.js`, `tests/calc.test.js`)

**Produces** (all pure; `data` is the v2 document):
- `emptyData()`
- `validateData(obj): boolean`
- `serializeBackup(data, now)` / `parseBackup(text)`, with `app: 'hamco-trans'` and `version: 2`; v1 or other files give `BACKUP_INVALID`
- `rentalDays(mulai, selesai)`: inclusive day count, minimum 1
- `bookedSeats(data, {tgl, rute, jadwal, armada}, skipId)`
- `tripDriver(data, trip)`: the driver of an existing trip, or null
- `travelConflict(data, {tgl, rute, jadwal, armada, driver})`: returns null, `'CAR_BUSY'`, `'DRIVER_BUSY'`, `'DRIVER_TRIP'` or `'RENTAL_ACTIVE'`
- `rentalConflict(data, {armada, driver, mulai, selesai})`
- `uncoveredOrders(data, driver, tgl, tipe)`
- `feeFor(order)`: `5000 * pnp` for travel, `100000 * days` for rental
- `unpaidFee(data, driver)`
- `kasbonSinceLastGaji(data, driver)`
- `gajiNet(data, driver)`
- `gajiSisa(data, driver)`
- `labaRugi(data, {dari, sampai, driver})`, returning `{pendapatan, biayaPerjalanan, pengeluaranByKat, totalPengeluaran, laba, travel, rental}`

Steps: write the failing tests (one per function, with the spec's values), run them and see them fail, implement, see them pass, commit.

### Task 2: Storage for v2 (`src/platform/persist.js`, `src/platform/device.js`)
- The decode step uses `calc.parseBackup`. The old v1 domain modules and the v1 UI are deleted.
- Add `shareFile(name, text, mime)`, which on the phone writes to `Cache` and shares, and in the browser downloads.
- Add `sharePdf(name, base64)`.
- Update the existing persist tests for the v2 shape.
- Run the tests, then commit.

### Task 3: Bridge and offline assets
- `src/bridge.js` sets `window.HTCalc` and `window.HTStore`, then dispatches `ht-ready`.
- `HTStore` has `load`, `save`, `autoBackup`, `shareBackup`, `restoreFromText`, `shareFile`, `sharePdf`, `openWhatsApp` and `shareText`.
- The Tabler webfont CSS is imported from npm.
- `index.html` holds the owner's markup, edited per the spec, and loads `legacy/app.js` after the bridge.

### Task 4: Convert `app.js`
- Remove Supabase and `sbReq`. Each `sv*` function becomes `persist()`, which saves the whole document; `loadAll` reads from `HTStore.load`.
- Replace drivers, cars, seat layouts and routes per the spec. Remove pricing, servis, piutang and the Armada tab.
- Setoran becomes admin-entered. The form has:
  - driver, date, type
  - checkboxes for the orders it covers (`uncoveredOrders`)
  - kotor
  - biaya rows
  - bersih
- Saving a setoran records it as confirmed and runs `hitungFee`.
- Gaji, kasbon, laporan and LR use `HTCalc`.
- Persist PIN and locks.
- Add a WA ticket and a manifest share on each pesanan group, and a backup card in Kontrol.
- Excel and PDF go through `HTStore`.
- Fix the stray top-level code.

### Task 5: Browser e2e (`e2e/utama_check.py`) and preview
Walk through: PIN → travel booking → conflict → rental → setoran with fee → kasbon → bayar gaji (amount = Sisa) → laba rugi → restart persistence → backup restore → bad file rejected. Then update the preview artifact.

### Task 6: Final review
Review the whole branch, fix the findings, then hand back.
