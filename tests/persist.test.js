import { test, expect, vi, beforeEach } from 'vitest';

// Filesystem palsu di memori.
const files = new Map();
const calls = [];
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA', Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    readFile: vi.fn(async ({ path }) => {
      if (!files.has(path)) throw new Error('File does not exist');
      return { data: files.get(path) };
    }),
    writeFile: vi.fn(async ({ path, data }) => { calls.push(['write', path]); files.set(path, data); return { uri: 'file://' + path }; }),
    rename: vi.fn(async ({ from, to }) => { calls.push(['rename', from, to]); files.set(to, files.get(from)); files.delete(from); }),
    deleteFile: vi.fn(async ({ path }) => { files.delete(path); }),
  },
}));

const { loadState, saveState } = await import('../src/platform/persist.js');
const { emptyState } = await import('../src/domain/fleet.js');

beforeEach(() => { files.clear(); calls.length = 0; });

test('loadState returns emptyState when no file', async () => {
  expect(await loadState()).toEqual(emptyState());
});

test('saveState writes tmp then renames', async () => {
  const s = { ...emptyState(), meta: { lastAutoBackup: 'x', lastShareBackup: null } };
  await saveState(s);
  expect(calls).toEqual([['write', 'state.tmp.json'], ['rename', 'state.tmp.json', 'state.json']]);
  expect(await loadState()).toEqual(s);
});

test('loadState ignores a leftover state.tmp.json', async () => {
  files.set('state.tmp.json', JSON.stringify({ ...emptyState(), bookings: 'garbage' }));
  expect(await loadState()).toEqual(emptyState());
});

test('saveState falls back to delete+rename when rename refuses to overwrite', async () => {
  const { Filesystem } = await import('@capacitor/filesystem');
  files.set('state.json', JSON.stringify(emptyState()));
  Filesystem.rename.mockImplementationOnce(async () => { throw new Error('Destination exists'); });
  const s = { ...emptyState(), meta: { lastAutoBackup: 'y', lastShareBackup: null } };
  await saveState(s);
  expect(await loadState()).toEqual(s);
});

test('loadState recovers a valid tmp when state.json is missing', async () => {
  const s = { ...emptyState(), meta: { lastAutoBackup: 'z', lastShareBackup: null } };
  files.set('state.tmp.json', JSON.stringify(s));
  expect(await loadState()).toEqual(s);
});

test('loadState keeps a corrupt state.json aside and returns emptyState', async () => {
  files.set('state.json', '{not json');
  expect(await loadState()).toEqual(emptyState());
  expect(files.get('state.corrupt.json')).toBe('{not json');
});
