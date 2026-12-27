// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizePath } from 'vite';
import { expect, it } from 'vitest';
import { directImports, primitiveEntries } from '../../../scripts/optimize-bits';

it('follows only public, unchanged re-exports of side-effect-free packages', () => {
	const root = mkdtempSync(join(tmpdir(), 'trxd-bits-'));
	try {
		const dir = join(root, 'bits-ui/dist');
		const entry = normalizePath(join(dir, 'index.js'));
		const manifest = (sideEffects: boolean) =>
			writeFileSync(
				join(dir, '../package.json'),
				JSON.stringify({ sideEffects, exports: { '.': { svelte: './dist/index.js' } } })
			);
		mkdirSync(join(dir, 'bits'), { recursive: true });
		writeFileSync(
			entry,
			'export { Dialog, Tabs as Panels } from "./bits/index.js"; export * from "./shared/index.js";'
		);
		writeFileSync(
			join(dir, 'bits/index.js'),
			'export { Dialog } from "./dialog/index.js"; export { Tabs } from "./tabs/index.js"; export { Button } from "./button/index.js";'
		);
		manifest(false);
		expect(primitiveEntries(entry)).toEqual(
			new Map([['Dialog', normalizePath(join(dir, 'bits/dialog/index.js'))]])
		);
		manifest(true);
		expect(primitiveEntries(entry).size).toBe(0);
		expect(primitiveEntries('/other-package/index.js').size).toBe(0);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

const entries = new Map([
	['Dialog', '/bits/dialog/index.js'],
	['Tabs', '/bits/tabs/index.js']
]);
it('preserves aliases, comments, multiple declarations and surrounding code', () => {
	const code = [
		"import { Dialog as Modal } from 'bits-ui';",
		"// import { Dialog } from 'bits-ui';",
		'import { Tabs } from "bits-ui";',
		'export const parts = [Modal.Root, Tabs.Root];'
	].join('\n');
	expect(directImports(code, entries)?.code).toBe(
		code
			.replace("'bits-ui'", JSON.stringify(entries.get('Dialog')))
			.replace('"bits-ui"', JSON.stringify(entries.get('Tabs')))
	);
});

it.each([
	'import * as UI from "bits-ui";',
	'import "bits-ui";',
	'import { Dialog, Tabs } from "bits-ui";',
	'import { Unknown } from "bits-ui";',
	'export { Dialog } from "bits-ui";',
	'const ui = import("bits-ui");',
	'const str = `import { Dialog } from "bits-ui"`;'
])('leaves other module usage intact: %s', (code) => {
	expect(directImports(code, entries)).toBeNull();
});
