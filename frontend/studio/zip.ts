// Studio bundles use the ZIP store method. Artwork is already compressed, and
// keeping local records in directory order lets us verify the entire archive.
const LOCAL = 30;
const CENTRAL = 46;
const END = 22;
const UTF8 = 0x800;
const MAX_FILES = 128;
const MAX_BYTES = 64 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
	for (let bit = 0; bit < 8; bit++) {
		value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
	}
	return value;
});

function crc32(data: Uint8Array) {
	let crc = 0xffffffff;
	for (let i = 0; i < data.length; i++) {
		crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function checkLimits(count: number, size: number) {
	if (count > MAX_FILES || size > MAX_BYTES) {
		throw new Error('Studio ZIPs can contain up to 128 files and 64 MiB.');
	}
}

function checkName(name: string) {
	if (
		/[\\:\x00-\x1f]/.test(name) ||
		name.split('/').some((part) => !part || part.endsWith('.') || part.endsWith(' '))
	) {
		throw new Error('Invalid file name in Studio ZIP.');
	}
}

export function createZip(files: Record<string, Uint8Array | string>): Uint8Array<ArrayBuffer> {
	const names = Object.keys(files);
	checkLimits(names.length, END);
	let size = END;
	const entries = names.map((name) => {
		checkName(name);
		const key = encoder.encode(name);
		if (key.length > 0xffff || decoder.decode(key) !== name) {
			throw new Error('Invalid file name in Studio ZIP.');
		}
		const value = files[name];
		const overhead = LOCAL + CENTRAL + 2 * key.length;
		checkLimits(names.length, size + overhead + value.length);
		const data = typeof value === 'string' ? encoder.encode(value) : value;
		size += overhead + data.length;
		checkLimits(names.length, size);
		return { key, data };
	});

	const bytes = new Uint8Array(size);
	const view = new DataView(bytes.buffer);
	const end = size - END;
	const directory = entries.reduce((n, entry) => n - CENTRAL - entry.key.length, end);
	let local = 0;
	let central = directory;
	for (const { key, data } of entries) {
		view.setUint32(local, 0x04034b50, true);
		view.setUint16(local + 4, 20, true);
		view.setUint16(local + 6, UTF8, true);
		view.setUint16(local + 12, 0x21, true); // DOS date, 1980-01-01
		view.setUint32(local + 14, crc32(data), true);
		view.setUint32(local + 18, data.length, true);
		view.setUint32(local + 22, data.length, true);
		view.setUint16(local + 26, key.length, true);
		bytes.set(key, local + LOCAL);
		bytes.set(data, local + LOCAL + key.length);

		view.setUint32(central, 0x02014b50, true);
		view.setUint16(central + 4, 20, true);
		// The two headers share all fields from version needed to extra length.
		bytes.copyWithin(central + 6, local + 4, local + LOCAL);
		view.setUint32(central + 42, local, true);
		bytes.set(key, central + CENTRAL);
		central += CENTRAL + key.length;
		local += LOCAL + key.length + data.length;
	}
	view.setUint32(end, 0x06054b50, true);
	view.setUint16(end + 8, names.length, true);
	view.setUint16(end + 10, names.length, true);
	view.setUint32(end + 12, end - directory, true);
	view.setUint32(end + 16, directory, true);
	return bytes;
}

function verify(valid: boolean) {
	if (!valid) throw new Error('Invalid or unsupported ZIP. Choose an original Studio export.');
}

export function readZip(bytes: Uint8Array): Record<string, Uint8Array<ArrayBuffer>> {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const u16 = (offset: number) => view.getUint16(offset, true);
	const u32 = (offset: number) => view.getUint32(offset, true);
	const end = bytes.length - END;
	verify(end >= 0 && u32(end) === 0x06054b50 && u32(end + 4) === 0 && u16(end + 20) === 0);
	const count = u16(end + 10);
	checkLimits(count, bytes.length);
	const directory = u32(end + 16);
	verify(count === u16(end + 8) && directory + u32(end + 12) === end);

	const files: Record<string, Uint8Array<ArrayBuffer>> = Object.create(null);
	let local = 0;
	let central = directory;
	for (let i = 0; i < count; i++) {
		verify(central + CENTRAL <= end && u32(central) === 0x02014b50);
		verify(local + LOCAL <= directory && u32(local) === 0x04034b50);
		verify(u32(central + 42) === local && u32(central + 32) === 0);
		verify(u16(local + 6) === UTF8 && u16(local + 8) === 0 && u16(local + 28) === 0);
		const length = u32(local + 18);
		const nameLength = u16(local + 26);
		const start = local + LOCAL + nameLength;
		verify(u32(local + 22) === length && start + length <= directory);
		verify(central + CENTRAL + nameLength <= end);

		const header = bytes.subarray(local + 4, local + LOCAL);
		verify(header.every((byte, j) => byte === bytes[central + 6 + j]));
		const key = bytes.subarray(local + LOCAL, start);
		verify(key.every((byte, j) => byte === bytes[central + CENTRAL + j]));
		const name = decoder.decode(key);
		checkName(name);
		verify(!Object.hasOwn(files, name));
		const data = bytes.subarray(start, start + length);
		if (crc32(data) !== u32(local + 14)) throw new Error('Damaged file in Studio ZIP.');
		files[name] = new Uint8Array(data);
		central += CENTRAL + nameLength;
		local = start + length;
	}
	verify(local === directory && central === end);
	return files;
}
