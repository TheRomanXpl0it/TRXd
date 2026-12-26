import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import type { OutputBundle, OutputChunk } from 'rollup';
import { expect, it } from 'vitest';
import { normalizeSiteContent } from '$lib/site-content';
import { addHints, routeFiles } from '../../../scripts/route-hints.mjs';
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

it('only adds unconditional links for the shared layout and error entries', () => {
	expect(output.match(/rel="modulepreload"/g)).toHaveLength(3);
	expect(output).toContain('href="/root.js"');
	expect(output).toContain('href="/error.js"');
	expect(output).not.toContain('lazy.js');
	expect(output).not.toContain('admin.js');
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
	expect(await warm('/admin')).toEqual([]);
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
		'config.js': 'routes/admin/configs/+page.svelte'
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
		['/admin/configs', 'admin-layout.js', 'config.js']
	]) {
		const links = await warm(url, shell);
		expect(links.map(([href]) => href).sort()).toEqual(
			['/' + layout, '/' + page, '/shared.js'].sort()
		);
	}
	expect(await warm('/settings/unknown', shell)).toEqual([]);
	expect(await warm('/admin', shell)).toEqual([]);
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
