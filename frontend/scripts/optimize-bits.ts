import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { normalizePath, parseAst, type Plugin } from 'vite';

// Follow only unchanged, named re-exports. Utilities, aliases and unrecognized
// package layouts keep the public entry.
function reexports(file: string) {
	const names = new Map<string, string>();
	for (const node of parseAst(readFileSync(file, 'utf8')).body) {
		if (node.type !== 'ExportNamedDeclaration' || typeof node.source?.value !== 'string') continue;
		for (const { local, exported } of node.specifiers) {
			if (
				local.type === 'Identifier' &&
				exported.type === 'Identifier' &&
				local.name === exported.name
			)
				names.set(local.name, node.source.value);
		}
	}
	return names;
}

export function primitiveEntries(entry: string) {
	const entries = new Map<string, string>();
	if (!entry.endsWith('/bits-ui/dist/index.js')) return entries;
	const dir = dirname(entry);
	const pkg = JSON.parse(readFileSync(resolve(dir, '../package.json'), 'utf8'));
	if (pkg.sideEffects !== false || pkg.exports?.['.']?.svelte !== './dist/index.js') return entries;
	const names = reexports(entry);
	if (![...names.values()].includes('./bits/index.js')) return entries;
	const bits = reexports(resolve(dir, 'bits/index.js'));
	for (const [name, file] of bits) {
		if (names.get(name) === './bits/index.js' && /^\.\/[a-z-]+\/index\.js$/.test(file))
			entries.set(name, normalizePath(resolve(dir, 'bits', file)));
	}
	return entries;
}

// Run after Svelte and TypeScript. Change only the module specifier, retaining
// the component's local binding and leaving all other JS untouched.
export function directImports(code: string, entries: ReadonlyMap<string, string>) {
	let result = code;
	for (const node of parseAst(code).body.reverse()) {
		if (
			node.type !== 'ImportDeclaration' ||
			node.source.value !== 'bits-ui' ||
			node.specifiers.length !== 1
		)
			continue;
		const [binding] = node.specifiers;
		if (binding.type !== 'ImportSpecifier' || binding.imported.type !== 'Identifier') continue;
		const file = entries.get(binding.imported.name);
		if (!file) continue;
		const { start, end } = node.source as typeof node.source & { start: number; end: number };
		result = result.slice(0, start) + JSON.stringify(file) + result.slice(end);
	}
	return result === code ? null : { code: result, map: null };
}

export function optimizeBitsImports(): Plugin {
	let entries: Map<string, string> | undefined;
	return {
		name: 'trxd:bits-imports',
		apply: 'build',
		enforce: 'post',
		applyToEnvironment: ({ config }) =>
			config.consumer === 'client' && !config.build.watch && !config.build.sourcemap,
		transform(code, id) {
			if (
				id.includes('/node_modules/') ||
				!code.includes('bits-ui') ||
				!/\.(?:svelte|[jt]s)$/.test(id)
			)
				return;
			// Resolving through Vite here would eagerly load the barrel we want to skip.
			if (!entries) {
				try {
					entries = primitiveEntries(
						normalizePath(createRequire(import.meta.url).resolve('bits-ui'))
					);
				} catch {
					// Package layout or export conditions changed. Let Vite resolve it normally.
					entries = new Map();
				}
			}
			if (entries.size) return directImports(code, entries);
		}
	};
}
