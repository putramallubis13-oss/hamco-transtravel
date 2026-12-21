import { test, expect, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
const writeFile = vi.fn(async ({ path }) => ({ uri: 'file:///cache/' + path }));
const share = vi.fn(async () => ({}));
vi.mock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' }, Filesystem: { writeFile } }));
vi.mock('@capacitor/share', () => ({ Share: { share } }));
const openUrl = vi.fn();
vi.mock('@capacitor/app-launcher', () => ({ AppLauncher: { openUrl } }));
const { openWhatsApp, shareFile, sharePdf } = await import('../src/platform/device.js');

test('openWhatsApp throws when WhatsApp did not open', async () => {
  openUrl.mockResolvedValueOnce({ completed: false });
  await expect(openWhatsApp('081234567890', 'hi')).rejects.toThrow(/WhatsApp/);
});
test('openWhatsApp passes encoded text', async () => {
  openUrl.mockResolvedValueOnce({ completed: true });
  await openWhatsApp('081234567890', 'A & B #1');
  expect(openUrl).toHaveBeenLastCalledWith({ url: 'whatsapp://send?phone=6281234567890&text=A%20%26%20B%20%231' });
});

test('shareFile writes text to cache then shares it', async () => {
  await shareFile('lap.xls', '<table></table>', 'application/vnd.ms-excel');
  expect(writeFile).toHaveBeenLastCalledWith({ path: 'lap.xls', data: '<table></table>', directory: 'CACHE', encoding: 'utf8' });
  expect(share.mock.lastCall[0].files).toEqual(['file:///cache/lap.xls']);
});
test('sharePdf writes base64 without text encoding', async () => {
  await sharePdf('lap.pdf', 'JVBERi0=');
  expect(writeFile).toHaveBeenLastCalledWith({ path: 'lap.pdf', data: 'JVBERi0=', directory: 'CACHE' });
});
