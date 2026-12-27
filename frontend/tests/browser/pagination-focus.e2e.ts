import { expect, test, type Page } from '@playwright/test';

async function holdSecondPage(page: Page) {
	const rows = Array.from({ length: 40 }, (_, index) => ({
		id: index + 1,
		name: 'Participant ' + (index + 1),
		role: 'Player',
		score: 40 - index
	}));
	let release!: () => void;
	const ready = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/api/**', async (route) => {
		const { pathname, searchParams } = new URL(route.request().url());
		if (pathname === '/api/info') {
			return route.fulfill({
				json: { id: 1, name: 'Luna', role: 'Admin', team_id: 1, user_mode: false }
			});
		}
		if (pathname === '/api/scoreboard/graph') return route.fulfill({ json: [] });
		expect(['/api/teams', '/api/users', '/api/scoreboard']).toContain(pathname);
		const offset = Number(searchParams.get('offset'));
		const limit = Number(searchParams.get('limit'));
		// The scoreboard fetches the first two pages together for the leader gap.
		if (offset || limit > 20) await ready;
		const key = pathname === '/api/users' ? 'users' : 'teams';
		return route.fulfill({
			json: { total: rows.length, [key]: rows.slice(offset, offset + limit) }
		});
	});
	return release;
}

for (const url of ['/scoreboard', '/teams', '/users', '/admin/teams', '/admin/users']) {
	test(`keyboard paging on ${url} focuses the new results before the first row`, async ({
		page
	}) => {
		const mobile = url.endsWith('/teams');
		if (mobile) await page.setViewportSize({ width: 390, height: 720 });
		const release = await holdSecondPage(page);
		await page.goto(url);
		const table = page.getByRole('table');
		const status = page.getByRole('navigation', { name: 'pagination' }).getByRole('status');
		const first = table.locator('tbody tr').first();
		await expect(first).toContainText('Participant 1');
		const button = page.getByRole('button', {
			name: mobile ? 'Go to next page' : 'Page 2',
			exact: true
		});
		await button.scrollIntoViewIfNeeded();
		await button.press(mobile ? 'Space' : 'Enter');
		await expect(table).toHaveAttribute('aria-busy', 'true');
		await expect(status).not.toContainText('Results loaded for page 2.');
		await expect(first).toContainText('Participant 1');
		await expect(table).not.toBeFocused();
		release();
		await expect(first).toContainText('Participant 21');
		await expect(table).toBeFocused();
		await expect(table).toHaveAccessibleName(/\S/);
		await expect(status).toHaveText('Results loaded for page 2.');
		await expect(table).toHaveCSS('outline-style', 'solid');
		const navbar = page.getByRole('navigation', { name: 'Main navigation' });
		const bottom = await navbar.evaluate((node) => node.getBoundingClientRect().bottom);
		expect(await table.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
			bottom
		);
		await page.keyboard.press('Tab');
		await expect(first.locator(':focus')).toHaveCount(1);
		await expect(first).toBeInViewport();
	});
}

test('moving focus during a slow page change cancels the transfer and pointer paging keeps focus', async ({
	page
}) => {
	const release = await holdSecondPage(page);
	await page.goto('/users');
	const first = page.getByRole('button', { name: 'Page 1', exact: true });
	const second = page.getByRole('button', { name: 'Page 2', exact: true });
	const table = page.getByRole('table');
	await second.press('Enter');
	await expect(table).toHaveAttribute('aria-busy', 'true');
	await page.keyboard.press('ArrowLeft');
	await expect(first).toBeFocused();
	release();
	await expect(table).toHaveAttribute('aria-busy', 'false');
	await expect(first).toBeFocused();
	await first.click();
	await expect(page).toHaveURL(/\/users$/);
	await expect(table.locator('tbody tr').first()).toContainText('Participant 1');
	await expect(first).toBeFocused();
	await expect(table.locator('tbody tr').first()).toBeInViewport();
});
