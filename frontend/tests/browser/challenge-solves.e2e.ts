import { expect, test } from '@playwright/test';

test('mobile solve pages preserve ranks and reuse recent results after reopening', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const solves = Array.from({ length: 45 }, (_, i) => ({
		id: i + 1,
		name: `Team ${i + 1}`,
		timestamp: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
	})).reverse();
	let requests = 0;
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		if (endpoint === '/api/info')
			return route.fulfill({
				json: { id: 8, name: 'Luna', role: 'Player', team_id: 17, user_mode: false }
			});
		if (endpoint === '/api/challenges')
			return route.fulfill({
				json: [
					{
						id: 42,
						name: 'Paper Planes',
						category: 'Web',
						tags: [],
						points: 100,
						solves: solves.length
					}
				]
			});
		if (endpoint === '/api/challenges/42/solves') {
			requests++;
			return route.fulfill({ json: solves });
		}
		throw new Error('Unexpected request to ' + endpoint);
	});

	await page.goto('/challenges?id=42');
	const dialog = page.getByRole('dialog');
	const rows = dialog.locator('tbody tr');
	const tab = dialog.getByRole('tab', { name: 'Solves' });
	await tab.click();
	await expect(rows).toHaveCount(20);
	await expect(rows.first()).toContainText('First solve');
	await expect(rows.first().getByRole('link', { name: 'Team 1' })).toHaveAttribute(
		'href',
		'/team/1'
	);
	await expect(dialog.getByRole('button', { name: 'Previous solves' })).toBeDisabled();
	const next = dialog.getByRole('button', { name: 'Next solves' });
	await next.press('Enter');
	await expect(rows.first().locator('td').first()).toHaveText('21');
	await expect(rows.first().getByRole('link')).toHaveText('Team 21');
	await expect(dialog.getByText('First solve')).toHaveCount(0);
	await dialog.getByRole('combobox', { name: 'Solve range' }).selectOption('3');
	await expect(rows).toHaveCount(5);
	await expect(rows.first().locator('td').first()).toHaveText('41');
	await expect(rows.last().getByRole('link')).toHaveText('Team 45');
	await expect(next).toBeDisabled();
	expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);

	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'View details for Paper Planes' }).click();
	await tab.click();
	await expect(rows.first()).toContainText('First solve');
	expect(requests).toBe(1);
	expect(await page.pageErrors()).toEqual([]);
});
