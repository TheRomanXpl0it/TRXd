import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transform } from 'esbuild';
import { normalizePath, parseAst, type Plugin } from 'vite';

// Only optimize the known SPA setup. New route options, server modules and
// re-exports all fall back to the full SvelteKit build.
export async function hasClientOnlyRoutes(modules: ReadonlyMap<string, string>) {
	const required = new Set(['ssr', 'prerender']);
	for (const [file, source] of modules) {
		if (!/(?:^|\/)\+(?:layout|page)\.[jt]s$/.test(file)) return false;
		const { code } = await transform(source, { loader: 'ts' });
		for (const node of parseAst(code).body) {
			if (node.type === 'ExportAllDeclaration' || node.type === 'ExportDefaultDeclaration')
				return false;
			if (node.type !== 'ExportNamedDeclaration') continue;
			const decl = node.declaration;
			if (decl?.type === 'FunctionDeclaration' && decl.id?.name === 'load') continue;
			if (decl?.type !== 'VariableDeclaration' || decl.kind !== 'const') return false;
			for (const { id, init } of decl.declarations) {
				if (id.type !== 'Identifier') return false;
				if (id.name === 'load') continue;
				if (!/^\+layout\.[jt]s$/.test(file) || init?.type !== 'Literal' || init.value !== false)
					return false;
				if (!required.delete(id.name)) return false;
			}
		}
	}
	return required.size === 0;
}

export function serverPlaceholder(file: string) {
	const guard = 'throw new Error("Unexpected server render of a client-only route")';
	// Kit validates every layout in both passes, including server placeholders.
	if (file.endsWith('/+layout.svelte'))
		return `<script>let { children } = $props(); ${guard}</script>{@render children?.()}`;
	return `<script>${guard}</script>`;
}

// SvelteKit needs its server pass for the HTML fallback and route metadata.
// The static adapter never renders these components when SSR and prerender are off.
export function clientOnlyViews(): Plugin {
	const views = new Set<string>();
	return {
		name: 'trxd:client-only-views',
		apply: 'build',
		enforce: 'pre',
		applyToEnvironment({ config }) {
			return config.consumer === 'server' && !config.build.watch && !config.build.sourcemap;
		},
		async buildStart({ input }) {
			views.clear();
			const root = normalizePath(resolve(this.environment.config.root, 'src/routes')) + '/';
			const routes = Object.values(input)
				.map(normalizePath)
				.filter((file) => file.startsWith(root));
			const modules = new Map<string, string>();
			for (const file of routes) {
				if (!file.endsWith('.svelte'))
					modules.set(file.slice(root.length), readFileSync(file, 'utf8'));
			}
			if (await hasClientOnlyRoutes(modules)) {
				for (const file of routes) if (file.endsWith('.svelte')) views.add(file);
			}
		},
		load(id) {
			if (views.has(id)) return serverPlaceholder(id);
		}
	};
}
