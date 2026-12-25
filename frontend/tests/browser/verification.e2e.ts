import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('verification in a new tab resumes the invitation once in the signup tab', async ({
	page,
	context
}) => {
	const invitation = randomUUID() + '+/=';
	const verification = randomUUID();
	const password = randomUUID();
	const player = { id: 8, name: 'Cato', role: 'Player', email: 'player@example.org' };
	const team = { id: 12, name: 'Byte Club', country: 'ITA', members: [player], solves: [] };
	let signedIn = false;
	const joins: (string | null)[] = [];
	await context.route('**/api/**', (route) => {
		const request = route.request();
		const url = new URL(request.url());
		switch (url.pathname) {
			case '/api/info':
				return route.fulfill({
					json: {
						email_verification: true,
						user_mode: false,
						...(signedIn ? { id: player.id, name: player.name, role: player.role } : {}),
						team_id: joins.length ? team.id : null
					}
				});
			case '/api/register':
				if (request.postDataJSON().token === verification) signedIn = true;
				return route.fulfill({ status: 204 });
			case '/api/users/8':
				return route.fulfill({ json: player });
			case '/api/teams/join':
				joins.push(url.searchParams.get('token'));
				return route.fulfill({ json: { success: true } });
			case '/api/teams/12':
				return route.fulfill({ json: team });
			default:
				throw new Error('Unexpected request to ' + url.pathname);
		}
	});

	await page.goto('/join?token=' + encodeURIComponent(invitation));
	await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click();
	await page
		.getByRole('region', { name: 'Create an account' })
		.getByLabel('Email', { exact: true })
		.fill(player.email);
	await page.getByRole('button', { name: 'Send verification email' }).click();
	await expect(page.getByText('Keep this tab open', { exact: false })).toBeVisible();
	const link = await context.newPage();
	await link.goto('/verify?token=' + verification);
	expect(await link.evaluate(() => sessionStorage.getItem('pending-signup'))).toBeNull();
	await link.getByLabel('Username', { exact: true }).fill(player.name);
	await link.getByLabel('Password', { exact: true }).fill(password);
	await link.getByLabel('Confirm password', { exact: true }).fill(password);
	await link.getByRole('button', { name: 'Complete sign up' }).click();

	await expect(link.getByText('Return to the tab where you signed up to continue.')).toBeVisible();
	await expect(link).toHaveURL(/\/verify$/);
	await expect(page).toHaveURL(/\/team$/);
	await expect(page.getByRole('heading', { name: team.name })).toBeVisible();
	expect(joins).toEqual([invitation]);
	expect(await page.evaluate(() => sessionStorage.getItem('pending-signup'))).toBeNull();
	const stored = await page.evaluate(() => JSON.stringify(localStorage));
	for (const secret of [invitation, verification, password]) expect(stored).not.toContain(secret);
	expect(await page.pageErrors()).toEqual([]);
	expect(await link.pageErrors()).toEqual([]);
});
