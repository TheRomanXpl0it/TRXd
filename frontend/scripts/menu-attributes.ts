import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseAst, type Plugin } from 'vite';

const menu = '../../menu/menu.svelte.js';

// Bits UI uses two menu attribute names to detect outside clicks in dialogs.
// Only inline the installed string constants. If the imports or declarations
// change, let Rollup keep the original dependency.
export function inlineMenuAttributes(layer: string, source: string) {
	const request = parseAst(layer).body.find(
		(node) => node.type === 'ImportDeclaration' && node.source.value === menu
	);
	if (request?.type !== 'ImportDeclaration' || request.specifiers.length !== 2) return null;

	const attributes = new Map<string, string>();
	for (const node of parseAst(source).body) {
		if (node.type !== 'ExportNamedDeclaration') continue;
		const decl = node.declaration;
		if (decl?.type !== 'VariableDeclaration' || decl.kind !== 'const') continue;
		for (const { id, init } of decl.declarations) {
			if (id.type !== 'Identifier' || !/^CONTEXT_MENU_(CONTENT|TRIGGER)_ATTR$/.test(id.name))
				continue;
			if (init?.type === 'Literal' && typeof init.value === 'string')
				attributes.set(id.name, init.value);
		}
	}
	const lines: string[] = [];
	for (const binding of request.specifiers) {
		if (binding.type !== 'ImportSpecifier' || binding.imported.type !== 'Identifier') return null;
		const value = attributes.get(binding.imported.name);
		if (!value) return null;
		lines.push(`const ${binding.local.name} = ${JSON.stringify(value)};`);
	}
	// Rollup includes source offsets on child nodes as well as the root.
	const { start, end } = request as typeof request & { start: number; end: number };
	return layer.slice(0, start) + lines.join('\n') + layer.slice(end);
}

export function menuAttributes(): Plugin {
	return {
		name: 'trxd:menu-attributes',
		apply: 'build',
		enforce: 'pre',
		applyToEnvironment({ config }) {
			return config.consumer === 'client' && !config.build.watch && !config.build.sourcemap;
		},
		transform(code, id) {
			if (
				!id.endsWith(
					'/bits-ui/dist/bits/utilities/dismissible-layer/use-dismissable-layer.svelte.js'
				)
			)
				return;
			if (!code.includes(menu)) return;
			const result = inlineMenuAttributes(code, readFileSync(resolve(dirname(id), menu), 'utf8'));
			return result ? { code: result, map: null } : null;
		}
	};
}
