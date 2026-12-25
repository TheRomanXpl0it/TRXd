import { expect, test } from '@playwright/test';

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
