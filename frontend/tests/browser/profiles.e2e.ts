import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const members = ['Luna', 'Nico', 'Serena', 'Kai', 'June', 'Paper Lantern Society'].map(
	(name, i) => ({
		id: i + 5,
		name,
		role: 'Player'
	})
);
const info = { ...members[0], team_id: 17, user_mode: false };
const solves = [
	{ id: 1, name: 'Paper Planes', category: 'Web', points: 175, user_id: 5, first_blood: true },
	{ id: 2, name: 'Night Shift', category: 'Web', points: 150, user_id: 6 },
	{ id: 3, name: 'Time Capsule', category: 'Crypto', points: 400, user_id: 5 }
].map((s, i) => ({ ...s, timestamp: new Date(Date.UTC(2026, 2, 20, 10 + i)).toISOString() }));
const team = {
	id: 17,
	name: 'Daybreak',
	country: 'ITA',
	tags: ['student'],
	score: 725,
	members,
	solves,
	created_at: '2026-03-19T15:15:00Z',
	badges: ['Web'],
	total_category_challenges: [
		{ category: 'Web', count: 2 },
		{ category: 'Crypto', count: 4 },
		{ category: 'Forensics', count: 3 }
	]
};

test.beforeEach(async ({ page }) => {
	await page.route('**/api/**', (route) => {
		const url = new URL(route.request().url());
		expect(route.request().method()).toBe('GET');
		switch (url.pathname) {
			case '/api/info':
				return route.fulfill({ json: info });
			case '/api/teams/17':
				return route.fulfill({ json: team });
			case '/api/users/5':
				return route.fulfill({ json: { ...info, country: 'FRA', score: 575, solves: [] } });
			default:
				throw new Error('Unexpected request to ' + url.pathname);
		}
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

test('profile titles follow navigation without accumulating empty head nodes', async ({ page }) => {
	const anchors = () =>
		page.evaluate(
			() =>
				Array.from(document.head.childNodes).filter(
					(node) => node.nodeType === Node.TEXT_NODE && !node.textContent
				).length
		);
	await page.goto('/team/17');
	await expect(page).toHaveTitle(/^Daybreak - /);
	const start = await anchors();
	const origin = await page.evaluate(() => performance.timeOrigin);
	for (let i = 0; i < 3; i++) {
		await page.locator('section[aria-labelledby="members"] a[href="/account/5"]').click();
		await expect(page).toHaveTitle(/^Luna - /);
		await page.goBack();
		await expect(page).toHaveTitle(/^Daybreak - /);
	}
	expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
	expect(await anchors()).toBe(start);
});

for (const url of ['/account', '/team/17']) {
	test(url + ' preloads its profile assets while data waits for the app', async ({ page }) => {
		await page.route('**' + url, (route) =>
			route.fulfill({ path: 'build/index.html', contentType: 'text/html' })
		);
		let resume!: () => void;
		const paused = new Promise<void>((resolve) => (resume = resolve));
		await page.route('**/_app/immutable/entry/app.*.js', async (route) => {
			await paused;
			await route.continue();
		});
		const nodes: string[] = [];
		const reads: string[] = [];
		page.on('request', (request) => {
			const file = new URL(request.url()).pathname;
			if (file.startsWith('/_app/immutable/nodes/')) nodes.push(file);
			if (file.startsWith('/api/')) reads.push(file);
		});
		try {
			await page.goto(url, { waitUntil: 'commit' });
			await expect.poll(() => new Set(nodes).size).toBe(1);
			await expect.poll(() => reads).toEqual(['/api/info']);
		} finally {
			resume();
		}
		await expect(
			page.getByRole('heading', { name: url === '/account' ? 'Luna' : 'Daybreak', exact: true })
		).toBeVisible();
		expect(nodes).toHaveLength(1);
		expect(nodes[0]).not.toMatch(/\/nodes\/[01]\./);
		expect(reads.sort()).toEqual(
			url === '/account'
				? ['/api/info', '/api/teams/17', '/api/users/5']
				: ['/api/info', '/api/teams/17']
		);
	});
}

test('a delayed profile editor respects Escape and can open on the next press', async ({
	page
}) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const chunk = '**/' + manifest['src/lib/components/ProfileEditor.svelte'].file;
	let resume!: () => void;
	const paused = new Promise<void>((resolve) => (resume = resolve));
	await page.route(chunk, async (route) => {
		await paused;
		await route.continue();
	});
	await page.goto('/account');
	const edit = page.getByRole('button', { name: 'Edit profile' });
	const response = page.waitForResponse(chunk);
	try {
		await edit.press('Enter');
		await expect(edit).toHaveAttribute('aria-busy', 'true');
		await edit.press('Escape');
		await expect(edit).toHaveAttribute('aria-busy', 'false');
	} finally {
		resume();
	}
	await response;
	await expect(edit).toBeFocused();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await edit.press('Enter');
	await expect(page.getByRole('dialog')).toBeVisible();
});

test('own account starts the team read before the player request completes', async ({ page }) => {
	let resume!: () => void;
	const pending = new Promise<void>((resolve) => (resume = resolve));
	await page.route('**/api/users/5', async (route) => {
		await pending;
		await route.fulfill({ json: { ...info, team_id: 18, solves: [] } });
	});
	await page.route('**/api/teams/18', (route) =>
		route.fulfill({ json: { ...team, id: 18, name: 'Evening' } })
	);
	const sessionTeam = page.waitForResponse('**/api/teams/17');
	await page.goto('/account');
	try {
		await sessionTeam;
		await expect(page.getByRole('status', { name: 'Loading profile' })).toBeVisible();
	} finally {
		resume();
	}
	await expect(page.getByRole('link', { name: 'Evening' })).toHaveAttribute('href', '/team/18');
	await expect(page.getByRole('link', { name: 'Daybreak' })).toHaveCount(0);
});

test('a public profile only fetches the displayed player and their team', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		const endpoint = new URL(request.url()).pathname;
		if (endpoint.startsWith('/api/')) requests.push(endpoint);
	});
	await page.route('**/api/users/6', (route) =>
		route.fulfill({ json: { ...members[1], team_id: 18 } })
	);
	await page.route('**/api/teams/18', (route) => route.fulfill({ json: { ...team, id: 18 } }));
	await page.goto('/account/6');
	await expect(page.getByRole('link', { name: 'Daybreak' })).toBeVisible();
	expect(requests).toEqual(['/api/info', '/api/users/6', '/api/teams/18']);
});

for (const route of ['/account', '/team']) {
	test(
		route + ' defers unused controls and supports keyboard navigation on first open',
		async ({ page }) => {
			const manifest = JSON.parse(
				readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
			) as Record<string, { file: string; name?: string }>;
			const names = new Map(Object.values(manifest).map(({ file, name }) => ['/' + file, name]));
			const loaded = new Set<string>();
			page.on('request', (request) => {
				const name = names.get(new URL(request.url()).pathname);
				if (name) loaded.add(name);
			});
			await page.goto(route);
			const overview = page.getByRole('tab', { name: 'Overview' });
			const history = page.getByRole('tab', { name: 'Solves' });
			await expect(page.getByRole('slider', { name: 'Solve history' })).toBeVisible();
			expect(loaded.has('profile-api')).toBe(true);
			for (const name of [
				'team-entry',
				'profile-id',
				'user',
				'team',
				'ProfileEditor',
				'SolvesTable',
				'TeamJoinCreate',
				'country-select',
				'catalog',
				'pagination',
				'controls',
				'overlays',
				'variants'
			]) {
				expect(loaded.has(name), name).toBe(false);
			}
			await overview.press('ArrowRight');
			await expect(history).toBeFocused();
			await expect(page.getByRole('tabpanel', { name: 'Solves' }).getByRole('table')).toBeVisible();
			expect(loaded.has('SolvesTable')).toBe(true);
			expect(loaded.has('controls')).toBe(false);
			const time = page.locator('tbody tr').first().getByRole('button');
			await time.focus();
			await expect(page.getByRole('tooltip')).toHaveText(/20\/03\/2026/);
			await time.press('Escape');
			await expect(page.getByRole('tooltip')).toHaveCount(0);
			await history.press('Home');
			await expect(overview).toBeFocused();
			await expect(page.getByRole('tabpanel', { name: 'Overview' })).toBeVisible();
			await overview.press('ArrowLeft');
			await expect(history).toBeFocused();
			await history.press('ArrowRight');
			await expect(overview).toBeFocused();
			const edit = page.getByRole('button', {
				name: route === '/team' ? 'Edit team profile' : 'Edit profile'
			});
			await edit.press('Enter');
			await expect(page.getByRole('dialog')).toBeVisible();
			expect(loaded.has('ProfileEditor')).toBe(true);
			await page.keyboard.press('Escape');
			await expect(edit).toBeFocused();
		}
	);
}

async function fits(page: Page) {
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	const main = page.getByRole('main');
	for (const table of await main.getByRole('table').all()) {
		expect(await table.evaluate((el) => el.scrollWidth <= el.parentElement!.clientWidth + 1)).toBe(
			true
		);
	}
}

test('team contributions and categories lead to matching, sortable solves on a phone', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto('/team');
	await expect(page.getByRole('heading', { name: 'Daybreak' })).toBeVisible();
	await page.getByRole('button', { name: 'Show all 6 members' }).click();
	await expect(page.getByRole('link', { name: /Paper Lantern/ })).toHaveAttribute(
		'href',
		'/account/10'
	);
	await page.getByRole('button', { name: 'Luna, 2 solves' }).click();
	const rows = page.locator('tbody tr');
	await expect(page.getByRole('tab', { name: 'Solves' })).toBeFocused();
	await expect(rows).toHaveCount(2);
	await expect(rows.first()).toContainText('Time Capsule');
	await expect(page.getByLabel('Filter by member')).toHaveValue('5');
	await page.getByLabel('Filter by category').selectOption('Web');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Paper Planes');
	await fits(page);
	await page.getByRole('button', { name: 'Clear filters' }).click();
	await expect(rows).toHaveCount(3);
	await page.getByRole('tab', { name: 'Overview' }).click();
	await page.getByRole('button', { name: /Crypto: 1 of 4/ }).click();
	await expect(page.getByLabel('Filter by category')).toHaveValue('Crypto');
	await expect(rows).toHaveCount(1);
	await expect(rows.first().getByRole('link', { name: 'Time Capsule' })).toHaveAttribute(
		'href',
		'/challenges?id=3'
	);
	await page.getByLabel('Filter by member').selectOption('6');
	await expect(page.getByText('No matching solves')).toBeVisible();
	await fits(page);
});

test('mobile team history pages all solves and restarts when a member is selected', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const history = Array.from({ length: 43 }, (_, i) => ({
		id: i + 1,
		name: `Challenge ${i + 1}`,
		category: 'Web',
		user_id: i % 2 ? 5 : 6,
		points: 100,
		timestamp: new Date(Date.UTC(2026, 2, 20, 10, i)).toISOString()
	}));
	await page.route('**/api/teams/17', (route) =>
		route.fulfill({ json: { ...team, solves: history, total_category_challenges: [] } })
	);
	await page.goto('/team');
	await page.getByRole('tab', { name: 'Solves' }).click();
	const rows = page.locator('tbody tr');
	await expect(rows).toHaveCount(20);
	await expect(rows.first()).toContainText('Challenge 43');
	await page.getByLabel('Solve range').selectOption('3');
	await expect(rows).toHaveCount(3);
	await fits(page);

	await page.getByLabel('Filter by member').selectOption('5');
	await expect(rows).toHaveCount(20);
	await expect(rows.first()).toContainText('Challenge 42');
	await expect(page.getByRole('button', { name: 'Previous solves' })).toBeDisabled();
	await page.getByRole('button', { name: 'Next solves' }).press('Enter');
	await expect(rows).toHaveCount(1);
	await expect(rows.getByRole('link', { name: 'Challenge 2' })).toHaveAttribute(
		'href',
		'/challenges?id=2'
	);
	await expect(rows.getByRole('link', { name: 'Luna' })).toHaveAttribute('href', '/account/5');
	await fits(page);
});

test('a player sees only their own history, can inspect steps and share the public link', async ({
	page
}) => {
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			value: {
				writeText: async (value: string) => {
					document.body.dataset.copied = value;
				}
			}
		});
	});
	await page.goto('/account?from=settings#overview');
	await expect(page.getByRole('link', { name: 'Daybreak' })).toHaveAttribute('href', '/team/17');
	await expect(page.getByRole('button', { name: /Web: 1 of 2/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /Forensics: 0 of 3/ })).toBeDisabled();
	const history = page.getByRole('slider', { name: 'Solve history' });
	await expect(history).toHaveAttribute('aria-valuemax', '2');
	await expect(history).toHaveAttribute('aria-valuetext', /Time Capsule/);
	await history.press('ArrowLeft');
	await expect(history).toHaveAttribute('aria-valuetext', /Paper Planes/);
	await history.press('End');
	await expect(history).toHaveAttribute('aria-valuenow', '2');
	await page.getByRole('button', { name: 'Copy profile link' }).click();
	await expect(page.locator('body')).toHaveAttribute(
		'data-copied',
		new URL('/account/5', page.url()).href
	);
	await page.getByRole('button', { name: 'Team badges (1)' }).click();
	await expect(page.getByText('Completed all Web challenges')).toBeVisible();
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'View all' }).click();
	await expect(page.locator('tbody tr')).toHaveCount(2);
	await expect(page.getByText('Night Shift')).toHaveCount(0);
	await expect(page.getByLabel('Filter by member')).toHaveCount(0);
});

test('the team loading layout reserves the avatar, stats and navigation in both themes', async ({
	page
}) => {
	for (const width of [1440, 768, 390, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ colorScheme: width === 1440 ? 'dark' : 'light' });
		let release!: () => void;
		const pending = new Promise<void>((resolve) => (release = resolve));
		await page.route(
			'**/api/teams/17',
			async (route) => {
				await pending;
				const details =
					width === 768
						? { country: undefined, created_at: undefined }
						: { email: 'daybreak-team@example.org' };
				await route.fulfill({ json: { ...team, ...details } });
			},
			{ times: 1 }
		);
		await page.goto('/team');
		const main = page.getByRole('main');
		await expect(main.getByRole('status', { name: 'Loading team' })).toHaveCount(1);
		await page.evaluate(() => document.fonts.ready);
		const bounds = () =>
			Promise.all([
				main.locator('header').boundingBox(),
				main.locator('dl').boundingBox(),
				main.getByRole('tablist').boundingBox(),
				main.getByRole('heading', { name: 'Category Breakdown' }).boundingBox()
			]);
		const before = await bounds();
		release();
		await expect(page.getByRole('heading', { name: 'Daybreak' })).toBeVisible();
		expect(await bounds()).toEqual(before);
		if (width === 320) {
			await page.getByRole('button', { name: 'Show email address' }).click();
			await expect(
				page.getByText('daybreak-team@example.org').filter({ visible: true })
			).toBeVisible();
			await page.keyboard.press('Escape');
		}
		await fits(page);
	}
});

test('team editing keeps tags, rejects blank names and refreshes the header', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	let current = { ...team };
	await page.route('**/api/teams/17', (route) => route.fulfill({ json: current }));
	await page.route('**/api/teams', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({
			id: 17,
			name: 'Northern Lights',
			country: 'ITA',
			tags: ['student']
		});
		current = { ...team, name: 'Northern Lights' };
		return route.fulfill({ json: { success: true } });
	});
	await page.goto('/team');
	await page.getByRole('button', { name: 'Edit team profile' }).click();
	const name = page.getByLabel('Team name');
	await name.fill('   ');
	await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
	await name.fill('  Northern Lights  ');
	await name.press('Enter');
	await expect(page.getByRole('heading', { name: 'Northern Lights' })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await fits(page);
});

test('solo profiles use event IDs and support long names without exposing owner actions to visitors', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...info, user_mode: true } }));
	await page.route('**/api/teams/42', (route) =>
		route.fulfill({
			json: {
				...team,
				id: 42,
				name: 'AReallyLongPlayerNameWithoutSpacesForSmallPhoneScreens',
				email: 'a.long.address.to.test.wrapping@example.org',
				total_category_challenges: [
					{ category: 'Web', count: 3 },
					{ category: 'Crypto', count: 4 }
				]
			}
		})
	);
	await page.goto('/account');
	await expect(page.getByRole('button', { name: 'Edit profile' })).toBeVisible();
	await expect(page.getByRole('slider')).toHaveAttribute('aria-valuemax', '3');
	await page.goto('/account/42');
	await expect(page.getByRole('heading', { name: /AReallyLongPlayerName/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Edit profile' })).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Change password' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: /Web: 2 of 3/ })).toBeVisible();
	await fits(page);
	await page.getByRole('tab', { name: 'Solves' }).click();
	await fits(page);
});

test('an invalid team link shows a missing page instead of the join form', async ({ page }) => {
	await page.goto('/team/invalid');
	await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Edit team profile' })).toHaveCount(0);
});

test('player edits keep a rejected draft and use the signed-in user ID in solo mode', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	let name = info.name;
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { ...info, name, user_mode: true } })
	);
	await page.route('**/api/teams/17', (route) => route.fulfill({ json: { ...team, name } }));
	let attempts = 0;
	await page.route('**/api/users', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ id: info.id, name: 'Aurora', country: 'ITA' });
		if (++attempts === 1)
			return route.fulfill({ status: 400, json: { error: 'Please try again.' } });
		name = 'Aurora';
		return route.fulfill({ json: { success: true } });
	});
	await page.goto('/account');
	await page.getByRole('button', { name: 'Edit profile' }).click();
	const field = page.getByLabel('Display name');
	const submit = page.getByRole('button', { name: 'Save changes' });
	await field.fill('Aurora');
	await submit.click();
	await expect(page.getByText('Please try again.')).toBeVisible();
	await expect(field).toHaveValue('Aurora');
	await expect(submit).toBeEnabled();
	await submit.click();
	await expect(page.getByRole('heading', { name: 'Aurora' })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await fits(page);
});

test('personal solve history remains available when a team fetch fails', async ({ page }) => {
	await page.route('**/api/users/5', (route) =>
		route.fulfill({ json: { ...info, solves: [solves[0]] } })
	);
	let unavailable = true;
	await page.route('**/api/teams/17', (route) =>
		unavailable
			? route.fulfill({ status: 400, json: { error: 'Could not load team' } })
			: route.fulfill({ json: team })
	);
	await page.goto('/account');
	await expect(page.getByRole('heading', { name: info.name })).toBeVisible();
	await expect(page.getByRole('alert')).toContainText('Could not load team');
	await page.getByRole('tab', { name: 'Solves' }).click();
	await expect(page.locator('tbody tr')).toHaveCount(1);
	unavailable = false;
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await expect(page.locator('tbody tr')).toHaveCount(2);
	await fits(page);
});

test('small rosters show recent solves and keep six-digit scores on one line', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.route('**/api/teams/17', (route) =>
		route.fulfill({ json: { ...team, score: 123456, members: members.slice(0, 2) } })
	);
	await page.goto('/team');
	await expect(page.getByRole('heading', { name: 'Team members' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Recent solves' })).toBeVisible();
	await expect(page.getByRole('link', { name: /Time Capsule/ })).toHaveAttribute(
		'href',
		'/challenges?id=3'
	);
	await expect(page.locator('dl dd').first()).toHaveText('123,456');
	const values = await page
		.locator('dl dd')
		.evaluateAll((nodes) => nodes.map((el) => el.clientHeight));
	expect(new Set(values).size).toBe(1);
	await fits(page);
});

test('returning from a challenge refreshes a recently visited profile after a solve', async ({
	page
}) => {
	let solved = false;
	const challenge = {
		id: 4,
		name: 'Steam Train',
		category: 'Forensics',
		description: 'Read the notes.',
		points: 125,
		solves: 0,
		authors: [],
		tags: [],
		attachments: [],
		instance_type: 'Static'
	};
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: [{ ...challenge, solved }] })
	);
	await page.route('**/api/challenges/4', (route) =>
		route.fulfill({ json: { ...challenge, solved } })
	);
	await page.route('**/api/submissions', (route) => {
		solved = true;
		return route.fulfill({ json: { status: 'Correct' } });
	});
	await page.route('**/api/teams/17', (route) =>
		route.fulfill({
			json: solved
				? {
						...team,
						score: 850,
						solves: [...solves, { ...challenge, user_id: 5, timestamp: new Date().toISOString() }]
					}
				: team
		})
	);
	await page.goto('/account');
	await expect(page.getByRole('slider')).toHaveAttribute('aria-valuemax', '2');
	await page.getByRole('navigation').getByRole('link', { name: 'Challenges' }).click();
	await page.getByRole('button', { name: /View details for Steam Train/ }).click();
	await page.getByLabel('Enter flag').fill(randomUUID());
	await page.getByRole('button', { name: 'Submit flag' }).click();
	await expect(page.getByText('Challenge solved!')).toBeVisible();
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Luna', exact: true }).click();
	await page.getByRole('menuitem', { name: 'View profile' }).click();
	await expect(page.getByRole('slider')).toHaveAttribute('aria-valuemax', '3');
	await expect(page.getByRole('button', { name: /Forensics: 1 of 3/ })).toBeVisible();
});

test('a profile left open before the start picks up category totals without a reload', async ({
	page
}) => {
	const before = new Date('2026-03-20T08:59:00Z');
	await page.clock.install({ time: before });
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { ...info, start_time: '2026-03-20T09:00:00Z' } })
	);
	let visits = 0;
	await page.route('**/api/teams/17', (route) =>
		route.fulfill({
			json: ++visits === 1 ? { ...team, solves: [], total_category_challenges: [] } : team
		})
	);
	await page.goto('/team');
	await expect(
		page.getByText('Category stats will appear when the competition starts.')
	).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Category Breakdown' })).toHaveCount(0);
	await page.clock.fastForward(61_000);
	await expect(page.getByRole('button', { name: /Web: 2 of 2/ })).toBeVisible();
	expect(visits).toBe(2);
});
