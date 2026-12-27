import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

test('the production client versions the flag set together and emits each distinct SVG once', async () => {
	const countries = JSON.parse(readFileSync('src/lib/data/countries.json', 'utf8')) as {
		iso2: string;
		iso3?: string;
	}[];
	const flags = await import('country-flag-icons/string/3x2');
	const dir = 'build/_app/immutable/assets';
	const files = readdirSync(dir).filter((file) => file.startsWith('flag-'));
	const versions = new Set(files.map((file) => file.split('.')[1]));
	expect(versions.size).toBe(1);
	const [version] = versions;
	expect(version).toMatch(/^[\w-]{8}$/);
	const expected = new Set(
		countries.filter((c) => c.iso3).map(({ iso2 }) => flags[iso2 as keyof typeof flags])
	);
	const emitted = files.map((file) => readFileSync(`${dir}/${file}`, 'utf8'));
	expect(emitted.length).toBe(expected.size);
	expect(new Set(emitted)).toEqual(expected);
});

test('the production layout fits in one byte per character', () => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { file: string; name?: string }>;
	const layout = Object.values(manifest).find((chunk) => chunk.name === 'layout');
	if (!layout) throw new Error('Expected the shared layout bundle');
	const source = readFileSync('build/' + layout.file, 'utf8');
	expect(Buffer.from(source, 'latin1').toString('latin1') === source).toBe(true);
});

// Count the files requested by the real production client, including module preloads.
// Compression is estimated per file so the result does not depend on the preview server.
test('public, player and admin pages keep Monaco out of the initial bundle', async ({ page }) => {
	test.setTimeout(90_000);
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { name?: string; file: string }>;
	const names = new Map(
		Object.entries(manifest).map(([source, { file, name }]) => [
			'/' + file,
			source === 'src/lib/monaco.ts' || source === 'virtual:trxd-monaco.css' ? 'monaco' : name
		])
	);
	const assets = new Map<string, { raw: number; gzip: number }>();
	const report: { page: string; requests: number; rawKiB: number; gzipKiB: number }[] = [];
	const requested: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.hostname === '127.0.0.1' && /\.(css|js)$/.test(url.pathname))
			requested.push(url.pathname);
	});

	function measure(label: string) {
		const files = requested.splice(0);
		expect(files.length, label).toBeGreaterThan(0);
		for (const file of files) {
			if (assets.has(file)) continue;
			const body = readFileSync('build' + file);
			assets.set(file, { raw: body.length, gzip: gzipSync(body, { level: 6 }).length });
		}
		const sizes = files.map((file) => ({ file, name: names.get(file), ...assets.get(file)! }));
		const chunks = sizes.map(({ name }) => name);
		const animation = '/' + manifest['src/lib/components/ui/PixelBackground.svelte'].file;
		if (label === 'scoreboard' || label === 'challenges') expect(files, label).toContain(animation);
		else if (label !== 'open-challenge') expect(files, label).not.toContain(animation);
		if (label === 'deployment') {
			expect(chunks, label).toContain('monaco');
		} else {
			expect(chunks, label).not.toContain('monaco');
		}
		if (['signIn', 'home', 'challenges'].includes(label)) {
			expect(chunks, label).not.toContain('country-flag');
		}
		if (['signIn', 'signUp', 'verify', 'forgot', 'users', 'teams'].includes(label)) {
			expect(chunks, label).not.toContain('controls');
			expect(chunks, label).not.toContain('overlays');
			expect(chunks, label).not.toContain('tooltips');
			expect(chunks, label).not.toContain('menus');
		}
		if (['home', 'signed-in-home', 'challenges', 'scoreboard'].includes(label)) {
			expect(chunks, label).not.toContain('settings');
			expect(chunks, label).not.toContain('menus');
		}
		if (label === 'home' || label === 'signed-in-home') {
			expect(chunks).not.toContain('controls');
			expect(chunks).not.toContain('variants');
			expect(files).not.toContain('/' + manifest['src/lib/components/AccountMenu.svelte'].file);
			expect(files).not.toContain('/' + manifest['src/lib/components/ui/sheet/index.ts'].file);
		}
		if (label === 'admin' || label === 'editor') expect(chunks, label).not.toContain('tooltips');
		if (label === 'challenges' || label === 'open-challenge') {
			expect(chunks, label).not.toContain('fields');
			expect(chunks, label).not.toContain('tooltips');
		}
		if (label === 'challenges') {
			expect(chunks).not.toContain('markdown');
			// A dialog's outside-click check must not load the menu implementation.
			const controls = sizes.find(({ name }) => name === 'controls');
			expect(controls).toBeDefined();
			const code = readFileSync('build' + controls!.file, 'utf8');
			expect(code).toContain('data-context-menu-trigger');
			expect(code).toContain('data-context-menu-content');
			expect(code).not.toContain('menuitemselect');
		}
		if (label === 'open-challenge') expect(chunks).toContain('markdown');
		if (process.env.TRXD_BUNDLE_REPORT) {
			const raw = sizes.reduce((n, item) => n + item.raw, 0);
			const gzip = sizes.reduce((n, item) => n + item.gzip, 0);
			report.push({
				page: label,
				requests: files.length,
				rawKiB: Number((raw / 1024).toFixed(1)),
				gzipKiB: Number((gzip / 1024).toFixed(1))
			});
			if (process.env.TRXD_BUNDLE_REPORT === 'files') {
				console.log(
					'TRXD_BUNDLE ' + JSON.stringify({ label, requests: files.length, raw, gzip, sizes })
				);
			}
		}
		return files.sort();
	}

	let signedIn = false;
	let admin = false;
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		switch (endpoint) {
			case '/api/info':
				return route.fulfill({
					json: signedIn
						? {
								id: 8,
								role: admin ? 'Admin' : 'Player',
								name: 'Luna',
								team_id: 1,
								user_mode: false
							}
						: { user_mode: false, email_verification: true }
				});
			case '/api/users':
			case '/api/teams':
				return route.fulfill({
					json: {
						total: 40,
						[endpoint === '/api/users' ? 'users' : 'teams']: [
							{ id: 1, name: 'Byte Club', score: 100, country: 'ITA' }
						]
					}
				});
			case '/api/challenges':
				return route.fulfill({
					json: [
						{
							id: 42,
							name: 'Paper Planes',
							category: 'Web',
							tags: [],
							points: 100,
							description: '**Find the flag**'
						}
					]
				});
			case '/api/scoreboard':
				return route.fulfill({
					json: {
						total: 1,
						teams: [{ id: 1, name: 'Byte Club', score: 100, country: 'ITA' }]
					}
				});
			case '/api/scoreboard/graph':
			case '/api/instances':
				return route.fulfill({ json: [] });
			case '/api/stats':
				return route.fulfill({
					json: {
						total_released_challenges: 1,
						total_challenges: 1,
						total_users: 3,
						total_submissions: 5,
						total_correct_submissions: 2
					}
				});
			case '/api/categories':
				return route.fulfill({ json: ['Web'] });
			case '/api/challenges/42':
				return route.fulfill({
					json: {
						name: 'Paper Planes',
						category: 'Web',
						tags: [],
						points: 100,
						instance_type: 'Compose',
						compose: 'services: {}'
					}
				});
			default:
				throw new Error('Unexpected API request ' + endpoint);
		}
	});

	await page.goto('/signIn');
	await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
	measure('signIn');
	for (const screen of ['signUp', 'verify', 'forgot']) {
		await page.goto('/' + screen);
		await expect(page.locator('#entry-heading')).toBeVisible();
		measure(screen);
	}
	await page.goto('/home');
	const heading = page.getByRole('main').getByRole('heading', { level: 1 });
	await expect(heading).toBeVisible();
	const homeAssets = measure('home');
	await page.goto('/');
	await expect(heading).toBeVisible();
	const rootAssets = measure('root');
	if (new URL(page.url()).pathname === '/home') expect(rootAssets).toEqual(homeAssets);
	signedIn = true;
	await page.goto('/home');
	await expect(page.getByRole('button', { name: 'Luna' })).toBeVisible();
	measure('signed-in-home');
	for (const directory of ['users', 'teams']) {
		await page.goto('/' + directory);
		await expect(page.getByRole('navigation', { name: 'pagination' })).toBeVisible();
		measure(directory);
	}
	await page.goto('/challenges');
	const card = page.getByRole('button', { name: 'View details for Paper Planes' });
	await expect(card).toBeVisible();
	measure('challenges');
	await card.click();
	await expect(page.getByRole('dialog').getByText('Find the flag')).toBeVisible();
	measure('open-challenge');
	await page.keyboard.press('Escape');
	await page
		.getByRole('navigation', { name: 'Main navigation' })
		.getByRole('link', { name: 'Scoreboard' })
		.click();
	await expect(page.getByRole('table').getByText('Byte Club')).toBeVisible();
	measure('to-scoreboard');
	await page.goto('/scoreboard');
	await expect(page.getByRole('table').getByText('Byte Club')).toBeVisible();
	const flag = page.getByRole('table', { name: 'Standings' }).getByRole('img', { name: 'IT flag' });
	await expect(flag).toHaveAttribute('src', /\/flag-IT\.[\w-]+\.svg$/);
	await flag.scrollIntoViewIfNeeded();
	await expect
		.poll(() => flag.evaluate((image: HTMLImageElement) => image.naturalWidth))
		.toBeGreaterThan(0);
	measure('scoreboard');
	admin = true;
	await page.goto('/admin');
	await expect(page.getByText('1/1', { exact: true })).toBeVisible();
	measure('admin');
	await page.goto('/admin/challenges/42/edit');
	await expect(page.getByLabel(/Challenge name/)).toHaveValue('Paper Planes');
	measure('editor');
	await page.getByRole('button', { name: 'Deployment', exact: true }).click();
	await expect(page.locator('.monaco-editor .view-lines').first()).toContainText('services');
	const editorFiles = measure('deployment');
	expect(editorFiles.filter((file) => file.endsWith('.js'))).toHaveLength(1);
	expect(editorFiles.filter((file) => file.endsWith('.css'))).toHaveLength(1);
	if (report.length) console.table(report);
	expect(await page.pageErrors()).toEqual([]);
});

test('a direct board visit loads the canvas while account lookup is pending', async ({ page }) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const asset = '/' + manifest['src/lib/components/ui/PixelBackground.svelte'].file;
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/api/**', async (route) => {
		const url = new URL(route.request().url());
		if (url.pathname !== '/api/info') return route.fulfill({ json: [] });
		await pending;
		await route.fulfill({ json: { id: 8, role: 'Player', name: 'Luna', team_id: 1 } });
	});
	const requested = page.waitForRequest((request) => new URL(request.url()).pathname === asset);
	try {
		await page.goto('/challenges', { waitUntil: 'commit' });
		await requested;
		await expect(page.locator('#pixel-bg')).toHaveCount(0);
	} finally {
		release();
	}
	await expect(page.locator('#pixel-bg')).toBeVisible();
});
