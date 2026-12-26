import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const metadata = '.vite/trxd-hints.json';
const pages = [
	'/',
	'/home',
	'/scoreboard',
	'/teams',
	'/users',
	'/challenges',
	'/settings/profile',
	'/settings/team',
	'/settings/appearance',
	'/admin/configs'
];

// Resolve entries by the application files they import, independent of Kit's
// generated node numbers. Only follow static imports of those entries.
/** @param {import('rollup').OutputBundle} bundle
 * @param {(id: string) => readonly string[]} imports
 */
export function routeFiles(bundle, imports) {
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
			// These forms also load a nested layout. Warm assets only, never private data.
			const parent = route.slice(0, route.lastIndexOf('/'));
			if (leaf.length && parent) leaf.push(...files('routes' + parent + '/+layout.svelte'));
			return [route, leaf];
		})
	);
	// The existing /settings redirect always opens the account form.
	routes['/settings'] = routes['/settings/profile'];
	return { shared: [...files('routes/+layout.svelte'), ...files('routes/+error.svelte')], routes };
}

/** @returns {import('vite').Plugin} */
export function routeHints() {
	return {
		name: 'trxd:route-hints',
		apply: 'build',
		enforce: 'post',
		applyToEnvironment: ({ config }) => config.consumer === 'client',
		generateBundle(_, bundle) {
			const files = routeFiles(bundle, (id) => this.getModuleInfo(id)?.importedIds ?? []);
			this.emitFile({ type: 'asset', fileName: metadata, source: JSON.stringify(files) });
		}
	};
}

/** @param {string} html
 * @param {ReturnType<typeof routeFiles>} files
 * @param {boolean} noLandingPage
 */
export function addHints(html, { shared, routes }, noLandingPage) {
	const theme = '<script src="/theme.js"></script>';
	if (!html.includes(theme) || html.includes('name="trxd-hints-v1"')) return html;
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
		const data = JSON.stringify({ noLandingPage, ...table });
		hints.push(`<meta name="trxd-hints-v1" content='${data}'>`);
	}
	return html.replace(theme, () => [...hints, theme].join('\n\t\t'));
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
