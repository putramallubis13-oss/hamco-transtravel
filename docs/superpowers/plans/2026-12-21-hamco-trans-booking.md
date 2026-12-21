# Hamco Trans Booking (offline) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline Android app (APK) that one admin uses to book seats on Hamco Trans trips between Lubuk Sikaping and Padang, send tickets by WhatsApp, share manifests and back up data.

**Architecture:** A single-page web app in vanilla JS (ES modules), wrapped as an Android APK with Capacitor. All rules live in pure modules under `src/domain/`, with unit tests. Phone features (file storage, sharing, opening WhatsApp) sit behind one thin adapter, `src/platform/`, which falls back to browser behaviour so the preview can run as a web page. All data is one JSON document, saved to the app's private storage.

**Tech Stack:** Vite 6, Vitest, Capacitor 9 (`@capacitor/core`, `@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/app-launcher`), GitHub Actions (JDK 21, Android SDK) for the APK.

**Spec:** `docs/superpowers/specs/2026-12-21-hamco-trans-booking-design.md`

## Global Constraints

- The whole UI is in Indonesian.
- Everything except sending through WhatsApp works with no network. No server, no network calls, no CDN fonts or scripts.
- No prices or payments anywhere, including tickets and manifests.
- Routes: `LBS-PDG` = "Lubuk Sikaping → Padang", `PDG-LBS` = "Padang → Lubuk Sikaping".
- Times: `10:00` and `17:00`. Every date has these 4 trips. Any date can be booked.
- Cars: `hiace` = "Hiace", 9 seats; `hyundai` = "Hyundai", 7 seats.
- Drivers: `rahmad` = "Rahmad", `saka` = "Saka".
- Seat layouts (driver on the right, seat 1 to the driver's left):
  - Hiace rows: `[1, DRIVER] [2,3] [4,5,6] [7,8,9]`
  - Hyundai rows: `[1, DRIVER] [2,3] [4,5] [6,7]`
- Data lives in app-private storage (`Directory.Data`), never in localStorage, on the phone.
- Every release APK is signed with the same keystore, kept in GitHub Secrets.
- Android app id: `id.hamcotrans.booking`. App name: "Hamco Trans".

## Review Focus

1. **Phone numbers typed in odd ways.** Inputs like `+62 812-3456-7890`, `0812 3456 7890` or `62812...` are accepted and normalised. Fewer than 10 or more than 14 digits is rejected with a clear message. (Task 4)
2. **A bad file chosen on restore.** A non-JSON file, another app's JSON, or a newer backup version is rejected, and the current data stays untouched. (Task 5)
3. **The app is killed mid-save.** The save writes a temp file and then renames it. A leftover temp file never replaces good data. (Task 6)
4. **Moving or reassigning onto a taken seat.** Moving a booking to its own seat is a no-op. A taken seat, or switching the car when the high seats are occupied, is refused. (Tasks 2, 3)
5. **Names with `&`, `#`, emoji or newlines in tickets.** The WhatsApp text arrives intact (URL-encoded). (Task 4)

---

## File Structure

```
package.json, vite.config.js, index.html, capacitor.config.json
src/main.js                 app start: load state, render, autosave, auto-backup check
src/domain/fleet.js         constants: CARS, DRIVERS, ROUTES, TIMES, layouts, tripKey helpers
src/domain/trips.js         assign car/driver to a trip, conflict rules
src/domain/bookings.js      create / cancel / move bookings
src/domain/text.js          phone normalising, ticket text, manifest text
src/domain/backup.js        serialize/parse/validate backups, due checks, pruning
src/domain/messages.js      error code → Indonesian message
src/platform/persist.js     loadState / saveState (Filesystem or localStorage fallback)
src/platform/device.js      openWhatsApp, shareText, writeAutoBackup, shareBackup, listAutoBackups
src/ui/router.js, ui/dates.js, ui/trip.js, ui/booking.js, ui/backup.js, ui/style.css
tests/*.test.js             Vitest unit tests, one per domain module
.github/workflows/android.yml
```

**State shape (shared by every task):**

```js
{
  version: 1,
  trips:    { [tripKey]: { carId: 'hiace'|'hyundai', driverId: 'rahmad'|'saka' } },
  bookings: [ { id: string, tripKey: string, seat: number, name: string, phone: string /* 08… */, createdAt: string /* ISO */ } ],
  meta:     { lastAutoBackup: string|null, lastShareBackup: string|null }
}
// tripKey = `${date}|${routeId}|${time}`, e.g. '2026-12-24|LBS-PDG|10:00'
```

All domain functions are pure. They return `{ ok: true, state }` or `{ ok: false, error: '<code>' }` and never mutate their input.

---

### Task 1: Project scaffold and fleet constants

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/domain/fleet.js`, `src/domain/messages.js`, `.gitignore`
- Test: `tests/fleet.test.js`

**Interfaces:**
- Produces:
  - `CARS: { hiace: {name, seats:9, rows}, hyundai: {name, seats:7, rows} }`. In `rows`, `'D'` marks the driver.
  - `DRIVERS`, `ROUTES`, `TIMES`
  - `tripKey(date, routeId, time): string`
  - `parseTripKey(key): {date, routeId, time}`
  - `tripsForDate(date): string[]`, which returns 4 keys in the order LBS-PDG 10:00, LBS-PDG 17:00, PDG-LBS 10:00, PDG-LBS 17:00
  - `emptyState(): State`
  - `message(code): string`

- [ ] **Step 1:** `git init`, `npm init -y`, then install `vite vitest` as dev dependencies. Add the scripts `"dev": "vite"`, `"build": "vite build"`, `"test": "vitest run"`.
- [ ] **Step 2: Write the failing tests**

```js
test('hiace layout', () => expect(CARS.hiace.rows).toEqual([[1,'D'],[2,3],[4,5,6],[7,8,9]]));
test('hyundai layout', () => expect(CARS.hyundai.rows).toEqual([[1,'D'],[2,3],[4,5],[6,7]]));
test('seat counts match rows', () => { for (const c of Object.values(CARS)) expect(c.rows.flat().filter(n => n !== 'D').length).toBe(c.seats); });
test('tripsForDate', () => expect(tripsForDate('2026-12-24')).toEqual(['2026-12-24|LBS-PDG|10:00','2026-12-24|LBS-PDG|17:00','2026-12-24|PDG-LBS|10:00','2026-12-24|PDG-LBS|17:00']));
test('parseTripKey round-trips', () => expect(parseTripKey(tripKey('2026-12-24','PDG-LBS','17:00'))).toEqual({date:'2026-12-24',routeId:'PDG-LBS',time:'17:00'}));
test('emptyState', () => expect(emptyState()).toEqual({version:1,trips:{},bookings:[],meta:{lastAutoBackup:null,lastShareBackup:null}}));
```

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, the module is not found.
- [ ] **Step 4:** Implement `fleet.js` and `messages.js` with the values from Global Constraints. `messages.js` maps every error code used in Tasks 2–5 to one Indonesian sentence. An unknown code maps to "Terjadi kesalahan."
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit with the message "scaffold and fleet constants".

### Task 2: Trip assignment rules

**Files:** Create `src/domain/trips.js`. Test: `tests/trips.test.js`.

**Interfaces:**
- Consumes: `CARS`, `parseTripKey`, `emptyState` from Task 1.
- Produces:
  - `assignTrip(state, tripKey, carId, driverId): Result`
  - `getTrip(state, tripKey): {carId, driverId} | null`
  - Error codes: `CAR_BUSY`, `DRIVER_BUSY`, `SEATS_OCCUPIED`

Rules:
- Another trip on the same date and time (the opposite route) must not have the same car or driver.
- Switching to a car with fewer seats is refused if any booking on this trip has `seat > CARS[newCar].seats`.
- Reassigning the same trip to the same car and driver is OK.

- [ ] **Step 1: Write the failing tests**
  - `assigns an empty trip`
  - `CAR_BUSY when hiace already on PDG-LBS 10:00 same date`
  - `DRIVER_BUSY likewise for rahmad`
  - `same car allowed at 10:00 and 17:00`
  - `same car allowed on another date`
  - `SEATS_OCCUPIED when switching hiace→hyundai with a booking on seat 8`
  - `switching hiace→hyundai allowed when only seats ≤7 are booked`
  - `input state not mutated` (deep-freeze the input)
- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement `assignTrip` and `getTrip`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit with the message "trip assignment rules".

### Task 3: Bookings

**Files:** Create `src/domain/bookings.js`. Test: `tests/bookings.test.js`.

**Interfaces:**
- Consumes: `getTrip` (Task 2), `normalizePhone` (Task 4). Build Task 4 first, or stub it in a test with the same signature.
- Produces:
  - `createBooking(state, {tripKey, seat, name, phone}, now = new Date()): Result`. A new booking's id is `crypto.randomUUID()`.
  - `cancelBooking(state, bookingId): Result`, which removes the record
  - `moveBooking(state, bookingId, {tripKey, seat}): Result`
  - `bookingsForTrip(state, tripKey): Booking[]`, sorted by seat
  - `seatTaken(state, tripKey, seat): Booking | null`
  - Error codes: `TRIP_UNASSIGNED`, `SEAT_TAKEN`, `SEAT_INVALID`, `NAME_REQUIRED`, `PHONE_INVALID`, `NOT_FOUND`

- [ ] **Step 1: Write the failing tests**
  - `creates booking, phone stored as 08…`
  - `TRIP_UNASSIGNED on unassigned trip`
  - `SEAT_TAKEN when seat booked`
  - `SEAT_INVALID for seat 8 on hyundai and seat 0`
  - `NAME_REQUIRED for blank or whitespace name`; names are trimmed
  - `PHONE_INVALID for '0812'`
  - `same phone can book two seats`
  - `cancel frees the seat`
  - `move to another seat same trip`
  - `move to another date's trip`
  - `move onto own seat is ok and changes nothing`
  - `move SEAT_TAKEN / TRIP_UNASSIGNED / SEAT_INVALID on target`
  - `NOT_FOUND for unknown id`
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5:** Commit with the message "bookings".

### Task 4: Phone numbers, ticket text, manifest text

**Files:** Create `src/domain/text.js`. Test: `tests/text.test.js`.

**Interfaces:**
- Consumes: `CARS`, `DRIVERS`, `ROUTES`, `parseTripKey`.
- Produces:
  - `normalizePhone(input): string | null`, which returns a `08…` number with 10–14 digits, or null
  - `toWaNumber(phone08): string`, which returns `62…`
  - `formatDateId(date): string`, e.g. `'Kamis, 24 Desember 2026'`, using a hard-coded Indonesian day and month table (not `Intl`, which can differ between WebViews)
  - `ticketText(state, booking): string`
  - `manifestText(state, tripKey): string`

The ticket has exactly these lines (fill in the values, no price):

```
*TIKET HAMCO TRANS*
Nama: {name}
Tanggal: {formatDateId}
Jam: {time} WIB
Rute: {route name}
Kursi: {seat}
Mobil: {car name}
Supir: {driver name}
Terima kasih.
```

The manifest has a header line `*DAFTAR PENUMPANG HAMCO TRANS*`, then the date, time, route, car and driver lines, then one line per booked seat in seat order (`{seat}. {name} - {phone}`), and finally `Total: {n}/{seats} kursi`.

- [ ] **Step 1: Write the failing tests**
  - `normalizePhone`:
    - `'+62 812-3456-7890'` → `'081234567890'`
    - `'0812 3456 7890'` → same
    - `'6281234567890'` → same
    - `'812345678'` → null
    - `'0812345'` → null
    - 15 digits → null
  - `toWaNumber('081234567890')` → `'6281234567890'`
  - `formatDateId('2026-12-24')` → `'Kamis, 24 Desember 2026'`
  - `ticketText` matches the exact template for a sample booking and contains no "Rp" or "harga"
  - `ticketText` keeps a name like `'Ani & Budi #1 😀'` unchanged
  - `manifestText` lists seats in order, and an empty trip shows `Total: 0/9 kursi`
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5:** Commit with the message "ticket and manifest text".

### Task 5: Backup logic (pure)

**Files:** Create `src/domain/backup.js`. Test: `tests/backup.test.js`.

**Interfaces:**
- Produces:
  - `serializeBackup(state, now): string`, which returns JSON `{app:'hamco-trans', version:1, createdAt, state}`
  - `parseBackup(text): {ok:true, state} | {ok:false, error:'BACKUP_INVALID'|'BACKUP_NEWER'}`
  - `backupFileName(now): string`, e.g. `'hamco-backup-2026-12-21.json'`
  - `isAutoBackupDue(meta, now): boolean`, true when `lastAutoBackup` is null or 7 or more days old
  - `isShareReminderDue(meta, now): boolean`, true when `lastShareBackup` is null or 30 or more days old
  - `filesToPrune(names, keep = 4): string[]`, which returns the oldest `hamco-backup-*.json` beyond 4 and ignores other files

- [ ] **Step 1: Write the failing tests**
  - Round trip: `parseBackup(serializeBackup(s))` returns `s`
  - `BACKUP_INVALID` for:
    - `'not json'`
    - `'{}'`
    - `{app:'other'}`
    - a state missing `bookings`
    - a booking with a seat that is not a number
  - `BACKUP_NEWER` for `version: 2`
  - `isAutoBackupDue`: null → true; 6 days → false; 7 days → true
  - `isShareReminderDue`: 29 days → false; 30 days → true
  - `filesToPrune`: with 6 dated files plus `'notes.txt'`, it returns the 2 oldest
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3:** Implement the functions.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5:** Commit with the message "backup logic".

### Task 6: Platform adapters (persistence, sharing, WhatsApp, backup files)

**Files:** Create `src/platform/persist.js` and `src/platform/device.js`. Test: `tests/persist.test.js` (with the Filesystem mocked).

**Interfaces:**
- Consumes: `emptyState`, `serializeBackup`, `backupFileName`, `filesToPrune`.
- Produces:
  - `loadState(): Promise<State>`
  - `saveState(state): Promise<void>`
  - `openWhatsApp(phone08, text): Promise<void>`
  - `shareText(text): Promise<void>`
  - `writeAutoBackup(state, now): Promise<void>`
  - `shareBackup(state, now): Promise<void>`

How it works:
- `Capacitor.isNativePlatform()` decides between the native path and the browser fallback.
- **Native:**
  - State lives in `Directory.Data/state.json`. A save writes `state.tmp.json` and then calls `Filesystem.rename` over `state.json`. On load, only `state.json` is read.
  - WhatsApp opens with `AppLauncher.openUrl({url: 'whatsapp://send?phone=62…&text=' + encodeURIComponent(text)})`.
  - Auto-backups are written to `Directory.Documents`, path `HamcoTrans/<backupFileName>` with `recursive: true`. Old backups are then deleted using `filesToPrune(readdir)`.
  - `shareBackup` writes the file to `Directory.Cache`, then calls `Share.share({files:[uri]})`.
- **Browser:**
  - State goes to localStorage key `hamco-state`.
  - WhatsApp opens with `window.open('https://wa.me/62…?text=…')`.
  - `shareText` uses `navigator.share`, falling back to the clipboard.
  - Backup files are downloaded with an `<a download>`.
- Restore is not in this module. The UI uses `<input type="file" accept="application/json,.json">` and `parseBackup`. That works both in the browser and in the Capacitor WebView.

- [ ] **Step 1: Write the failing tests** (mock `@capacitor/filesystem` and `@capacitor/core` with `vi.mock`)
  - `loadState returns emptyState when no file`
  - `saveState writes tmp then renames`
  - `loadState ignores a leftover state.tmp.json`
  - `loadState returns emptyState and keeps the bad file as state.corrupt.json when state.json is not valid JSON`
- [ ] **Step 2:** Run the tests. Expected: they fail.
- [ ] **Step 3:** Install the Capacitor packages named in Tech Stack, then implement both modules.
- [ ] **Step 4:** Run the tests. Expected: they pass.
- [ ] **Step 5:** Commit with the message "platform adapters".

### Task 7: UI — dates, trips, seat map, booking actions

**Files:** Create `src/main.js`, `src/ui/router.js`, `src/ui/dates.js`, `src/ui/trip.js`, `src/ui/booking.js`, `src/ui/style.css`. Modify `index.html`.

**Interfaces:**
- Consumes: everything from Tasks 1–6.
- Produces: `render()`. Every action goes through `apply(result)`: on `ok` it swaps the state, calls `saveState`, then re-renders; on an error it shows `message(error)` in a toast.

Screens (hash routes):
- **`#/` (home).**
  - A date picker that defaults to today, with ◀ ▶ buttons for the previous and next day.
  - Four trip cards. Each card shows the route, the time, the car and driver (or "Belum diatur"), and how many seats are filled.
- **`#/trip/<key>` (one trip).**
  - If no car and driver are set yet, a form to pick them comes first (`assignTrip`). A "Ganti mobil/supir" button lets the admin change them later.
  - The seat map is drawn from `CARS[car].rows`:
    - The driver cell is grey and labelled "Supir".
    - Empty seats are white, taken seats are green with the first name shown.
  - A "Bagikan daftar penumpang" button calls `shareText(manifestText)`.
- **Tapping an empty seat** opens a booking sheet with name and phone fields. "Simpan" calls `createBooking`. After saving, the sheet offers "Kirim tiket WA".
- **Tapping a taken seat** opens a sheet with the passenger's details and these actions:
  - "Kirim tiket WA"
  - "Pindah kursi/jadwal", which picks the target date, trip and seat, then calls `moveBooking`
  - "Batalkan", which asks for confirmation and then calls `cancelBooking`
- **Layout:** touch targets at least 48px, readable on a 360px-wide screen, system fonts only.

- [ ] **Step 1:** Implement the screens.
- [ ] **Step 2:** Run `npm run build`. Expected: the build succeeds with no errors.
- [ ] **Step 3: Check in a headless browser (Playwright) at 360×740**
  - Assign Hiace and Rahmad to 24 Dec, LBS-PDG 10:00.
  - Book seat 1, then reload the page: the booking is still there.
  - Assign Hiace to PDG-LBS 10:00 on the same date: the CAR_BUSY toast appears.
  - Move the booking to seat 5.
  - Cancel the booking.
  - Take screenshots and look at them.
- [ ] **Step 4:** Publish the built page as a preview artifact for the owner to try on their phone.
- [ ] **Step 5:** Commit with the message "booking UI".

### Task 8: UI — backup screen and auto-backup

**Files:** Create `src/ui/backup.js`. Modify `src/main.js` and `src/ui/router.js`.

**Interfaces:**
- Consumes: `isAutoBackupDue`, `isShareReminderDue`, `writeAutoBackup`, `shareBackup`, `parseBackup`.

Behaviour:
- **On app start:**
  - If `isAutoBackupDue`, call `writeAutoBackup` and set `meta.lastAutoBackup`. On failure, show a toast and leave the date as it is.
  - If `isShareReminderDue`, show a banner on the home screen: "Sudah lama tidak mengirim cadangan ke luar HP."
- **`#/backup`** shows:
  - The dates of the last auto-backup and the last shared backup
  - "Buat cadangan sekarang", which calls `writeAutoBackup`
  - "Bagikan cadangan" (WA/Drive), which calls `shareBackup` and sets `meta.lastShareBackup`
  - "Pulihkan dari file", which opens the file input, then `parseBackup`, then a confirmation dialog ("Data di HP ini akan diganti…"), then replaces the state and saves it. On a parse error the toast shows the message and the data is unchanged.

- [ ] **Step 1:** Implement the screen.
- [ ] **Step 2: Check in a headless browser**
  - Restore a valid exported file: the data is replaced.
  - Restore a `.txt` file renamed to `.json`: the BACKUP_INVALID toast appears and the bookings are unchanged.
  - Run with `lastShareBackup` 31 days ago: the banner shows.
- [ ] **Step 3:** Commit with the message "backup screen".

### Task 9: Android wrap and GitHub Actions APK

**Files:** Create `capacitor.config.json` and `.github/workflows/android.yml`. Generate `android/` with `npx cap add android` and commit it.

Details:
- `capacitor.config.json`: `{appId:'id.hamcotrans.booking', appName:'Hamco Trans', webDir:'dist'}`.
- The workflow runs on push to `main` and on `workflow_dispatch`. Its steps, in order:
  1. Set up Node and JDK 21
  2. `npm ci`
  3. `npm test`
  4. `npm run build`
  5. `npx cap sync android`
  6. Decode the base64 `KEYSTORE_B64` secret to a file
  7. `./gradlew assembleRelease` with the signing config read from the env vars `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`
  8. Upload `app-release.apk` as an artifact
- The keystore is generated locally with `keytool`. It is given to the owner as a file to keep safe, and added to the repo secrets. The passwords are never written in chat or committed.
- The GitHub repo is the owner's, connected through the GitHub connection. The code is pushed after the owner creates the empty repo.

- [ ] **Step 1:** Add Capacitor Android, the signing config in `android/app/build.gradle` (read from env), and the workflow.
- [ ] **Step 2:** Push. Expected: the Actions run is green and the artifact contains `app-release.apk`.
- [ ] **Step 3:** Run `apksigner verify --print-certs` in the workflow log. Expected: the certificate matches the keystore.
- [ ] **Step 4:** Commit with the message "android build".

### Task 10: Acceptance test on the admin's phone (owner + Claude)

Run the spec's "Uji terima di HP" checklist with fake data. Claude gives the owner a step-by-step list, and the owner reports the result for each step:

1. Install the APK.
2. Assign a car and driver, book 3 seats, send a WA ticket (with mobile data off, then on).
3. Move one booking and cancel one.
4. Share the manifest.
5. Make a backup, then confirm the `Documents/HamcoTrans` file exists.
6. Uninstall, reinstall, restore that file through the picker.
7. Confirm every booking is back.
8. Install a newer APK over the old one: the data stays.

Expected: every step passes. Any failure goes through superpowers:systematic-debugging before a fix.
