import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('exports named profiles without editing the build or replacing local files', () => {
	const root = mkdtempSync(join(tmpdir(), 'trxd-customize-'));
	const cli = resolve('scripts/customize.mjs');
	const run = (...args: string[]) =>
		execFileSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'pipe' });
	const event = join(root, 'events', 'demo');
	const output = join(root, 'branding-export');
	const template =
		'<!-- trxd-studio:1 --><!-- app-title:start --><title>Original</title><!-- app-title:end --><script src="/theme.js"></script>';
	try {
		for (const dir of ['build', 'static', 'events/demo']) {
			mkdirSync(join(root, dir), { recursive: true });
		}
		writeFileSync(join(root, 'build/index.html'), template.replace('<!-- trxd-studio:1 -->', ''));
		expect(() => run('demo')).toThrow(/npm run build/);
		writeFileSync(join(root, 'build/index.html'), template);
		writeFileSync(join(root, 'static/theme.js'), '// Apply saved mode');
		const image = Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
			'base64'
		);
		writeFileSync(join(event, 'logo.png'), image);
		const file = join(event, 'event.json');
		writeFileSync(file, JSON.stringify({ brand: { browserTitle: 'A & B', logo: 'logo.png' } }));
		run('demo');
		expect(readFileSync(join(output, 'index.html'), 'utf8')).toContain('<title>A &amp; B</title>');
		const exported = join(output, 'site-content.json');
		const profile = JSON.parse(readFileSync(exported, 'utf8'));
		const logo = join(output, profile.brand.logo);
		expect(readFileSync(logo)).toEqual(image);

		// Moving an exported JSON without its assets must not erase the working overlay.
		writeFileSync(file, JSON.stringify(profile));
		expect(() => run(file)).toThrow(/branding folder/);
		expect(readFileSync(logo)).toEqual(image);

		// Re-export directly from this overlay, replacing every generated asset.
		run(exported);
		const updated = JSON.parse(readFileSync(exported, 'utf8'));
		const currentLogo = join(output, updated.brand.logo);
		expect(readFileSync(currentLogo)).toEqual(image);
		expect(updated.brand.favicon).toBe('/favicon.ico');
		expect(existsSync(logo)).toBe(false);

		writeFileSync(file, JSON.stringify({ brand: { browserTitle: 'Second event' } }));
		run(file, '--out', output);
		expect(existsSync(currentLogo)).toBe(false);
		expect(readFileSync(join(output, 'theme.js'), 'utf8')).toContain('Second event');
		writeFileSync(join(output, 'index.html'), 'Local edit');
		expect(() => run(file)).toThrow(/local edits/);
		expect(readFileSync(join(output, 'index.html'), 'utf8')).toBe('Local edit');
		expect(() => run('demo', '--out', 'build/other')).toThrow(/outside/);
		expect(existsSync(join(root, 'build/other'))).toBe(false);
		expect(readFileSync(join(root, 'build/index.html'), 'utf8')).toBe(template);
	} finally {
		rmSync(root, { force: true, recursive: true });
	}
}, 15_000);
