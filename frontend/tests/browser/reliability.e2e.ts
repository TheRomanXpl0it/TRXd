import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const player = { id: 8, role: 'Player', name: 'Luna', team_id: 17, user_mode: false };
const challenge = { id: 42, name: 'Paper Planes', category: 'Web', tags: [], points: 100 };

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

for (const url of ['/home', '/challenges?id=42']) {
	test(`${url} explains failed startup and automatically recovers on reconnect`, async ({
		page,
		context
	}) => {
		let attempts = 0;
		await page.route('**/api/**', (route) => {
			const endpoint = new URL(route.request().url()).pathname;
			if (endpoint === '/api/challenges') return route.fulfill({ json: [challenge] });
			expect(endpoint).toBe('/api/info');
			if (++attempts === 1)
				return route.fulfill({ status: 503, json: { error: 'Error fetching user' } });
			return route.fulfill({ json: player });
		});
		await page.goto(url);
		await expect(page.getByRole('alert')).toContainText('Error fetching user');
		await context.setOffline(true);
		const banner = page.getByText("You're offline. Updates will resume", { exact: false });
		await expect(banner).toBeVisible();
		await context.setOffline(false);
		await expect(banner).toHaveCount(0);
		await expect(page.getByRole('alert')).toHaveCount(0);
		if (url === '/home') await expect(page.getByRole('button', { name: 'Luna' })).toBeVisible();
		else await expect(page.getByRole('dialog')).toBeVisible();
		expect(attempts).toBe(2);
	});
}

test('permission failures keep the challenge page and the server explanation until a manual retry', async ({
	page
}) => {
	let reads = 0;
	const reason = 'Your team cannot access this category.';
	// Force the initial preload to fail before the page subscribes to the query.
	let mount!: () => void;
	const board = new Promise<void>((resolve) => (mount = resolve));
	await page.route('**/_app/immutable/nodes/*.js', async (route) => {
		if (!/\/nodes\/[01]\./.test(route.request().url())) await board;
		await route.continue();
	});
	await page.route('**/api/info', (route) => route.fulfill({ json: player }));
	await page.route('**/api/challenges', (route) =>
		++reads === 1
			? route.fulfill({ status: 403, json: { error: reason } })
			: route.fulfill({ json: [challenge] })
	);
	const first = page.waitForResponse('**/api/challenges');
	try {
		await page.goto('/challenges', { waitUntil: 'domcontentloaded' });
		await (await first).finished();
	} finally {
		mount();
	}
	await expect(page.getByRole('alert')).toContainText(reason);
	await expect(page).toHaveURL(/\/challenges$/);
	expect(reads).toBe(1);
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(page.getByRole('button', { name: /View details for Paper Planes/ })).toBeVisible();
	expect(reads).toBe(2);
});

test('a disconnect keeps the draft, refreshes the challenge, and never replays a submission', async ({
	page,
	context
}) => {
	let reads = 0;
	let writes = 0;
	const draft = randomUUID();
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		switch (endpoint) {
			case '/api/info':
				return route.fulfill({ json: player });
			case '/api/challenges':
				return route.fulfill({ json: [{ ...challenge, description: 'Revision ' + ++reads }] });
			case '/api/submissions':
				expect(route.request().postDataJSON().flag).toBe(draft);
				if (++writes === 1) return route.fulfill({ status: 403, body: '403 Forbidden' });
				return route.fulfill({ status: 403, body: 'This category is closed to submissions.' });
			default:
				throw new Error('Unexpected request to ' + endpoint);
		}
	});

	await page.goto('/challenges?id=42');
	const dialog = page.getByRole('dialog');
	const input = dialog.getByLabel('Enter flag');
	const submit = dialog.getByRole('button', { name: 'Submit flag' });
	await input.fill(draft);
	await submit.click();
	await expect(dialog.getByText(/You cannot submit a flag here/)).toBeVisible();
	await context.setOffline(true);
	await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
	await submit.click();
	await expect(dialog.getByText(/You're offline/)).toBeVisible();
	expect(writes).toBe(1);
	await context.setOffline(false);
	await expect(dialog.getByText('Revision 2')).toBeVisible();
	await expect(input).toHaveValue(draft);
	expect(writes).toBe(1);
	await submit.click();
	await expect(dialog.getByText('This category is closed to submissions.')).toBeVisible();
	await expect(input).toHaveValue(draft);
	expect(writes).toBe(2);
});

test('a page error displays the reported reason and an access heading', async ({ page }) => {
	const message = 'Only the challenge owner can edit this draft.';
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { ...player, role: 'Author' } })
	);
	await page.route('**/api/challenges/42', (route) =>
		route.fulfill({ status: 403, json: { error: message } })
	);
	await page.goto('/admin/challenges/42/edit');
	await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
	await expect(page.getByText(message)).toBeVisible();
});
