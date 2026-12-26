// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { expect, it } from 'vitest';

it('keeps every UI directory imported by the app and Studio in the Tailwind scan', () => {
	const css = readFileSync('src/App.css', 'utf8');
	const excluded = css.match(/@source not '\.\/lib\/components\/ui\/\{([^}]+)\}/)?.[1];
	const folders = (excluded?.split(',') ?? []).map((name) =>
		resolve('src/lib/components/ui', name)
	);
	const skipped = (file: string) =>
		folders.some((folder) => file === folder || file.startsWith(folder + sep));

	for (const root of ['src', 'studio']) {
		for (const name of readdirSync(root, { encoding: 'utf8', recursive: true })) {
			const file = resolve(root, name);
			if (!/\.(?:svelte|[jt]s)$/.test(file) || skipped(file)) continue;
			const source = readFileSync(file, 'utf8');
			const imports = /(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g;
			for (const [, specifier] of source.matchAll(imports)) {
				const target = specifier.replace(/^(?:\$lib|@)\//, resolve('src/lib') + sep);
				expect(skipped(resolve(dirname(file), target)), name + ' imports ' + specifier).toBe(false);
			}
		}
	}
});
