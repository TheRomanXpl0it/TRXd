// @vitest-environment node
import { expect, it } from 'vitest';
import { compile } from 'svelte/compiler';
import { hasClientOnlyRoutes, serverPlaceholder } from '../../../scripts/client-only-views';

const spa = 'export const ssr = false; export const prerender = false;';

it('recognizes a static client-only layout with typed universal loaders', async () => {
	const modules = new Map([
		['+layout.ts', spa + 'export async function load({ url }: { url: URL }) { return { url }; }'],
		['team/+page.ts', 'export const load: PageLoad = () => ({});']
	]);
	expect(await hasClientOnlyRoutes(modules)).toBe(true);
});

it.each([
	['+layout.ts', 'export const ssr = true; export const prerender = false;'],
	['+layout.ts', 'export const ssr = false; export const prerender = "auto";'],
	['+layout.ts', '/* ' + spa + ' */'],
	['+layout.ts', 'export const ssr = false;'],
	['+layout.ts', 'export const ssr = enabled; export const prerender = false;'],
	['team/+page.ts', 'export const ssr = true;'],
	['team/+layout.js', 'export const prerender = true;'],
	['team/+page.ts', 'export * from "./options";'],
	['team/+page.ts', 'export { enabled as ssr } from "./options";'],
	['team/+page.server.ts', 'export function load() {}'],
	['+server.ts', 'export function GET() {}']
])('keeps the full server build for %s containing %s', async (file, source) => {
	const modules = new Map([['+layout.ts', spa]]);
	modules.set(file, source);
	expect(await hasClientOnlyRoutes(modules)).toBe(false);
});

it.each([
	'/src/routes/+layout.svelte',
	'/src/routes/admin/+layout.svelte',
	'/src/routes/settings/+layout.svelte',
	'/src/routes/+page.svelte',
	'/src/routes/+error.svelte'
])('compiles a guarded server placeholder for %s', (file) => {
	const result = compile(serverPlaceholder(file), { filename: file, generate: 'server' });
	expect(result.warnings).toEqual([]);
	expect(result.js.code).toContain('Unexpected server render');
	if (file.endsWith('/+layout.svelte')) expect(result.js.code).toContain('children');
	else expect(result.js.code).not.toContain('children');
});
