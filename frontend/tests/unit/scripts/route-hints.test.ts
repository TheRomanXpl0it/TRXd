import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import type { ModuleInfo, OutputBundle, OutputChunk } from 'rollup';
import { expect, it } from 'vitest';
import { normalizeSiteContent } from '$lib/site-content';
import { clientChunk } from '../../../scripts/client-chunks';
import { addHints, routeFiles, bundleRootNodes } from '../../../scripts/route-hints.mjs';
import { createBrandingFiles } from '../../../studio/packaging';

const theme = readFileSync('static/theme.js', 'utf8');
const html = [
	'<!-- app-title:start --><title>Events</title><!-- app-title:end -->',
	'<!-- trxd-studio:1 -->',
	'<link rel="preload" href="/theme.js" as="script" />',
	'<meta http-equiv="content-security-policy" content="default-src \'self\'">',
	'<link href="/framework.js" rel="modulepreload">',
	'<script src="/theme.js"></script>'
].join('\n');

function chunk(fileName: string, imports: string[] = [], css: string[] = []) {
	return {
		type: 'chunk',
		isEntry: true,
		facadeModuleId: fileName,
		fileName,
		imports,
		dynamicImports: ['lazy.js'],
		viteMetadata: { importedCss: new Set(css), importedAssets: new Set<string>() }
	} as OutputChunk;
}

const sources: Record<string, string> = {
	'root.js': 'routes/+layout.svelte',
	'error.js': 'routes/+error.svelte',
	'landing.js': 'routes/+page.svelte',
	'home.js': 'routes/home/+page.svelte',
	'scores.js': 'routes/scoreboard/+page.svelte',
	'board.js': 'routes/challenges/+page.svelte',
	'pixel.js': 'lib/components/ui/PixelBackground.svelte',
	'admin.js': 'routes/admin/+page.svelte'
};
const graph: OutputBundle = Object.fromEntries(
	[
		chunk('root.js', ['framework.js']),
		chunk('error.js', ['framework.js']),
		chunk('framework.js'),
		chunk('landing.js'),
		chunk('home.js', ['shared.js', 'framework.js'], ['home.css']),
		chunk('shared.js', ['framework.js']),
		chunk('scores.js'),
		chunk('board.js', ['shared.js', 'framework.js']),
		chunk('pixel.js'),
		chunk('admin.js'),
		chunk('lazy.js')
	].map((asset) => [asset.fileName, asset])
);
graph['home.css'] = { type: 'asset', fileName: 'home.css' } as OutputBundle[string];
const imports = (id: string) => ['/project/src/' + sources[id]];
const files = routeFiles(graph, imports);
const output = addHints(html, files, true);

async function warm(pathname: string, source = output, script = theme) {
	const doc = document.implementation.createHTMLDocument();
	doc.head.innerHTML = source;
	const initial = doc.head.querySelectorAll('link').length;
	runInNewContext(script, {
		document: doc,
		window: { matchMedia: () => ({ matches: true }) },
		location: { pathname, search: '' },
		navigator: { onLine: true },
		queueMicrotask,
		URLSearchParams
	});
	await Promise.resolve();
	return Array.from(doc.head.querySelectorAll('link'))
		.slice(initial)
		.map((link) => [link.getAttribute('href'), link.rel, link.as]);
}

it('preserves preload order across routes with shared files in different positions', async () => {
	const shell = addHints(
		html,
		{
			shared: [],
			routes: {
				'/home': ['z.js', 'theme.css', 'a.js'],
				'/404': ['a.js', 'z.js']
			}
		},
		false
	);
	expect((await warm('/home', shell)).map(([href]) => href)).toEqual([
		'/z.js',
		'/theme.css',
		'/a.js'
	]);
	expect((await warm('/404', shell)).map(([href]) => href)).toEqual(['/a.js', '/z.js']);
});

it('drops only the generated root preloads when both wrappers are bundled', async () => {
	const preload = (file: string) => `<link href="/${file}" rel="modulepreload">`;
	const shell = [preload('root.js'), preload('error.js'), preload('other.js'), html].join('\n');
	const result = addHints(shell, routeFiles(graph, imports, true), false);
	expect(result).not.toContain(preload('root.js'));
	expect(result).not.toContain(preload('error.js'));
	expect(result).toContain(preload('framework.js'));
	expect(result).toContain(preload('other.js'));
	expect(await warm('/home', result)).toContainEqual(['/home.js', 'modulepreload', 'script']);
	expect(addHints(shell, files, false)).toContain(preload('root.js'));
});

it('only adds unconditional links for the shared layout and error entries', () => {
	expect(output.match(/rel="modulepreload"/g)).toHaveLength(3);
	expect(output).toContain('href="/root.js"');
	expect(output).toContain('href="/error.js"');
	expect(output).not.toContain('lazy.js');
	expect(output).not.toContain('href="/admin.js"');
	expect(output.match(/shared\.js/g)).toHaveLength(1);
	expect(output.match(/<script/g)).toHaveLength(1);
	expect(addHints(output, files, true)).toBe(output);
});

it('preloads one static closure and leaves stylesheet installation to Vite', async () => {
	const home = [
		['/home.js', 'modulepreload', 'script'],
		['/shared.js', 'modulepreload', 'script'],
		['/home.css', 'preload', 'style']
	];
	expect(await warm('/')).toEqual(home);
	expect(await warm('/home')).toEqual(home);
	expect(await warm('/admin')).toEqual([['/admin.js', 'modulepreload', 'script']]);
	expect(await warm('/admin/challenges')).toEqual([]);
	expect(await warm('/challenges')).toEqual([
		['/board.js', 'modulepreload', 'script'],
		['/shared.js', 'modulepreload', 'script'],
		['/pixel.js', 'modulepreload', 'script']
	]);
	expect(await warm('/home', html)).toEqual([]);
	expect(await warm('/scoreboard')).toEqual([
		['/api/scoreboard?offset=0&limit=20', 'preload', 'fetch'],
		['/api/scoreboard/graph', 'preload', 'fetch'],
		['/scores.js', 'modulepreload', 'script'],
		['/pixel.js', 'modulepreload', 'script']
	]);
});

it('preloads only the requested settings form, its layout and their static dependencies', async () => {
	const entries = {
		'layout.js': 'routes/settings/+layout.svelte',
		'account.js': 'routes/settings/profile/+page.svelte',
		'team.js': 'routes/settings/team/+page.svelte',
		'appearance.js': 'routes/settings/appearance/+page.svelte',
		'admin-layout.js': 'routes/admin/+layout.svelte',
		'config.js': 'routes/admin/configs/+page.svelte',
		'logs.js': 'routes/admin/submissions/+page.svelte',
		'users.js': 'routes/admin/users/+page.svelte',
		'teams.js': 'routes/admin/teams/+page.svelte',
		'categories.js': 'routes/admin/categories/+page.svelte',
		'instances.js': 'routes/admin/instances/+page.svelte',
		'challenges.js': 'routes/admin/challenges/+page.svelte',
		'create.js': 'routes/admin/challenges/create/+page.svelte'
	};
	const bundle = { ...graph };
	for (const file of Object.keys(entries)) bundle[file] = chunk(file, ['shared.js']);
	const hints = routeFiles(bundle, (id) => [
		'/project/src/' + ({ ...sources, ...entries } as Record<string, string>)[id]
	]);
	const shell = addHints(html, hints, true);
	for (const [url, layout, page] of [
		['/settings', 'layout.js', 'account.js'],
		['/settings/profile', 'layout.js', 'account.js'],
		['/settings/team', 'layout.js', 'team.js'],
		['/settings/appearance', 'layout.js', 'appearance.js'],
		['/admin/configs', 'admin-layout.js', 'config.js'],
		['/admin', 'admin-layout.js', 'admin.js'],
		['/admin/submissions', 'admin-layout.js', 'logs.js'],
		['/admin/users', 'admin-layout.js', 'users.js'],
		['/admin/teams', 'admin-layout.js', 'teams.js'],
		['/admin/categories', 'admin-layout.js', 'categories.js'],
		['/admin/instances', 'admin-layout.js', 'instances.js'],
		['/admin/challenges', 'admin-layout.js', 'challenges.js'],
		['/admin/challenges/create', 'admin-layout.js', 'create.js']
	]) {
		const links = await warm(url, shell);
		expect(links.map(([href]) => href).sort()).toEqual(
			['/' + layout, '/' + page, '/shared.js'].sort()
		);
	}
	expect(await warm('/settings/unknown', shell)).toEqual([]);
	expect(await warm('/admin/unknown', shell)).toEqual([]);
	expect(await warm('/admin/challenges/42/edit', shell)).toEqual([]);
	expect(await warm('/admin/challenges/42', shell)).toEqual([]);
});

it('warms only the matching profile assets for optional numeric IDs', async () => {
	const entries: Record<string, string> = {
		'player.js': 'routes/account/[[id]]/+page.svelte',
		'team.js': 'routes/team/[[id]]/+page.svelte'
	};
	const bundle = { ...graph };
	for (const file of Object.keys(entries)) bundle[file] = chunk(file, ['shared.js']);
	const hints = routeFiles(bundle, (id) => ['/project/src/' + (entries[id] ?? sources[id])]);
	const shell = addHints(html, hints, true);
	for (const [section, file] of [
		['account', 'player.js'],
		['team', 'team.js']
	]) {
		for (const suffix of ['', '/17']) {
			expect(await warm('/' + section + suffix, shell)).toEqual([
				['/' + file, 'modulepreload', 'script'],
				['/shared.js', 'modulepreload', 'script']
			]);
		}
	}
	for (const route of ['/team/create', '/team/join', '/account/invalid', '/team/17/edit']) {
		expect(await warm(route, shell)).toEqual([]);
	}
});

it('warms only the requested entry page, including on nested team URLs', async () => {
	const forms = [
		'404',
		'signOut',
		'signIn',
		'signUp',
		'forgot',
		'verify',
		'join',
		'team/create',
		'team/join'
	];
	const entries: Record<string, string> = {
		'team.js': 'routes/team/[[id]]/+page.svelte'
	};
	const bundle: OutputBundle = { ...graph, 'team.js': chunk('team.js') };
	forms.forEach((route, index) => {
		const file = 'form' + index + '.js';
		entries[file] = 'routes/' + route + '/+page.svelte';
		bundle[file] = chunk(file, ['shared.js']);
	});
	const hints = routeFiles(bundle, (id) => ['/project/src/' + (entries[id] ?? sources[id])]);
	const shell = addHints(html, hints, true);
	for (const [index, route] of forms.entries()) {
		expect(await warm('/' + route, shell)).toEqual([
			['/form' + index + '.js', 'modulepreload', 'script'],
			['/shared.js', 'modulepreload', 'script']
		]);
	}
});

it('respects a Studio landing override before choosing any route assets', async () => {
	const profile = normalizeSiteContent({ features: { noLandingPage: false } });
	const overlay = createBrandingFiles(profile, output, theme);
	const index = String(overlay['index.html']);
	expect(index.match(/\/theme\.js\?v=/g)).toHaveLength(2);
	expect(await warm('/', index, String(overlay['theme.js']))).toEqual([
		['/landing.js', 'modulepreload', 'script'],
		['/pixel.js', 'modulepreload', 'script']
	]);
});

it('skips missing or ambiguous entries without guessing a node number', () => {
	const entries = routeFiles({ ...graph, 'other.js': chunk('other.js') }, (id) =>
		imports(id === 'other.js' ? 'home.js' : id)
	);
	expect(entries.routes['/home']).toEqual([]);
	expect(addHints(html, routeFiles({}, imports), true)).toBe(html);
});

it.each([
	['Kit', '\t', "'"],
	['Vite after replacing import.meta.hot', '  ', '"']
])('bundles only the root modules from %s', (_, indent, quote) => {
	const loader = (id: number) => `${indent}() => import(${quote}./nodes/${id}${quote}),`;
	const source = ['export const nodes = [', loader(0), loader(1), loader(2), '];'].join('\n');
	const result = bundleRootNodes(source);
	expect(result).toContain("import * as rootLayoutNode from './nodes/0'");
	expect(result).toContain("import * as rootErrorNode from './nodes/1'");
	expect(result).toContain('async () => rootLayoutNode');
	expect(result).toContain('async () => rootErrorNode');
	expect(result).toContain(loader(2));
	expect(bundleRootNodes(source.replace('/1', '/3'))).toBeUndefined();
});

it('only groups the root wrappers when the app actually imports them statically', () => {
	const dir = '/project/.svelte-kit/generated/client-optimized/';
	const app = dir + 'app.js';
	function group(component: string, importers: string[]) {
		const id = dir + 'nodes/0.js';
		return clientChunk(id, {
			getModuleIds: () => [id].values(),
			getModuleInfo: () =>
				({
					id,
					importers,
					importedIds: ['/project/src/routes/' + component + '.svelte']
				}) as unknown as ModuleInfo
		});
	}
	expect(group('+layout', [app])).toBe('layout');
	expect(group('+error', [app])).toBe('layout');
	expect(group('+layout', [])).toBeUndefined();
	expect(group('+error', [dir + 'nodes/2.js'])).toBeUndefined();
	expect(group('admin/+layout', [app])).toBeUndefined();
	expect(group('home/+page', [app])).toBeUndefined();
});
