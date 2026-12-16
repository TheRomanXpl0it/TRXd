import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('syncs indented title markers once and preserves literal replacement characters', () => {
	const root = mkdtempSync(join(tmpdir(), 'trxd-title-'));
	try {
		for (const dir of ['scripts', 'src', 'static']) mkdirSync(join(root, dir));
		const script = join(root, 'scripts/sync-app-title.mjs');
		const template = join(root, 'src/app.html');
		copyFileSync('scripts/sync-app-title.mjs', script);
		writeFileSync(
			template,
			'<head>\n\t<!-- app-title:start -->\n\t<title>Old</title>\n\t<!-- app-title:end -->\n\t%sveltekit.head%\n</head>'
		);
		writeFileSync(
			join(root, 'static/site-content.json'),
			JSON.stringify({ brand: { browserTitle: 'CTF $& <final>' } })
		);
		execFileSync(process.execPath, [script]);
		const updated = readFileSync(template, 'utf8');
		expect(updated).toContain('<title>CTF $&amp; &lt;final&gt;</title>');
		expect(updated.match(/<title>/g)).toHaveLength(1);
		execFileSync(process.execPath, [script]);
		expect(readFileSync(template, 'utf8')).toBe(updated);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
