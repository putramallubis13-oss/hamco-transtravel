import { test, expect } from 'vitest';
import * as C from '../src/legacy/calc.js';
import { memberMessage, memberCardText, ticketText, manifestText } from '../src/legacy/texts.js';

const T = (o) => ({ id: 'x', tipe: 'travel', nama: 'Ani', hp: '081234567890', rute: 'Lubuk Sikaping - Padang', armada: 'hiace', driver: 'Rahmad',
  tgl: '2026-12-01', jadwal: '10.00 - Pagi', seats: [1], pnp: 1, status: 'Selesai', histori: [], ...o });

test('registerMember: auto code, normalised HP, one member per HP', () => {
  const d = C.emptyData();
  const r = C.registerMember(d, { nama: ' Ani ', hp: '0812 3456 7890', now: '2026-12-21T00:00:00.000Z' });
  expect(r.ok).toBe(true);
  expect(d.members[0]).toEqual({ id: 'HTM-001', nama: 'Ani', hp: '081234567890', created_at: '2026-12-21T00:00:00.000Z' });
  expect(C.registerMember(d, { nama: 'Budi', hp: '+62 812-3456-7890' }).error).toBe('HP_TAKEN');
  expect(C.registerMember(d, { nama: '', hp: '081300000000' }).error).toBe('NAME_REQUIRED');
  expect(C.registerMember(d, { nama: 'Budi', hp: '0812' }).error).toBe('PHONE_INVALID');
  expect(C.registerMember(d, { nama: 'Budi', hp: '081300000000' }).member.id).toBe('HTM-002');
  expect(C.memberByHp(d, '081234567890').id).toBe('HTM-001');
  expect(C.memberByHp(d, '')).toBeNull();
});

test('memberStats counts only seats of Selesai trips; not-yet-finished and cancelled do not count', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3] }), T({ id: 'c', tgl: '2026-12-03', seats: [2], status: 'Menunggu' }),
    T({ id: 'j', tgl: '2026-12-03', seats: [4], status: 'Jalan' }),
    T({ id: 'd', tgl: '2026-12-04', seats: [5], status: 'Batal' }), T({ id: 'o', hp: '081300000000', seats: [4, 5, 6, 7, 8] }));
  expect(C.memberStats(d, 'HTM-001')).toEqual({ paid: 3, used: 0, progress: 3, available: 0 });
  d.pesanan.find((p) => p.id === 'c').status = 'Selesai';
  expect(C.memberStats(d, 'HTM-001')).toMatchObject({ paid: 4, progress: 4 });
});

test('a seat that is booked but not finished does not move the count toward the 6th', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3, 4] }), T({ id: 'p', tgl: '2026-12-05', seats: [1], status: 'Menunggu' }));
  // the unfinished seat is ignored: 4 done, new seats are the 5th and 6th
  expect(C.memberDiscountSeats(d, '081234567890', [2, 3])).toEqual([3]);
  d.pesanan.find((p) => p.id === 'p').status = 'Selesai';
  // now 5 done: the first new seat is the 6th
  expect(C.memberDiscountSeats(d, '081234567890', [2, 3])).toEqual([2]);
});

test('owner example: 3 seats before, books 4 now -> 6th seat Rp 50.000, 7th starts the next round', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3] }));
  expect(C.memberDiscountSeats(d, '081234567890', [2, 3, 4, 5])).toEqual([4]);
  d.pesanan.push(T({ id: 'b', tgl: '2026-12-09', seats: [2, 3, 4, 5], pnp: 4, diskonSeats: [4], status: 'Menunggu' }));
  expect(C.memberDiscountSeats(d, '081234567890', [1])).toEqual([]); // discount already reserved, no stacking
  d.pesanan.find((p) => p.id === 'b').status = 'Selesai';
  expect(C.memberStats(d, 'HTM-001')).toEqual({ paid: 6, used: 1, progress: 1, available: 0 });
});

test('discount is automatic, never stacks, one seat per round even in a big booking', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  expect(C.memberDiscountSeats(d, '081234567890', [1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([6]);
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3, 4, 5] }));
  expect(C.memberStats(d, 'HTM-001')).toMatchObject({ progress: 5, available: 1 });
  expect(C.memberDiscountSeats(d, '081234567890', [7, 8])).toEqual([7]);
  expect(C.memberDiscountSeats(d, '081300000000', [7, 8])).toEqual([]); // not a member
});

test('cancelled discount order gives the discount back to the next booking', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3, 4, 5] }), T({ id: 'b', tgl: '2026-12-09', seats: [1], diskonSeats: [1], status: 'Batal' }));
  expect(C.memberDiscountSeats(d, '081234567890', [3])).toEqual([3]);
});

test('memberMessage: progress or reward', () => {
  const m = { id: 'HTM-001', nama: 'Ani', hp: '081234567890' };
  expect(memberMessage(m, { paid: 4, progress: 4, available: 0 })).toBe(
    'Halo Ani (HTM-001), terima kasih sudah naik Hamco Trans. Anda sudah 4 dari 5 kursi. 1 kursi lagi, perjalanan berikutnya 1 kursi cukup bayar Rp 50.000.');
  expect(memberMessage(m, { paid: 5, progress: 0, available: 1 })).toBe(
    'Halo Ani (HTM-001), terima kasih sudah naik Hamco Trans. Selamat! 1 kursi perjalanan berikutnya cukup bayar Rp 50.000. Pesan dengan No. HP ini supaya potongannya otomatis.');
  expect(memberCardText(m, { paid: 7, progress: 2, available: 1 })).toBe([
    '*KARTU MEMBER HAMCO TRANS*', 'Nama : Ani', 'Kode : HTM-001', 'No HP: 081234567890', '',
    'Kursi terkumpul: 2 dari 5', 'Potongan tersedia: 1 kursi Rp 50.000', '', 'Setiap 5 kursi, 1 kursi berikutnya cukup Rp 50.000.',
  ].join('\n'));
});

test('ticket and manifest mark the member-price seat', () => {
  const p = T({ id: 'HT-1', tgl: '2026-12-24', seats: [2, 3], pnp: 2, diskonSeats: [3], status: 'Menunggu' });
  expect(ticketText(p)).toContain('Kursi: 2, 3\nHARGA MEMBER Rp 50.000: kursi 3\n');
  expect(manifestText([p])).toContain('3. Ani - 081234567890 (HARGA MEMBER Rp 50.000)');
  expect(manifestText([p])).toContain('2. Ani - 081234567890\n');
});

test('backups with members validate; members default to []', () => {
  const d = C.emptyData();
  expect(d.members).toEqual([]);
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  expect(C.parseBackup(C.serializeBackup(d)).data.members).toHaveLength(1);
  const old = C.emptyData(); delete old.members;
  expect(C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, data: old })).data.members).toEqual([]);
  const bad = { ...C.emptyData(), members: [{ id: 'HTM-001', nama: 'A', hp: '1' }, { id: 'HTM-002', nama: 'B', hp: '1' }] };
  expect(C.parseBackup(JSON.stringify({ app: 'hamco-trans', version: 2, data: bad })).ok).toBe(false);
});

test('a backlog of finished seats never gives more than one Rp 50.000 seat (no stacking)', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', seats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }), T({ id: 'b', tgl: '2026-12-02', armada: 'hyundai', seats: [1, 2, 3, 4, 5, 6, 7] }),
    T({ id: 'c', tgl: '2026-12-03', seats: [1, 2, 3, 4] }));
  expect(C.memberStats(d, 'HTM-001')).toMatchObject({ paid: 20, available: 1 });
  expect(C.memberDiscountSeats(d, '081234567890', [1, 2, 3, 4])).toEqual([1]);
});

test('seats from before registration do not count', () => {
  const d = C.emptyData();
  d.pesanan.push(T({ id: 'old', tgl: '2026-11-01', seats: [1, 2, 3, 4, 5], created_at: '2026-11-01T01:00:00.000Z' }));
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-12-01T08:00:00.000Z' });
  d.pesanan.push(T({ id: 'n1', tgl: '2026-12-02', seats: [1, 2], created_at: '2026-12-01T09:00:00.000Z' }),
    T({ id: 'n0', tgl: '2026-12-03', seats: [3] })); // old data without created_at: trip date after registration counts
  expect(C.memberStats(d, 'HTM-001')).toMatchObject({ paid: 3, progress: 3, available: 0 });
  expect(C.memberDiscountSeats(d, '081234567890', [1, 2, 3])).toEqual([3]);
});

test('updateMember: rename, change HP moves that member\'s orders, HP must stay unique', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-12-01T00:00:00.000Z' });
  C.registerMember(d, { nama: 'Budi', hp: '081300000000', now: '2026-12-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a', tgl: '2026-12-02', seats: [1, 2] }), T({ id: 'z', tgl: '2026-12-02', hp: '081399999999', seats: [3] }));
  expect(C.updateMember(d, 'HTM-001', { nama: 'Ani S', hp: '081300000000' }).error).toBe('HP_TAKEN');
  expect(C.updateMember(d, 'HTM-001', { nama: '', hp: '081234567890' }).error).toBe('NAME_REQUIRED');
  expect(C.updateMember(d, 'HTM-001', { nama: 'Ani S', hp: '0812 5555 6666' }).ok).toBe(true);
  expect(d.members[0]).toMatchObject({ nama: 'Ani S', hp: '081255556666' });
  expect(d.pesanan.find((p) => p.id === 'a').hp).toBe('081255556666');
  expect(d.pesanan.find((p) => p.id === 'z').hp).toBe('081399999999');
  expect(C.memberStats(d, 'HTM-001').progress).toBe(2);
});

test('deleteMember removes only the member', () => {
  const d = C.emptyData();
  C.registerMember(d, { nama: 'Ani', hp: '081234567890', now: '2026-11-01T00:00:00.000Z' });
  d.pesanan.push(T({ id: 'a' }));
  expect(C.deleteMember(d, 'HTM-001')).toBe(true);
  expect(d.members).toEqual([]);
  expect(d.pesanan).toHaveLength(1);
  expect(C.deleteMember(d, 'HTM-009')).toBe(false);
});
