import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const metadata = '.vite/trxd-hints.json';
const pages = [
	'/',
	'/home',
	'/404',
	'/signIn',
	'/signOut',
	'/signUp',
	'/forgot',
	'/verify',
	'/join',
	'/team/create',
	'/team/join',
	'/scoreboard',
	'/teams',
	'/users',
	'/challenges',
	'/settings/profile',
	'/settings/team',
	'/settings/appearance',
	'/admin',
	'/admin/users',
	'/admin/teams',
	'/admin/categories',
	'/admin/challenges',
	'/admin/challenges/create',
	'/admin/submissions',
	'/admin/instances',
	'/admin/configs'
];

// Resolve entries by the application files they import, independent of Kit's
// generated node numbers. Only follow static imports of those entries.
/** @param {import('rollup').OutputBundle} bundle
 * @param {(id: string) => readonly string[]} imports
 * @param {boolean} [bundled] Whether the app imports both root wrappers statically
 */
export function routeFiles(bundle, imports, bundled = false) {
	const entries = Object.values(bundle).flatMap((chunk) => {
		if (chunk.type !== 'chunk' || !chunk.facadeModuleId || !(chunk.isEntry || chunk.isDynamicEntry))
			return [];
		const id = chunk.facadeModuleId;
		return [{ file: chunk.fileName, modules: [id, ...imports(id)] }];
	});

	/** @param {string} source */
	function files(source) {
		const matches = entries.filter(({ modules }) =>
			modules.some((id) => id.replaceAll('\\', '/').endsWith('/src/' + source))
		);
		if (matches.length !== 1) return [];
		const assets = new Set([matches[0].file]);
		for (const file of assets) {
			const chunk = bundle[file];
			if (chunk?.type !== 'chunk') continue;
			for (const dependency of chunk.imports) assets.add(dependency);
			for (const css of chunk.viteMetadata?.importedCss ?? []) assets.add(css);
		}
		return [...assets].filter((file) => bundle[file] && /^[\w./-]+\.(js|css)$/.test(file));
	}

	const background = files('lib/components/ui/PixelBackground.svelte');
	const routes = Object.fromEntries(
		pages.map((route) => {
			const leaf = files('routes' + (route === '/' ? '' : route) + '/+page.svelte');
			// Match the existing startup imports in src/routes/+layout.ts.
			if (leaf.length && (route === '/' || route === '/scoreboard' || route === '/challenges'))
				leaf.push(...background);
			// Settings and administration also load a nested layout. Warm assets only, never private data.
			const section = route.split('/')[1];
			if (leaf.length && (section === 'settings' || section === 'admin')) {
				leaf.push(...files('routes/' + section + '/+layout.svelte'));
			}
			return [route, leaf];
		})
	);
	// A profile with a numeric id uses the same component as the signed-in profile.
	for (const section of ['account', 'team']) {
		routes['/' + section] = files('routes/' + section + '/[[id]]/+page.svelte');
	}
	// The existing /settings redirect always opens the account form.
	routes['/settings'] = routes['/settings/profile'];
	const roots = [files('routes/+layout.svelte'), files('routes/+error.svelte')];
	if (bundled) {
		// The wrapper is first. Keep its actual dependencies, including layout CSS.
		const bundledRoots = roots.flatMap((assets) => assets.slice(0, 1));
		return { shared: [], routes, bundledRoots };
	}
	return { shared: roots.flat(), routes };
}

// Kit always loads the root layout and error boundary. Both components
// already ship with the layout chunk. Import the small re-export modules
// once in the app entry, keeping Kit's promise-returning loader contract.
// Leave other generated route tables alone.
/** @param {string} code */
export function bundleRootNodes(code) {
	// Kit's import.meta.hot marker makes Vite run esbuild on newer route tables.
	// Match only the two known outputs, before and after that formatting pass.
	const loaders = [
		"export const nodes = [\n\t() => import('./nodes/0'),\n\t() => import('./nodes/1'),",
		'export const nodes = [\n  () => import("./nodes/0"),\n  () => import("./nodes/1"),'
	].find((prefix) => code.includes(prefix));
	if (!loaders) return;
	return code.replace(
		loaders,
		[
			"import * as rootLayoutNode from './nodes/0';",
			"import * as rootErrorNode from './nodes/1';",
			'export const nodes = [',
			'\tasync () => rootLayoutNode,',
			'\tasync () => rootErrorNode,'
		].join('\n')
	);
}

/** @returns {import('vite').Plugin} */
export function routeHints() {
	let bundled = false;
	return {
		name: 'trxd:route-hints',
		apply: 'build',
		enforce: 'post',
		applyToEnvironment: ({ config }) => config.consumer === 'client',
		transform(code, id) {
			if (!id.endsWith('/.svelte-kit/generated/client-optimized/app.js')) return;
			const { watch, sourcemap } = this.environment.config.build;
			if (watch || sourcemap) return;
			const dir = join(dirname(id), 'nodes');
			// Check both generated entry points before changing the import timing.
			/** @param {string} node @param {string} component */
			const known = (node, component) => {
				const file = join(dir, node + '.js');
				return (
					existsSync(file) &&
					readFileSync(file, 'utf8').includes('/src/routes/+' + component + '.svelte"')
				);
			};
			if (!known('0', 'layout') || !known('1', 'error')) return;
			const included = bundleRootNodes(code);
			if (!included) return;
			bundled = true;
			return { code: included, map: null };
		},
		generateBundle(_, bundle) {
			const files = routeFiles(bundle, (id) => this.getModuleInfo(id)?.importedIds ?? [], bundled);
			this.emitFile({ type: 'asset', fileName: metadata, source: JSON.stringify(files) });
		}
	};
}

/** @param {string} html
 * @param {ReturnType<typeof routeFiles>} files
 * @param {boolean} noLandingPage
 */
export function addHints(html, { shared, routes, bundledRoots }, noLandingPage) {
	const theme = '<script src="/theme.js"></script>';
	if (!html.includes(theme) || html.includes('name="trxd-hints-v2"')) return html;
	// Newer Kit fallback pages preload the root layout even when the app
	// already includes it. Only remove the exact generated wrapper links.
	for (const file of bundledRoots ?? []) {
		html = html.replace(`<link href="/${file}" rel="modulepreload">`, '');
	}
	/** @param {string[]} list */
	const missing = (list) =>
		[...new Set(list)].filter((file) => !html.includes('href="/' + file + '"'));
	const links = missing(shared).filter((file) => file.endsWith('.js'));
	const table = Object.fromEntries(
		Object.entries(routes).map(([route, list]) => [
			route,
			missing(list).filter((file) => !links.includes(file))
		])
	);
	const hints = links.map((file) => `<link rel="modulepreload" href="/${file}">`);
	if (Object.values(table).some((list) => list.length)) {
		// Most routes share the same hashed asset names. Store each only once.
		// Group common file prefixes for compression. The per-route order stays intact.
		const assets = [...new Set(Object.values(table).flat())].sort();
		const routes = Object.fromEntries(
			Object.entries(table).map(([route, list]) => [
				route,
				list.map((file) => assets.indexOf(file))
			])
		);
		const data = JSON.stringify({ noLandingPage, assets, routes });
		hints.push(`<meta name="trxd-hints-v2" content='${data}'>`);
	}
	return html.replace(theme, () => [...hints, theme].join('\n\t\t'));
}

// Public files bypass Vite transforms. Keep the same blocking script for the
// static app, offline Studio exports and command-line branding overlays.
export async function themeScript(file = 'static/theme.js') {
	const { transform } = await import('esbuild');
	const { code } = await transform(readFileSync(file, 'utf8'), {
		minify: true,
		sourcefile: 'theme.js'
	});
	return code;
}

// Keep hashed references in the same document as the Kit bootstrap. Studio
// preserves that document and rewrites only the title and theme URL.
/** @param {import('@sveltejs/kit').Adapter} adapter
 * @returns {import('@sveltejs/kit').Adapter}
 */
export function withRouteHints(adapter) {
	return {
		...adapter,
		async adapt(builder) {
			const script = join(builder.getClientDirectory(), 'theme.js');
			if (existsSync(script)) writeFileSync(script, await themeScript(script));
			await adapter.adapt({
				...builder,
				async generateFallback(dest) {
					await builder.generateFallback(dest);
					const dir = builder.getClientDirectory();
					const source = join(dir, metadata);
					const { base, assets } = builder.config.kit.paths;
					if (!existsSync(source) || base || assets) return;
					const html = readFileSync(dest, 'utf8');
					let next;
					try {
						const site = JSON.parse(readFileSync(join(dir, 'site-content.json'), 'utf8'));
						const files = JSON.parse(readFileSync(source, 'utf8'));
						next = addHints(html, files, !!site.features?.noLandingPage);
					} catch {
						builder.log.warn('Skipping unavailable route preload metadata');
						return;
					}
					if (next !== html) writeFileSync(dest, next);
				}
			});
		}
	};
}
