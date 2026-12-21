import { test, expect } from 'vitest';
import { normalizePhone, toWaNumber, formatDateId } from '../src/domain/text.js';

test('normalizePhone accepts common formats', () => {
  expect(normalizePhone('+62 812-3456-7890')).toBe('081234567890');
  expect(normalizePhone('0812 3456 7890')).toBe('081234567890');
  expect(normalizePhone('6281234567890')).toBe('081234567890');
});
test('normalizePhone rejects bad numbers', () => {
  expect(normalizePhone('812345678')).toBeNull();
  expect(normalizePhone('0812345')).toBeNull();
  expect(normalizePhone('081234567890123')).toBeNull(); // 15 digit
  expect(normalizePhone('')).toBeNull();
  expect(normalizePhone(undefined)).toBeNull();
});
test('toWaNumber', () => expect(toWaNumber('081234567890')).toBe('6281234567890'));
test('formatDateId', () => {
  expect(formatDateId('2026-12-24')).toBe('Kamis, 24 Desember 2026');
  expect(formatDateId('2027-01-03')).toBe('Minggu, 3 Januari 2027');
});

