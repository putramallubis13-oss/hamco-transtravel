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
const { emptyData: emptyState } = await import('../src/legacy/calc.js');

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
  files.set('state.tmp.json', JSON.stringify({ ...emptyState(), pesanan: 'garbage' }));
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
  expect([...files.entries()].some(([k, v]) => k.startsWith('state.corrupt-') && v === '{not json')).toBe(true);
});

const { loadStateWithStatus } = await import('../src/platform/persist.js');

test('two overlapping saves both succeed and the last one wins', async () => {
  const a = { ...emptyState(), meta: { lastAutoBackup: 'a', lastShareBackup: null } };
  const b = { ...emptyState(), meta: { lastAutoBackup: 'b', lastShareBackup: null } };
  const res = await Promise.allSettled([saveState(a), saveState(b)]);
  expect(res.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
  expect(await loadState()).toEqual(b);
});

test('fallback never deletes state.json when the tmp file is gone', async () => {
  const { Filesystem } = await import('@capacitor/filesystem');
  const good = JSON.stringify(emptyState());
  files.set('state.json', good);
  Filesystem.rename.mockImplementationOnce(async () => { files.delete('state.tmp.json'); throw new Error('gone'); });
  await expect(saveState(emptyState())).rejects.toThrow();
  expect(files.get('state.json')).toBe(good);
});

test('loadStateWithStatus reports corruption and keeps a timestamped copy', async () => {
  files.set('state.json', '{bad');
  const r = await loadStateWithStatus();
  expect(r.corrupt).toBe(true);
  expect(r.state).toEqual(emptyState());
  expect([...files.keys()].some((k) => /^state\.corrupt-\d+\.json$/.test(k))).toBe(true);
});

test('corrupt state.json falls back to a valid tmp', async () => {
  const s = { ...emptyState(), meta: { lastAutoBackup: 't', lastShareBackup: null } };
  files.set('state.json', '{bad');
  files.set('state.tmp.json', JSON.stringify(s));
  const r = await loadStateWithStatus();
  expect(r.state).toEqual(s);
  expect(r.corrupt).toBe(false);
});

test('load does not throw when the corrupt copy cannot be written', async () => {
  const { Filesystem } = await import('@capacitor/filesystem');
  files.set('state.json', '{bad');
  Filesystem.writeFile.mockImplementationOnce(async () => { throw new Error('disk full'); });
  const r = await loadStateWithStatus();
  expect(r.corrupt).toBe(true);
});
