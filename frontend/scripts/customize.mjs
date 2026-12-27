import { createHash } from 'node:crypto';
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';
import { themeScript } from './route-hints.mjs';

const usage = 'npm run customize -- <event-name | profile.json | branding.zip> [--out DIR]';
const marker = '.trxd-export';

// Relative files and Studio's /branding/ exports travel with the profile.
// Inline them before replacing an overlay. Other root URLs belong to the site.
function profileBytes(input, mimeTypes) {
	const file = /^[\w-]+$/.test(input) ? join('events', input, 'event.json') : input;
	const root = realpathSync(dirname(file));
	if (statSync(file).size > 64 * 1024 * 1024) throw new Error('Choose a file up to 64 MiB.');
	const bytes = readFileSync(file);
	if (/\.zip$/i.test(file)) return bytes;
	let total = 0;
	const profile = JSON.parse(bytes.toString('utf8'), (key, value) => {
		if (!['logo', 'favicon', 'artwork'].includes(key) || typeof value !== 'string') return value;
		const exported = value.startsWith('/branding/');
		if (!value || value.startsWith('data:') || (!exported && value.startsWith('/'))) return value;
		const ext = extname(value)
			.slice(1)
			.toLowerCase()
			.replace(/^jpeg$/, 'jpg');
		if (!Object.hasOwn(mimeTypes, ext)) throw new Error('Unsupported local image: ' + value);
		const filename = resolve(root, exported ? value.slice(1) : value);
		if (exported && !existsSync(filename)) {
			throw new Error(
				'Keep the branding folder beside site-content.json or use the complete Studio ZIP.'
			);
		}
		const image = realpathSync(filename);
		if (!image.startsWith(root + sep))
			throw new Error('Images must stay in the profile directory.');
		const info = statSync(image);
		total += info.size;
		if (!info.isFile() || info.size > 5 * 1024 * 1024 || total > 24 * 1024 * 1024)
			throw new Error('Use up to 5 MiB per image and 24 MiB overall.');
		return 'data:' + mimeTypes[ext] + ';base64,' + readFileSync(image, 'base64');
	});
	return Buffer.from(JSON.stringify(profile));
}

// Replace only our own untouched exports. Refuse unrecognized directories,
// extra files, local edits and symbolic links, even under branding/.
function fingerprint(directory) {
	const hash = createHash('sha256');
	for (const name of readdirSync(directory, { recursive: true }).sort()) {
		const file = join(directory, name);
		const info = lstatSync(file);
		if (!info.isDirectory() && !info.isFile()) throw new Error('Choose a clean output directory.');
		if (name === marker) continue;
		hash.update(JSON.stringify([name, info.isDirectory() ? null : info.size]));
		if (info.isFile()) hash.update(readFileSync(file));
	}
	return hash.digest('hex');
}

function writeOverlay(out, files) {
	const build = realpathSync('build');
	let ancestor = out;
	while (!existsSync(ancestor)) ancestor = dirname(ancestor);
	const actual = realpathSync(ancestor);
	if (actual === build || actual.startsWith(build + sep))
		throw new Error('Choose an output outside the original build directory.');

	if (existsSync(out)) {
		const stamp = join(out, marker);
		if (
			!lstatSync(out).isDirectory() ||
			(readdirSync(out).length &&
				(!existsSync(stamp) || fingerprint(out) !== readFileSync(stamp, 'utf8')))
		)
			throw new Error('Output contains other files or local edits. Choose a new --out directory.');
	}

	mkdirSync(dirname(out), { recursive: true });
	const temp = mkdtempSync(join(dirname(out), '.trxd-'));
	const next = join(temp, 'next');
	const previous = join(temp, 'previous');
	try {
		for (const [name, data] of Object.entries(files)) {
			const target = join(next, name);
			mkdirSync(dirname(target), { recursive: true });
			writeFileSync(target, data);
		}
		writeFileSync(join(next, marker), fingerprint(next));
		if (existsSync(out)) renameSync(out, previous);
		renameSync(next, out);
	} catch (error) {
		if (existsSync(previous)) renameSync(previous, out);
		rmSync(temp, { recursive: true });
		throw error;
	}
	rmSync(temp, { recursive: true });
}

async function main() {
	const { positionals, values } = parseArgs({
		options: { out: { type: 'string', default: 'branding-export' }, help: { type: 'boolean' } },
		allowPositionals: true
	});
	if (values.help) return console.log(usage);
	if (positionals.length !== 1 || !values.out.trim()) throw new Error(usage);
	if (!existsSync('build/index.html')) throw new Error('Run npm run build first.');
	const indexHtml = readFileSync('build/index.html', 'utf8');
	if (!indexHtml.includes('<!-- trxd-studio:1 -->'))
		throw new Error('This player build predates Studio. Run npm run build first.');
	const entry = fileURLToPath(new URL('../studio/packaging.ts', import.meta.url));
	const { module: studio } = await runnerImport(entry, { root: dirname(dirname(entry)) });
	const profile = studio.importBranding(profileBytes(positionals[0], studio.mimeTypes));
	const files = studio.createBrandingFiles(profile, indexHtml, await themeScript());
	const out = resolve(values.out);
	writeOverlay(out, files);
	console.log('Branding overlay ready at ' + out);
}

main().catch((error) => {
	console.error('TRXd Studio: ' + error.message);
	process.exitCode = 1;
});
