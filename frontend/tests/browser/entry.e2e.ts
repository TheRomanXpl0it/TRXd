import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const phone = { width: 375, height: 812 };
const email = 'player@example.org';
const player = { id: 8, name: 'Cato', role: 'Player', country: 'ITA' };
const team = { id: 12, name: 'Byte Club', country: 'ITA', members: [player], solves: [] };

async function setup(
	page: Page,
	{ signedIn = false, verification = true, solo = false, member = false } = {}
) {
	await page.route('**/api/**', async (route) => {
		const request = route.request();
		const endpoint = new URL(request.url()).pathname.slice('/api'.length);
		switch (endpoint) {
			case '/info':
				return route.fulfill({
					json: {
						email_verification: verification,
						user_mode: solo,
						...(signedIn ? { ...player, team_id: solo || member ? team.id : null } : {})
					}
				});
			case '/login':
				signedIn = true;
				return route.fulfill({ body: 'OK' });
			case '/register':
				if (request.postDataJSON().name) signedIn = true;
				return route.fulfill({ status: 204 });
			case '/teams/join':
			case '/teams/register':
				member = true;
				return route.fulfill({ json: { success: true } });
			case '/teams/12':
				return route.fulfill({ json: team });
			case '/challenges':
				return route.fulfill({ json: [] });
			default:
				throw new Error('Unexpected request to ' + endpoint);
		}
	});
}

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

async function fillDetails(page: Page) {
	const password = randomUUID();
	await page.getByLabel('Username', { exact: true }).fill(player.name);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByLabel('Confirm password', { exact: true }).fill(password);
}

const viewports = [{ width: 320, height: 640 }, phone, { width: 1440, height: 900 }];

async function frame(page: Page) {
	const panel = page.locator('.entry-panel');
	await expect(panel).toBeVisible();
	const overflow = await panel
		.locator('.entry-body')
		.evaluate((body) => body.scrollHeight - body.clientHeight);
	expect(overflow).toBeLessThanOrEqual(1);
	return Promise.all([panel.boundingBox(), panel.locator('.entry-art > svg').boundingBox()]);
}

for (const verification of [true, false]) {
	test(`sign in and registration keep the same frame with verification ${verification ? 'on' : 'off'}`, async ({
		page
	}) => {
		await setup(page, { verification });
		for (const viewport of viewports) {
			await page.setViewportSize(viewport);
			await page.goto('/signIn');
			const original = await frame(page);
			await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click();
			await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
			expect(await frame(page)).toEqual(original);
			if (verification) {
				await page.getByLabel('Email', { exact: true }).fill(email);
				await page.getByRole('button', { name: 'Send verification email' }).click();
				await expect(page.getByLabel('Verification token')).toBeFocused();
				expect(await frame(page)).toEqual(original);
				await page.getByRole('button', { name: 'Change email' }).click();
				await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
				expect(await frame(page)).toEqual(original);
			}
		}
	});
}

test('a failed event lookup can be retried without losing a private link', async ({ page }) => {
	await setup(page, { solo: true });
	await page.route('**/api/info', (route) => route.fulfill({ status: 503 }), { times: 1 });
	await page.goto('/settings/profile');
	await expect(page.getByRole('alert')).toContainText('Unable to load event information');
	await expect(page).toHaveURL(/\/settings\/profile$/);
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(page).toHaveURL(/\/signIn\?redirect=%2Fsettings%2Fprofile$/);
	await page.goto('/challenges?id=42');
	await expect(page).toHaveURL(/\/signIn\?redirect=%2Fchallenges%3Fid%3D42$/);
	await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
		'href',
		'/signUp?redirect=%2Fchallenges%3Fid%3D42'
	);
});

test('sign in keeps the email and takes the player to the requested form', async ({ page }) => {
	await setup(page);
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto('/signIn?redirect=%2Fteam%2Fcreate');
	const main = page.getByRole('main');
	await expect(page.getByRole('link', { name: 'Sign up' })).toHaveAttribute(
		'href',
		'/signUp?redirect=%2Fteam%2Fcreate'
	);
	const submit = page.getByRole('button', { name: 'Sign in', exact: true });
	await expect(submit).toBeInViewport({ ratio: 1 });
	await main.getByLabel('Email', { exact: true }).fill(email);
	const password = main.getByLabel('Password', { exact: true });
	const value = randomUUID();
	await password.fill(value);
	await main.getByRole('button', { name: 'Show password' }).click();
	await expect(password).toHaveAttribute('type', 'text');
	await expect(password).toHaveValue(value);
	await main.getByRole('button', { name: 'Hide password' }).click();
	await expect(password).toHaveAttribute('type', 'password');
	await page.getByRole('checkbox', { name: 'Remember my email' }).check();
	await submit.click();
	await expect(page).toHaveURL(/\/team\/create$/);
	await expect(page.getByLabel('Confirm password')).toHaveValue('');
	expect(await page.evaluate(() => localStorage.getItem('trxd_remember_email'))).toBe(email);
});

test('registration supports a failed delivery, a changed address and manual verification', async ({
	page
}) => {
	await setup(page);
	await page.setViewportSize(phone);
	await page.route(
		'**/api/register',
		(route) => route.fulfill({ status: 400, json: { error: 'Please retry.' } }),
		{ times: 1 }
	);
	await page.goto('/signUp');
	const address = page.getByLabel('Email', { exact: true });
	const send = page.getByRole('button', { name: 'Send verification email' });
	await address.fill(email);
	await send.click();
	await expect(page.getByRole('alert')).toHaveText('Please retry.');
	await page.reload();
	await expect(address).toBeVisible();
	await address.fill(email);
	await send.click();
	const token = page.getByLabel('Verification token');
	await expect(token).toBeFocused();
	await page.getByRole('button', { name: 'Change email' }).click();
	await expect(address).toBeFocused();
	await expect(address).toHaveValue(email);
	const next = 'cato@example.org';
	await address.fill(next);
	await send.click();
	await expect(page.getByText(next, { exact: true })).toBeVisible();
	await token.fill(randomUUID());
	await fillDetails(page);
	const submit = page.getByRole('button', { name: 'Complete sign up' });
	await expect(submit).toBeInViewport({ ratio: 1 });
	await submit.click();
	await expect(page).toHaveURL(/\/team$/);
	await expect(page.getByRole('heading', { name: 'Team setup' })).toBeVisible();
	expect(await page.evaluate(() => sessionStorage.getItem('pending-signup'))).toBeNull();
});

test('direct registration works with no email verification or teams', async ({ page }) => {
	await setup(page, { solo: true, verification: false });
	await page.goto('/signIn');
	await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveCount(0);
	await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click();
	await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
	await page.getByLabel('Email', { exact: true }).fill(email);
	await fillDetails(page);
	await page.getByRole('button', { name: 'Sign up', exact: true }).click();
	await expect(page).toHaveURL(/\/challenges$/);
	await expect(page.getByText('No challenges found.')).toBeVisible();
	for (const url of ['/team/create', '/team/join']) {
		await page.goto(url);
		await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
		await expect(page.getByText('404', { exact: true })).toBeVisible();
		await expect(page.getByLabel('Team name')).toHaveCount(0);
	}
});

test('a verification link lets the player choose account details without retyping the token', async ({
	page
}) => {
	await setup(page);
	await page.goto('/verify?token=' + randomUUID());
	await expect(page.getByText('Verification link received')).toBeVisible();
	await expect(page.getByLabel('Verification token')).toHaveCount(0);
	await fillDetails(page);
	await page.getByRole('button', { name: 'Complete sign up' }).click();
	await expect(page).toHaveURL(/\/team$/);
});

test('a challenge link survives both sign-in and team setup', async ({ page }) => {
	await setup(page);
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{
					id: 42,
					name: 'Paper Planes',
					category: 'Web',
					tags: [],
					points: 100
				}
			]
		})
	);
	await page.goto('/challenges?id=42');
	await page.getByLabel('Email', { exact: true }).fill(email);
	await page.getByLabel('Password', { exact: true }).fill(randomUUID());
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await page.getByRole('link', { name: 'Go to Team Page' }).click();
	await page.getByRole('link', { name: 'Create team' }).click();
	await expect(page.getByLabel('Confirm password')).toBeVisible();
	await page.getByRole('link', { name: 'Join team' }).click();
	await expect(page.getByRole('button', { name: 'Join team' })).toBeVisible();
	await page.getByLabel('Team name').fill(team.name);
	await page.getByLabel('Team password', { exact: true }).fill(randomUUID());
	await page.getByRole('button', { name: 'Join team' }).click();
	await expect(page).toHaveURL(/\/challenges\?id=42$/);
	await expect(
		page.getByRole('dialog').getByRole('heading', { name: 'Paper Planes' })
	).toBeVisible();
});

test('a guest can sign in to accept an invite, then revisiting it skips the join', async ({
	page
}) => {
	await setup(page);
	const token = randomUUID() + '+/=';
	const invitation = '/join?token=' + encodeURIComponent(token);
	const attempts: string[] = [];
	await page.route('**/api/teams/join?**', (route) => {
		attempts.push(new URL(route.request().url()).searchParams.get('token') ?? '');
		return route.fallback();
	});
	await page.goto(invitation);
	await expect(page).toHaveURL(
		(url) => url.pathname === '/signIn' && url.searchParams.get('redirect') === invitation
	);
	expect(attempts).toEqual([]);
	await page.getByLabel('Email', { exact: true }).fill(email);
	await page.getByLabel('Password', { exact: true }).fill(randomUUID());
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await expect(page).toHaveURL(/\/team$/);
	await expect(page.getByRole('heading', { name: team.name })).toBeVisible();
	await page.goto(invitation);
	await expect(page).toHaveURL(/\/team$/);
	await expect(page.getByText('You already belong to a team.')).toBeVisible();
	expect(attempts).toEqual([token]);
});

for (const signedIn of [false, true]) {
	test(`solo events skip invites and team setup for ${signedIn ? 'players' : 'guests'}`, async ({
		page
	}) => {
		await setup(page, { solo: true, signedIn });
		let attempts = 0;
		await page.route('**/api/teams/join?**', (route) => {
			attempts++;
			return route.fallback();
		});
		for (const url of ['/join?token=' + randomUUID(), '/join']) {
			await page.goto(url);
			await expect(page).toHaveURL(signedIn ? /\/challenges$/ : /\/home$/);
			await expect(
				page.getByText('Team invites are unavailable in individual mode.')
			).toBeVisible();
		}
		expect(attempts).toBe(0);
	});
}

test('retrying a profile lookup after an invite does not use the invite twice', async ({
	page
}) => {
	await setup(page, { signedIn: true });
	let attempts = 0;
	let lookups = 0;
	await page.route('**/api/teams/join?**', (route) => {
		attempts++;
		return route.fallback();
	});
	await page.route('**/api/info', (route) =>
		++lookups === 2 ? route.fulfill({ status: 503 }) : route.fallback()
	);
	await page.goto('/join?token=' + randomUUID());
	await expect(page.getByRole('alert')).toContainText('You joined the team');
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(page).toHaveURL(/\/team$/);
	await expect(page.getByRole('heading', { name: team.name })).toBeVisible();
	expect(attempts).toBe(1);
});

test('team setup keeps both controls and the first input in place across layouts', async ({
	page
}) => {
	await setup(page, { signedIn: true });
	await page.goto('/team');
	const selector = page.getByRole('navigation', { name: 'Team setup' });
	const name = page.getByLabel('Team name');
	const bounds = () => Promise.all([selector.boundingBox(), name.boundingBox(), frame(page)]);
	for (const viewport of viewports) {
		await page.setViewportSize(viewport);
		await expect(selector.getByRole('link', { name: 'Join team' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		const original = await bounds();
		await selector.getByRole('link', { name: 'Create team' }).click();
		await expect(page.getByLabel('Confirm password')).toBeVisible();
		expect(await bounds()).toEqual(original);
		await expect(page.getByRole('button', { name: 'Create team' })).toBeInViewport({ ratio: 1 });
		await selector.getByRole('link', { name: 'Join team' }).click();
		await expect(page.getByLabel('Confirm password')).toHaveCount(0);
		expect(await bounds()).toEqual(original);
	}
});

for (const action of ['join', 'create'] as const) {
	test('a player can ' + action + ' a team and see the updated profile', async ({ page }) => {
		await setup(page, { signedIn: true });
		await page.setViewportSize(phone);
		await page.goto('/team/' + action);
		const form = page.locator('main form');
		await page.getByLabel('Team name').fill(team.name);
		await expect(form.locator('svg[viewBox="0 0 100 100"]')).toBeVisible();
		const password = randomUUID();
		await page.getByLabel('Team password', { exact: true }).fill(password);
		const submit = form.getByRole('button', {
			name: action === 'join' ? 'Join team' : 'Create team'
		});
		if (action === 'create') {
			const confirmation = page.getByLabel('Confirm password');
			await confirmation.fill(randomUUID());
			await submit.click();
			await expect(page.getByRole('alert')).toHaveText('Passwords do not match.');
			await confirmation.fill(password);
			await expect(page.getByText('Matches')).toBeVisible();
		}
		await submit.click();
		await expect(page).toHaveURL(/\/team$/);
		await expect(page.getByRole('heading', { name: team.name })).toBeVisible();
		await page.goto('/team/create');
		await expect(page).toHaveURL(/\/team$/);
		await expect(page.getByRole('heading', { name: team.name })).toBeVisible();
	});
}

test('registration labels focus their input without downloading checkbox controls', async ({
	page
}) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { file: string; name?: string }>;
	const names = new Map(Object.values(manifest).map(({ file, name }) => ['/' + file, name]));
	const loaded = new Set<string>();
	page.on('request', (request) => {
		const name = names.get(new URL(request.url()).pathname);
		if (name) loaded.add(name);
	});
	await setup(page);
	await page.goto('/signUp');
	const label = page.locator('label[for=email]');
	await label.click();
	await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
	await expect(label).toHaveAttribute('data-slot', 'label');
	expect(
		await label.evaluate((node) =>
			node.dispatchEvent(
				new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 })
			)
		)
	).toBe(false);
	expect(loaded.has('fields')).toBe(false);
	expect(loaded.has('bits-core')).toBe(false);
	await page.goto('/signIn');
	await expect(page.getByRole('checkbox')).toBeVisible();
	expect(loaded.has('fields')).toBe(true);
});
