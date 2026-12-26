import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('sign-out stays on the page after a failure and clears the account after a successful retry', async ({
	page
}) => {
	let attempts = 0;
	let signedIn = true;
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		if (endpoint === '/api/info')
			return route.fulfill({
				json: {
					user_mode: false,
					...(signedIn ? { id: 8, name: 'Luna', role: 'Player', team_id: 17 } : {})
				}
			});
		expect(endpoint).toBe('/api/logout');
		expect(route.request().method()).toBe('POST');
		if (++attempts === 1)
			return route.fulfill({ status: 500, json: { error: 'Error destroying session' } });
		signedIn = false;
		return route.fulfill({ body: 'OK' });
	});
	await page.goto('/signOut');
	await expect(page.getByRole('alert')).toContainText('Error destroying session');
	await expect(page).toHaveURL(/\/signOut$/);
	await expect(page.getByRole('button', { name: 'Luna' })).toBeVisible();
	expect(attempts).toBe(1);
	await page.getByRole('button', { name: 'Retry sign-out' }).click();
	await expect(page).toHaveURL(/\/(?:home)?$/);
	await expect(page.getByRole('navigation').getByRole('link', { name: 'Sign in' })).toBeVisible();
	expect(attempts).toBe(2);
	expect(await page.pageErrors()).toEqual([]);
});

for (const [url, size] of [
	['/signOut', '16px'],
	['/join?token=' + crypto.randomUUID(), '48px']
]) {
	test('the ' + url.split('?')[0] + ' indicator loads without form controls', async ({ page }) => {
		const manifest = JSON.parse(
			readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
		) as Record<string, { file: string; name?: string }>;
		const modules = new Map(Object.values(manifest).map(({ file, name }) => ['/' + file, name]));
		const loaded = new Set<string>();
		page.on('request', (request) => {
			const name = modules.get(new URL(request.url()).pathname);
			if (name) loaded.add(name);
		});
		let release!: () => void;
		const pending = new Promise<void>((done) => (release = done));
		await page.route('**/api/**', async (route) => {
			if (new URL(route.request().url()).pathname === '/api/info')
				return route.fulfill({ json: { id: 8, name: 'Luna', role: 'Player', user_mode: false } });
			await pending;
			await route.abort();
		});
		try {
			await page.goto(url);
			const indicator = page.getByRole('status', { name: 'Loading', exact: true });
			await expect(indicator).toBeVisible();
			await expect(indicator).toHaveCSS('width', size);
			await expect(indicator).toHaveCSS('height', size);
			for (const name of ['fields', 'bits-core', 'controls'])
				expect(loaded.has(name), name).toBe(false);
			if (url.startsWith('/join')) expect(loaded.has('variants')).toBe(false);
		} finally {
			release();
		}
	});
}
