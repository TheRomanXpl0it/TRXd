import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const cards = [
	{ id: 8, name: 'Paper Planes', category: 'Web', tags: ['intro'], points: 300, solved: true },
	{ id: 5, name: 'Caffè Receipt', category: 'Web', tags: ['logic'], points: 150 },
	{ id: 3, name: 'Time Capsule', category: 'Web', tags: ['intro'], points: 75 },
	{ id: 2, name: 'Three Signs', category: 'Crypto', tags: ['logic'], points: 120, solved: true }
];

test.beforeEach(async ({ page }) => {
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		expect(route.request().method()).toBe('GET');
		if (endpoint === '/api/info')
			return route.fulfill({
				json: {
					id: 41,
					role: 'Player',
					name: 'Luna',
					team_id: 17,
					user_mode: false
				}
			});
		if (endpoint === '/api/challenges') return route.fulfill({ json: cards });
		throw new Error('Unexpected request to ' + endpoint);
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

test('a first solve replaces the available droplet with the earned marker after refresh', async ({
	page
}) => {
	let solved = false;
	const flag = randomUUID();
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{ ...cards[0], solves: 1, first_blood: false },
				{
					...cards[1],
					solves: solved ? 1 : 0,
					solved,
					first_blood: solved,
					host: 'example.org',
					conn_type: 'TCP',
					hash_domain: true,
					port: 0
				}
			]
		})
	);
	await page.route('**/api/submissions', (route) => {
		expect(route.request().method()).toBe('POST');
		expect(route.request().postDataJSON()).toEqual({ flag, chall_id: 5 });
		solved = true;
		return route.fulfill({ json: { status: 'Correct', first_blood: true } });
	});
	await page.goto('/challenges');
	const card = page.getByRole('button', { name: /View details for Caffè Receipt/ });
	await expect(card).toHaveAccessibleDescription(/First blood available/);
	await expect(
		page.getByRole('button', { name: /View details for Paper Planes/ })
	).not.toHaveAccessibleDescription(/First blood/);
	await card.click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('ncat --ssl example.org 443')).toBeVisible();
	await dialog.getByLabel('Enter flag').fill(flag);
	await dialog.getByRole('button', { name: 'Submit flag' }).click();
	await expect(dialog.getByText('Challenge solved!')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(card).toHaveAccessibleDescription(/First blood earned/);
	await expect(card).toContainText('1 solve');
});

test('teamless authors can check a flag repeatedly without recording a solve or starting an instance', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: { id: 41, name: 'Luna', role: 'Author', user_mode: false, team_id: null }
		})
	);
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: [{ ...cards[1], instance: true, solves: 0 }] })
	);
	let checks = 0;
	await page.route('**/api/submissions', (route) => {
		checks++;
		return route.fulfill({
			json: { status: checks === 1 ? 'Correct' : 'Wrong', first_blood: false }
		});
	});
	await page.goto('/challenges?id=5');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('button', { name: 'Start Instance' })).toHaveCount(0);
	await expect(dialog.getByRole('link', { name: 'Join or create a team' })).toHaveAttribute(
		'href',
		'/team?redirect=%2Fchallenges%3Fid%3D5'
	);
	const input = dialog.getByLabel('Enter flag');
	const check = dialog.getByRole('button', { name: 'Check flag' });
	await input.fill(randomUUID());
	await check.click();
	await expect(page.getByText('Valid flag.')).toBeVisible();
	await input.fill(randomUUID());
	await check.click();
	await expect(input).toHaveAttribute('aria-invalid', 'true');
	await expect(dialog.getByText('Challenge solved!')).toHaveCount(0);
	expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
	expect(checks).toBe(2);
});

test('the catalog polls once per minute during play and only on demand after the event', async ({
	page
}) => {
	const start = Date.UTC(2026, 3, 24, 19);
	await page.clock.install({ time: start });
	let requests = 0;
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: {
				id: 41,
				role: 'Player',
				team_id: 17,
				user_mode: false,
				start_time: new Date(start - 60_000).toISOString(),
				end_time: new Date(start + 90_000).toISOString()
			}
		})
	);
	await page.route('**/api/challenges', (route) => {
		requests++;
		return route.fulfill({ json: cards });
	});
	await page.goto('/challenges');
	const refresh = page.getByRole('button', { name: 'Refresh challenges' });
	await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
	await expect(refresh).toBeEnabled();
	await page.clock.fastForward(31_000);
	expect(requests).toBe(1);
	await page.clock.fastForward(31_000);
	await expect.poll(() => requests).toBe(2);
	await expect(refresh).toBeEnabled();
	await page.clock.fastForward(31_000);
	await expect(page.getByText(/Flag submissions are closed/)).toBeVisible();
	const atEnd = requests;
	await page.clock.fastForward(180_000);
	expect(requests).toBe(atEnd);
	await refresh.click();
	await expect.poll(() => requests).toBe(atEnd + 1);
});

test('an instance expiry checks the catalog once and waits for the slot to be released', async ({
	page
}) => {
	await page.clock.install();
	let requests = 0;
	const challenge = { ...cards[1], instance_type: 'Container', instance: true };
	await page.route('**/api/challenges', (route) => {
		requests++;
		return route.fulfill({
			json: [
				requests < 3
					? {
							...challenge,
							instance_host: 'box.example.org',
							instance_port: 31337,
							timeout: requests === 1 ? 15 : 0
						}
					: challenge
			]
		});
	});
	await page.goto('/challenges?id=5');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('button', { name: 'Stop Instance' })).toBeVisible();
	await page.clock.fastForward(16_000);
	await expect.poll(() => requests).toBe(2);
	await expect(dialog.getByText(/Instance expired/)).toBeVisible();
	await page.clock.fastForward(10_000);
	expect(requests).toBe(2);
	await dialog.getByRole('button', { name: 'Check status' }).click();
	await expect(dialog.getByRole('button', { name: 'Start Instance' })).toBeVisible();
	expect(requests).toBe(3);
});

test('stopping an instance from the challenge dialog requires confirmation', async ({ page }) => {
	let stops = 0;
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{
					...cards[1],
					instance_type: 'Container',
					instance: true,
					instance_host: 'box.example.org',
					instance_port: 31337,
					timeout: 600
				}
			]
		})
	);
	await page.route('**/api/instances', (route) => {
		expect(route.request().method()).toBe('DELETE');
		stops++;
		return route.fulfill({ status: 204 });
	});
	await page.goto('/challenges?id=5');
	const stop = page.getByRole('button', { name: 'Stop Instance' });
	await stop.click();
	await page.getByRole('button', { name: 'Cancel' }).click();
	expect(stops).toBe(0);
	await stop.click();
	await page.getByRole('button', { name: 'Confirm stop' }).click();
	await expect(page.getByRole('button', { name: 'Start Instance' })).toBeVisible();
	expect(stops).toBe(1);
});

test('scopes, tags and search preserve board progress and the original category folds', async ({
	page
}) => {
	await page.goto('/challenges');
	const titles = page.locator('[data-challenge-card] h3');
	const progress = page.getByRole('progressbar', { name: 'Challenges solved' });
	const web = page.getByRole('button', { name: 'Toggle Web category' });
	await expect(titles).toHaveText(cards.map((card) => card.name));
	await expect(progress).toHaveAttribute('aria-valuetext', '2 of 4 solved');
	await web.click();
	await expect(titles).toHaveText(['Three Signs']);

	await page.keyboard.press('/');
	const search = page.getByRole('textbox', { name: 'Search challenges' });
	await expect(search).toBeFocused();
	await search.fill('intro');
	await expect(titles).toHaveText(['Paper Planes', 'Time Capsule']);
	await web.click();
	await expect(titles).toHaveCount(0);
	await search.fill('receipt');
	await expect(titles).toHaveText(['Caffè Receipt']);
	await search.press('Escape');
	await expect(web).toHaveAttribute('aria-expanded', 'false');
	await expect(titles).toHaveText(['Three Signs']);

	await page.getByRole('button', { name: 'Unsolved', exact: true }).click();
	await expect(titles).toHaveText(['Caffè Receipt', 'Time Capsule']);
	await page.getByRole('button', { name: 'Filter by tags' }).click();
	await page.getByRole('checkbox', { name: 'Filter by logic' }).click();
	await page.keyboard.press('Escape');
	await expect(titles).toHaveText(['Caffè Receipt']);
	await page.getByRole('button', { name: 'Solved', exact: true }).click();
	await expect(titles).toHaveText(['Three Signs']);
	await page.getByRole('button', { name: 'Remove tag logic' }).click();
	await expect(titles).toHaveText(['Paper Planes', 'Three Signs']);
	await expect(progress).toHaveAttribute('aria-valuetext', '2 of 4 solved');
	await page.getByRole('button', { name: 'All', exact: true }).click();
	await expect(web).toHaveAttribute('aria-expanded', 'false');
});

test('bookmarks survive a reload and the dialog shares only the selected challenge link', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			value: {
				writeText: async (value: string) => {
					document.body.dataset.copied = value;
				}
			}
		});
	});
	await page.goto('/challenges?from=account#standings');
	await page.getByRole('button', { name: 'Save Time Capsule' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'View details for Paper Planes, solved' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Save Paper Planes' }).click();
	await dialog.getByRole('button', { name: 'Copy challenge link' }).click();
	const link = new URL('/challenges?id=8', page.url()).href;
	await expect(page.locator('body')).toHaveAttribute('data-copied', link);
	await page.goto(link);
	await expect(dialog.getByRole('heading', { name: 'Paper Planes' })).toBeVisible();
	await expect(
		dialog.getByRole('button', { name: 'Save Paper Planes', pressed: true })
	).toBeVisible();
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Saved', exact: true }).click();
	const titles = page.locator('[data-challenge-card] h3');
	await expect(titles).toHaveText(['Paper Planes', 'Time Capsule']);
	await page.getByRole('button', { name: 'Save Paper Planes' }).press('Enter');
	await expect(titles).toHaveText(['Time Capsule']);
	await expect(page.getByRole('button', { name: 'Save Time Capsule' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByText('No saved challenges yet')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Show all challenges' })).toBeFocused();
	await page.getByRole('button', { name: 'Show all challenges' }).click();
	await expect(page.getByRole('textbox', { name: 'Search challenges' })).toBeFocused();
	await expect(titles).toHaveCount(cards.length);
});

test('removing the only saved card from the dialog waits for dismissal before moving focus', async ({
	page
}) => {
	await page.goto('/challenges');
	await page.getByRole('button', { name: 'Save Caffè Receipt' }).click();
	await page.getByRole('button', { name: 'Saved', exact: true }).click();
	await page.getByRole('button', { name: 'View details for Caffè Receipt' }).press('Enter');
	const dialog = page.getByRole('dialog');
	const bookmark = dialog.getByRole('button', { name: 'Save Caffè Receipt' });
	await bookmark.press('Enter');
	await expect(bookmark).toHaveAttribute('aria-pressed', 'false');
	await expect(bookmark).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Show all challenges' })).toBeFocused();
});

test('long titles and tags stay in the grid and the dialog shows all tags on a narrow phone', async ({
	page
}) => {
	const longName = 'Mountain'.repeat(12);
	const longTag = 'very-long-tag'.repeat(6);
	const tags = ['web', 'beginner', 'logic', 'another', longTag];
	await page.route('**/api/challenges', (r) =>
		r.fulfill({
			json: [{ ...cards[0], name: longName, tags, author_tags: ['private'] }, ...cards.slice(1)]
		})
	);
	await page.goto('/challenges');
	const grid = page.locator('[data-challenge-card]');
	await expect(grid).toHaveCount(4);
	for (const width of [1440, 768, 375, 320]) {
		await page.setViewportSize({ width, height: 750 });
		const heights = await grid.evaluateAll((elements) =>
			elements.map((e) => e.getBoundingClientRect().height)
		);
		expect(new Set(heights).size).toBe(1);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	}
	await expect(grid.first().getByText('+2')).toBeVisible();
	await grid
		.first()
		.getByRole('button', { name: /View details/ })
		.click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('heading', { name: longName })).toBeVisible();
	await expect(dialog.getByText(longTag)).toBeVisible();
	await expect(dialog.getByText('private')).toHaveCount(0);
	expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'View details for Time Capsule' }).click();
	const input = dialog.getByLabel('Enter flag');
	await input.pressSequentially('a/b');
	await expect(input).toHaveValue('a/b');
});
