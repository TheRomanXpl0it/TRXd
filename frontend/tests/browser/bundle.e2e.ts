import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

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
		if (label === 'deployment') {
			expect(chunks, label).toContain('monaco');
		} else {
			expect(chunks, label).not.toContain('monaco');
		}
		if (['signIn', 'home', 'challenges'].includes(label)) {
			expect(chunks, label).not.toContain('country-flag');
		}
		if (label === 'challenges') expect(chunks).not.toContain('markdown');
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
	await page.goto('/home');
	const heading = page.getByRole('main').getByRole('heading', { level: 1 });
	await expect(heading).toBeVisible();
	const homeAssets = measure('home');
	await page.goto('/');
	await expect(heading).toBeVisible();
	const rootAssets = measure('root');
	if (new URL(page.url()).pathname === '/home') expect(rootAssets).toEqual(homeAssets);
	signedIn = true;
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
	const flag = page.getByRole('img', { name: 'IT flag' });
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
