import { expect, it } from 'vitest';
import { isPhoto } from './photoType.js';

const file = (...bytes) => ({ slice: (from, to) => ({ arrayBuffer: async () => new Uint8Array(bytes).slice(from, to).buffer }) });
const text = (value) => [...value].map((char) => char.charCodeAt(0));

it('knows a real photo from a file that only says it is one', async () => {
  expect(await isPhoto(file(0xff, 0xd8, 0xff, 0xe0, 0, 16))).toBe(true);
  expect(await isPhoto(file(0x89, ...text('PNG\r\n\x1a\n'), 0, 0, 0, 13))).toBe(true);
  expect(await isPhoto(file(...text('RIFF'), 1, 2, 3, 4, ...text('WEBPVP8 ')))).toBe(true);
  for (const fake of ['<html><script>', '<svg onload=x>', 'MZ program file', 'RIFF1234WAVE', '']) {
    expect(await isPhoto(file(...text(fake)))).toBe(false);
  }
});
