// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('syncs Kit only for missing build config and propagates sync failures', () => {
	const root = mkdtempSync(join(tmpdir(), 'trxd-config-'));
	try {
		const pkg = join(root, 'node_modules/@sveltejs/kit');
		mkdirSync(pkg, { recursive: true });
		writeFileSync(
			join(pkg, 'package.json'),
			JSON.stringify({ name: '@sveltejs/kit', type: 'module' })
		);
		const script = join(root, 'ensure-kit-config.mjs');
		copyFileSync('scripts/ensure-kit-config.mjs', script);
		const cli = join(pkg, 'svelte-kit.js');
		const run = () => spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' }).status;
		writeFileSync(cli, 'process.exit(1);');
		expect(run()).not.toBe(0);
		writeFileSync(
			cli,
			`import {mkdirSync,writeFileSync} from "node:fs";
			 mkdirSync('.svelte-kit');
			 writeFileSync('.svelte-kit/tsconfig.json', JSON.stringify(process.argv.slice(2)));`
		);
		expect(run()).toBe(0);
		expect(JSON.parse(readFileSync(join(root, '.svelte-kit/tsconfig.json'), 'utf8'))).toEqual([
			'sync',
			'--mode',
			'production'
		]);
		writeFileSync(cli, 'process.exit(1);');
		expect(run()).toBe(0);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
