// @vitest-environment node
import { expect, it } from 'vitest';
import { createZip, readZip } from '../../../studio/zip';

it('round trips UTF-8, nested binary assets, empty entries and nonzero input offsets', () => {
	const pixels = Uint8Array.of(0, 0xff, 0x80);
	const title = 'Città di Roma 🏛';
	const bytes = createZip({ 'event.json': title, 'branding/à.png': pixels, empty: '' });
	const padded = new Uint8Array(bytes.length + 4);
	padded.set(bytes, 2);
	const result = readZip(padded.subarray(2, -2));
	padded.fill(0);
	expect(Object.keys(result)).toEqual(['event.json', 'branding/à.png', 'empty']);
	expect(new TextDecoder().decode(result['event.json'])).toBe(title);
	expect(result['branding/à.png']).toEqual(pixels);
	expect(result.empty).toHaveLength(0);
});

it('writes the standard CRC-32 check value in both ZIP headers', () => {
	const bytes = createZip({ 'check.txt': '123456789' });
	const view = new DataView(bytes.buffer);
	const directory = view.getUint32(bytes.length - 6, true);
	expect(view.getUint32(14, true)).toBe(0xcbf43926);
	expect(view.getUint32(directory + 16, true)).toBe(0xcbf43926);
});

it.each(['../a', 'a/../b', 'a/./b', '/a', 'a\\b', 'C:/a', 'a//b', 'a\0b', ''])(
	'rejects invalid archive name %j',
	(name) => expect(() => createZip({ [name]: '' })).toThrow(/name/)
);

it('rejects duplicate or unsafe names even when both headers agree', () => {
	const bytes = createZip({ aa: '', bb: '' });
	const directory = new DataView(bytes.buffer).getUint32(bytes.length - 6, true);
	const secondLocalName = 32 + 30;
	const secondDirectoryName = directory + 48 + 46;
	for (const name of ['aa', '..']) {
		for (const offset of [secondLocalName, secondDirectoryName]) {
			bytes.set(new TextEncoder().encode(name), offset);
		}
		expect(() => readZip(bytes)).toThrow();
	}
});

it('rejects corrupted payloads, truncated files, mismatched headers and compressed files', () => {
	const bytes = createZip({ test: 'hello' });
	const directory = new DataView(bytes.buffer).getUint32(bytes.length - 6, true);
	expect(() => readZip(bytes.subarray(0, -1))).toThrow();
	expect(() => readZip(new Uint8Array())).toThrow();
	const damaged = bytes.slice();
	damaged[34] ^= 1;
	expect(() => readZip(damaged)).toThrow(/Damaged/);
	const renamed = bytes.slice();
	renamed[directory + 46] ^= 1;
	expect(() => readZip(renamed)).toThrow();
	bytes[8] = bytes[directory + 10] = 8;
	expect(() => readZip(bytes)).toThrow();
});

it('bounds archive size before allocating output and limits entry counts on import and export', () => {
	const names = Array.from({ length: 128 }, (_, i) => String(i));
	const allowed = Object.fromEntries(names.map((name) => [name, '']));
	const bytes = createZip(allowed);
	expect(Object.keys(readZip(bytes))).toHaveLength(128);
	expect(() => createZip({ ...allowed, excess: '' })).toThrow(/128 files/);
	bytes[bytes.length - 12] = 129;
	expect(() => readZip(bytes)).toThrow(/128 files/);

	const shared = new Uint8Array(512 * 1024);
	const oversized = Object.fromEntries(names.map((name) => [name, shared]));
	expect(() => createZip(oversized)).toThrow(/64 MiB/);
});
