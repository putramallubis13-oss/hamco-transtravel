import { test, expect, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/filesystem', () => ({ Directory: {}, Encoding: {}, Filesystem: {} }));
vi.mock('@capacitor/share', () => ({ Share: {} }));
const openUrl = vi.fn();
vi.mock('@capacitor/app-launcher', () => ({ AppLauncher: { openUrl } }));
const { openWhatsApp } = await import('../src/platform/device.js');

test('openWhatsApp throws when WhatsApp did not open', async () => {
  openUrl.mockResolvedValueOnce({ completed: false });
  await expect(openWhatsApp('081234567890', 'hi')).rejects.toThrow(/WhatsApp/);
});
test('openWhatsApp passes encoded text', async () => {
  openUrl.mockResolvedValueOnce({ completed: true });
  await openWhatsApp('081234567890', 'A & B #1');
  expect(openUrl).toHaveBeenLastCalledWith({ url: 'whatsapp://send?phone=6281234567890&text=A%20%26%20B%20%231' });
});
