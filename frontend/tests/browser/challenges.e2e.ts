import { readFileSync } from 'node:fs';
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

test('a rejected flag stays editable and a late error respects the new focus', async ({ page }) => {
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	let attempts = 0;
	await page.route('**/api/submissions', async (route) => {
		if (++attempts === 2) await pending;
		await route.fulfill({ json: { status: 'Wrong', first_blood: false } });
	});
	await page.goto('/challenges');
	await page.getByRole('button', { name: 'View details for Caffè Receipt' }).press('Enter');
	const dialog = page.getByRole('dialog');
	const input = dialog.getByLabel('Enter flag');
	const submit = dialog.getByRole('button', { name: 'Submit flag' });
	const flag = randomUUID();
	await input.fill(flag);
	await input.press('Tab');
	await expect(submit).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(input).toHaveAccessibleDescription('Incorrect flag');
	await expect(input).toBeFocused();
	await expect(input).toHaveValue(flag);
	await page.keyboard.type('x');
	await expect(input).toHaveAttribute('aria-invalid', 'false');
	const bookmark = dialog.getByRole('button', { name: 'Save Caffè Receipt' });
	try {
		await submit.press('Enter');
		await expect(submit).toBeDisabled();
		await expect(input).toBeFocused();
		await bookmark.focus();
	} finally {
		release();
	}
	await expect(submit).toBeEnabled();
	await expect(input).toHaveAccessibleDescription('Incorrect flag');
	await expect(bookmark).toBeFocused();
});

for (const scenario of ['next', 'previous', 'last unsolved', 'slow refresh'] as const) {
	test(`a solve returns focus to the right Unsolved result (${scenario})`, async ({ page }) => {
		const teammate = scenario === 'previous';
		const current = teammate ? cards[2] : cards[1];
		const remaining = teammate ? cards[1] : cards[2];
		const list = scenario === 'last unsolved' ? [current] : cards;
		let solved = false;
		let release!: () => void;
		const pending = new Promise<void>((resolve) => (release = resolve));
		await page.route('**/api/challenges', async (route) => {
			if (solved && scenario === 'slow refresh') await pending;
			await route.fulfill({
				json: list.map((card) => (card.id === current.id ? { ...card, solved } : card))
			});
		});
		await page.route('**/api/submissions', (route) => {
			solved = true;
			return teammate
				? route.fulfill({ status: 409, json: { error: 'Challenge already solved' } })
				: route.fulfill({ json: { status: 'Correct', first_blood: false } });
		});
		await page.goto('/challenges');
		await page.getByRole('button', { name: 'Unsolved', exact: true }).press('Enter');
		const opener = page.getByRole('button', { name: 'View details for ' + current.name });
		await opener.press('Enter');
		const dialog = page.getByRole('dialog');
		const input = dialog.getByLabel('Enter flag');
		try {
			await input.fill(randomUUID());
			await input.press('Tab');
			await page.keyboard.press('Enter');
			const result = dialog
				.getByRole('status')
				.filter({ hasText: /Challenge solved|Already solved/ });
			await expect(result).toBeFocused();
			if (scenario !== 'slow refresh') {
				await expect(page.locator(`[data-challenge-card="${current.id}"]`)).toHaveCount(0);
			}
			await page.keyboard.press('Escape');
			await expect(dialog).toHaveCount(0);
			if (scenario === 'slow refresh') await expect(opener).toBeFocused();
		} finally {
			release();
		}
		const next = page.getByRole('button', {
			name:
				scenario === 'last unsolved' ? 'Show all challenges' : 'View details for ' + remaining.name
		});
		await expect(next).toBeFocused();
		await expect(next).toBeInViewport();
	});
}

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
	await expect(card).toBeFocused();
	await expect(card).toContainText('1 solve');
});

test('a teammate solve conflict refreshes the card without claiming a new solve', async ({
	page
}) => {
	let solved = false;
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: [{ ...cards[1], solved, solves: solved ? 1 : 0 }] })
	);
	await page.route('**/api/submissions', (route) => {
		expect(route.request().method()).toBe('POST');
		solved = true;
		return route.fulfill({ status: 409, json: { error: 'Challenge already solved' } });
	});
	await page.goto('/challenges?id=5');
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Enter flag').fill(randomUUID());
	await dialog.getByRole('button', { name: 'Submit flag' }).click();
	await expect(dialog.getByText('Already solved. No additional points awarded.')).toBeVisible();
	await expect(dialog.getByLabel('Enter flag')).toHaveCount(0);
	await expect(dialog.getByText('Challenge solved!')).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
});

test('a solo player can retry account setup and reopen the requested challenge', async ({
	page
}) => {
	let ready = false;
	let requests = 0;
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: { id: 41, name: 'Luna', role: 'Player', user_mode: true, team_id: ready ? 17 : null }
		})
	);
	await page.route('**/api/challenges', (route) => {
		requests++;
		return route.fallback();
	});

	await page.goto('/challenges?id=5');
	const notice = page.getByRole('alert').filter({ hasText: 'Solo challenge access unavailable' });
	await expect(notice).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Go to Team Page' })).toHaveCount(0);
	expect(requests).toBe(0);
	ready = true;
	await notice.getByRole('button', { name: 'Retry' }).click();
	await expect(page.getByRole('dialog', { name: /Caffè Receipt/ })).toBeVisible();
	expect(requests).toBe(1);
});

test('a role update during access retry enables staff tooltips without reloading', async ({
	page
}) => {
	let author = false;
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: {
				id: 41,
				name: 'Luna',
				role: author ? 'Author' : 'Player',
				user_mode: true,
				team_id: null
			}
		})
	);
	await page.goto('/challenges');
	const retry = page.getByRole('alert').getByRole('button', { name: 'Retry' });
	await expect(retry).toBeVisible();
	const toggle = page.getByTestId('toggle-hidden-challenges');
	await expect(toggle).toHaveCount(0);
	author = true;
	await retry.click();
	await expect(toggle).toHaveAttribute('data-state', 'closed');
	await toggle.hover();
	await expect(page.locator('[data-slot="tooltip-content"]')).toHaveText('Hide hidden challenges');
	await toggle.press('Enter');
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAccessibleName('Show hidden challenges');
});

test('a late tooltip download keeps the board usable and preserves keyboard focus', async ({
	page
}) => {
	const manifest: Record<string, { name?: string; file: string }> = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const tips = Object.values(manifest).find((entry) => entry.name === 'tooltips')!;
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/' + tips.file, async (route) => {
		await pending;
		await route.continue();
	});
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 41, role: 'Author', team_id: 17, user_mode: false } })
	);
	const toggle = page.getByTestId('toggle-hidden-challenges');
	const tags = page.getByTestId('toggle-author-tags');
	const loaded = page.waitForResponse('**/' + tips.file);
	try {
		await page.goto('/challenges', { waitUntil: 'domcontentloaded' });
		await expect(page.getByText('Paper Planes')).toBeVisible();
		await toggle.press('Enter');
		await expect(toggle).toHaveAccessibleName('Show hidden challenges');
		await expect(toggle).toBeFocused();
	} finally {
		release();
	}
	await loaded;
	await page.keyboard.press('Tab');
	await expect(tags).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	await expect(toggle).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(tags).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.getByTestId('filter-by-tags')).toBeFocused();
	await expect(toggle).toHaveAttribute('data-state', 'closed');
	await expect(toggle).toHaveAccessibleName('Show hidden challenges');
});

for (const missing of [false, true]) {
	test(`staff filters work when the tooltip module ${missing ? 'fails' : 'loads'}`, async ({
		page
	}) => {
		const manifest: Record<string, { name?: string; file: string }> = JSON.parse(
			readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
		);
		const tips = Object.values(manifest).find((entry) => entry.name === 'tooltips')!;
		if (missing) await page.route('**/' + tips.file, (route) => route.abort());
		await page.route('**/api/info', (route) =>
			route.fulfill({ json: { id: 41, role: 'Author', team_id: 17, user_mode: false } })
		);
		await page.route('**/api/challenges', (route) =>
			route.fulfill({ json: [{ ...cards[0], hidden: true }, cards[1]] })
		);
		await page.goto('/challenges');
		const toggle = page.getByTestId('toggle-hidden-challenges');
		await expect(page.getByText('Paper Planes')).toBeVisible();
		if (!missing) {
			await expect(toggle).toHaveAttribute('data-state', 'closed');
			await toggle.hover();
			await expect(page.locator('[data-slot="tooltip-content"]')).toHaveText(
				'Hide hidden challenges'
			);
			await expect(toggle).toHaveAccessibleName('Hide hidden challenges');
		}
		await toggle.press('Enter');
		await expect(page.getByText('Paper Planes')).toHaveCount(0);
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveAttribute('title', 'Show hidden challenges');
		await toggle.click();
		await expect(page.getByText('Paper Planes')).toBeVisible();
		await page.getByTestId('toggle-author-tags').click();
	});
}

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
	const flag = randomUUID();
	await page.route('**/api/challenges/5', (route) => {
		expect(route.request().method()).toBe('GET');
		checks++;
		return route.fulfill({
			json: { ...cards[1], flags: [{ flag, regex: false }] }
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
	expect(checks).toBe(0);
	await input.fill(flag);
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

test('outside clicks dismiss the tag filter and the account menu still opens from the keyboard', async ({
	page
}) => {
	await page.goto('/challenges');
	const filter = page.getByRole('button', { name: 'Filter by tags' });
	await filter.click();
	const search = page.getByRole('textbox', { name: 'Search tags' });
	await expect(search).toBeVisible();
	await search.click();
	await expect(search).toBeFocused();
	await page.getByRole('heading', { name: 'Challenges', exact: true }).click();
	await expect(search).toHaveCount(0);

	const avatar = page.getByRole('button', { name: 'Luna', exact: true });
	await avatar.press('Enter');
	await expect(page.getByRole('menuitem', { name: 'View profile' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(avatar).toBeFocused();
	await expect(page.getByRole('menu')).toHaveCount(0);
});

test('tag choices keep their keyboard controls, focus and state while searching', async ({
	page
}) => {
	await page.goto('/challenges');
	const trigger = page.getByRole('button', { name: 'Filter by tags' });
	await trigger.click();
	const choice = page.getByRole('checkbox', { name: 'Filter by logic' });
	await expect(choice).not.toBeChecked();
	await choice.press('Enter');
	await expect(choice).not.toBeChecked();
	await choice.press('Space');
	await expect(choice).toBeChecked();
	await expect(choice).toBeFocused();
	const search = page.getByRole('textbox', { name: 'Search tags' });
	await search.fill('intro');
	await expect(choice).toHaveCount(0);
	await search.clear();
	await expect(choice).toBeChecked();
	await page.keyboard.press('Escape');
	await expect(trigger).toBeFocused();
	await trigger.click();
	await expect(choice).toBeChecked();
	await page.locator('label').filter({ has: choice }).getByText('logic', { exact: true }).click();
	await expect(choice).not.toBeChecked();
	await expect(trigger).toHaveAccessibleName('Filter by tags');
});

test('typing keeps the right cards and reopens matches without changing saved folds', async ({
	page
}) => {
	const catalog = Array.from({ length: 60 }, (_, i) => ({
		id: i + 1,
		name: 'Puzzle ' + (i + 1),
		category: i < 30 ? 'Web' : 'Misc',
		tags: [i % 2 ? 'odd' : 'even'],
		points: 100
	}));
	await page.route('**/api/challenges', (route) => route.fulfill({ json: catalog }));
	await page.goto('/challenges');
	const field = page.getByRole('textbox', { name: 'Search challenges' });
	const web = page.getByRole('button', { name: 'Toggle Web category' });
	const results = page.locator('[data-challenge-card]');
	await web.click();
	await expect(results).toHaveCount(30);
	await field.pressSequentially('puzzle');
	await expect(results).toHaveCount(60);
	await web.click();
	await expect(results).toHaveCount(30);
	await field.press('Space');
	await expect(results).toHaveCount(60);
	await field.fill('puzzle 41');
	await expect(results).toHaveAttribute('data-challenge-card', '41');
	await field.fill('puzzle 42');
	await expect(results).toHaveAttribute('data-challenge-card', '42');
	await field.pressSequentially('xyz');
	await expect(results).toHaveCount(0);
	await expect(page.getByText('No challenges found.')).toBeVisible();
	await field.press('Escape');
	await expect(field).toBeFocused();
	await expect(web).toHaveAttribute('aria-expanded', 'false');
	await expect(results).toHaveCount(30);
});

test('a large mobile board keeps hidden cards out of keyboard navigation and bookmark focus', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	const catalog = Array.from({ length: 300 }, (_, i) => ({
		id: i + 1,
		name: `Puzzle ${i + 1}`,
		category: i < 150 ? 'Web' : 'Crypto',
		tags: [i < 298 ? 'intro' : 'puzzle'],
		points: 100
	}));
	await page.route('**/api/challenges', (route) => route.fulfill({ json: catalog }));
	await page.goto('/challenges');
	const grid = page.locator('[data-challenge-card]');
	await expect(grid).toHaveCount(300);
	const search = page.getByRole('textbox', { name: 'Search challenges' });
	await search.fill('no results');
	await expect(page.getByText('No challenges found.')).toBeVisible();
	await expect(page.getByRole('button', { name: /View details for/ })).toHaveCount(0);
	await search.fill('299');
	await expect(grid).toHaveCount(1);
	await page.getByRole('button', { name: 'Toggle Crypto category' }).press('Tab');
	await expect(grid.getByRole('button', { name: 'View details for Puzzle 299' })).toBeFocused();
	await grid.getByRole('button', { name: 'Save Puzzle 299' }).click();
	await search.fill('300');
	await grid.getByRole('button', { name: 'Save Puzzle 300' }).click();
	await search.press('Escape');
	await expect(grid).toHaveCount(300);
	await expect(search).toBeFocused();

	await page.getByRole('button', { name: 'Saved', exact: true }).click();
	await expect(grid).toHaveCount(2);
	await grid.getByRole('button', { name: 'Save Puzzle 299' }).press('Enter');
	await expect(grid.getByRole('button', { name: 'Save Puzzle 300' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Show all challenges' })).toBeFocused();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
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
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: cards.map((card) => ({ ...card, solves: 12 })) })
	);
	await page.goto('/challenges?from=account#standings');
	const save = page.getByRole('button', { name: 'Save Time Capsule' });
	await expect(save.locator('svg')).not.toHaveClass(/fill-current/);
	await save.click();
	await expect(save.locator('svg')).toHaveClass(/fill-current/);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'View details for Paper Planes, solved' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Save Paper Planes' }).click();
	await expect(dialog.getByRole('button', { name: 'View 12 solves' }).locator('svg')).toBeVisible();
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
	await expect(page.locator('svg.lucide-bookmark.size-7')).toBeVisible();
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
	await input.click();
	await input.pressSequentially('a/b');
	await expect(input).toHaveValue('a/b');
});

test('a single large category releases distant cards and still opens deep links', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const catalog = Array.from({ length: 300 }, (_, i) => ({
		id: i + 1,
		name: `Puzzle ${i + 1}`,
		category: 'Web',
		tags: ['intro'],
		points: 100
	}));
	await page.route('**/api/challenges', (route) => route.fulfill({ json: catalog }));
	await page.goto('/challenges?id=300');
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('Puzzle 300');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	const titles = page.locator('[data-challenge-card] button[aria-label^="View details"]');
	const first = page.locator('[data-challenge-card="1"]');
	const last = page.locator('[data-challenge-card="300"]');
	await expect(first.locator('[data-bookmark]')).toBeVisible();
	expect(await titles.count()).toBeLessThan(24);
	await last.scrollIntoViewIfNeeded();
	await expect(last.locator('[data-bookmark]')).toBeInViewport();
	await expect(first.locator('[data-bookmark]')).toHaveCount(0);
	await last.locator('[data-bookmark]').click();
	await page.getByRole('textbox', { name: 'Search challenges' }).fill('Puzzle 299');
	await expect(titles).toHaveCount(1);
	await expect(titles).toContainText('Puzzle 299');
	await page.getByRole('textbox', { name: 'Search challenges' }).press('Escape');
	await expect(first.locator('[data-bookmark]')).toBeVisible();
	expect(await titles.count()).toBeLessThan(24);
	await last.scrollIntoViewIfNeeded();
	await expect(last.locator('[data-bookmark]')).toHaveAttribute('aria-pressed', 'true');

	// A focus jump can reach a distant card before the observer does.
	// Entering backwards should land on Save, entering forwards on Details.
	await last.locator('[data-bookmark]').focus();
	await first.locator('[data-preview]').focus();
	await expect(first.locator('[data-bookmark]')).toBeFocused();
	await last.locator('[data-preview]').focus();
	await expect(last.getByRole('button', { name: 'View details for Puzzle 300' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(dialog).toContainText('Puzzle 300');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(last.getByRole('button', { name: 'View details for Puzzle 300' })).toBeFocused();
});
