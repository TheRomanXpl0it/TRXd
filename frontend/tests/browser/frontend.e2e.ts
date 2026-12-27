import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const phone = { width: 320, height: 640 };
const challenges = ['Paper Planes', 'Spare Change'].map((name, index) => ({
	id: index + 1,
	name,
	category: index ? 'Misc' : 'Web',
	points: 100,
	solves: index,
	tags: [index ? 'intro' : 'puzzle'],
	authors: ['Luna'],
	description: 'Read the **notes**.',
	instance_type: 'Static'
}));
const teams = ['Byte Club', 'The Smallest Library in the World'].map((name, index) => ({
	name,
	id: index + 1,
	score: 900 - index * 100,
	country: 'ITA'
}));

test.beforeEach(async ({ page }) => {
	const now = Date.now();
	const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
	const instance = {
		team_id: teams[0].id,
		team_name: teams[0].name,
		chall_id: challenges[0].id,
		chall_name: challenges[0].name
	};
	const responses: Record<string, unknown> = {
		'/info': {
			id: 5,
			name: 'Luna',
			role: 'Admin',
			team_id: 1,
			user_mode: false,
			start_time: ago(120),
			end_time: ago(-1200)
		},
		'/challenges': challenges,
		'/challenges/1': {
			...challenges[0],
			instance_type: 'Compose',
			compose: 'services:\n  app:\n    restart: always\n'
		},
		'/challenges/1/solves': [],
		'/challenges/2/solves': [{ ...teams[1], timestamp: ago(20) }],
		'/instances': [{ ...instance, expires_at: ago(-30) }],
		'/submissions': {
			total: 1,
			submissions: [
				{ ...instance, id: 1, flag: randomUUID(), status: 'Correct', timestamp: ago(10) }
			]
		},
		'/categories': ['Web', 'Misc'],
		'/configs': ['general', 'registration', 'scoreboard', 'challenges'].map((category) => ({
			category,
			key: category,
			type: 'string',
			value: category
		})),
		'/users': {
			total: teams.length,
			users: teams.map((team) => ({ ...team, role: 'User', email: 'participant@example.org' }))
		},
		'/users/5': {
			id: 5,
			team_id: 1,
			name: 'Paper Lantern Society',
			role: 'Admin',
			country: 'ITA',
			solves: []
		},
		'/teams/1': { ...teams[0], name: teams[1].name, members: [], solves: [] },
		'/teams': { total: teams.length, teams },
		'/scoreboard/graph': teams.map((team) => ({
			...team,
			submissions: [
				{ timestamp: ago(100), score: 100 },
				{ timestamp: ago(15), score: team.score }
			]
		}))
	};
	await page.route('**/api/**', async (route) => {
		const url = new URL(route.request().url());
		const key = url.pathname.slice('/api'.length);
		if (key === '/scoreboard') {
			const rows = [
				...teams,
				...Array.from({ length: 21 - teams.length }, (_, i) => ({
					id: teams.length + i + 1,
					name: 'Team ' + (teams.length + i + 1),
					score: 700 - i
				}))
			];
			const offset = Number(url.searchParams.get('offset'));
			const limit = Number(url.searchParams.get('limit'));
			return route.fulfill({
				json: { total: rows.length, teams: rows.slice(offset, offset + limit) }
			});
		}
		expect(responses, 'Unexpected API call: ' + key).toHaveProperty(key);
		return route.fulfill({ json: responses[key] });
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
	const errors = (await page.consoleMessages()).filter((message) => message.type() === 'error');
	expect(errors.map((message) => message.text())).toEqual([]);
});

async function expectLayoutFits(page: Page) {
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	for (const table of await page.getByRole('table').all()) {
		expect(await table.evaluate((el) => el.scrollWidth <= el.parentElement!.clientWidth + 1)).toBe(
			true
		);
	}
}

test('Monaco loads on demand, follows the theme and keeps YAML edits across tabs', async ({
	page
}) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { name?: string; file: string }>;
	const bundle = manifest['src/lib/monaco.ts'];
	if (!bundle) throw new Error('Expected the build to contain a separate Monaco chunk');
	const releaseEditor = await holdResponse(page, '/' + bundle.file);
	let requests = 0;
	page.on('request', (request) => {
		if (request.url().endsWith(bundle.file)) requests++;
	});
	await page.goto('/admin/challenges/1/edit');
	const deployment = page.getByRole('button', { name: 'Deployment', exact: true });
	await expect(deployment).toBeVisible();
	expect(requests).toBe(0);
	await deployment.click();
	const placeholder = page.getByRole('status', { name: 'Loading editor' });
	await expect(placeholder).toBeVisible();
	await expect(placeholder.locator('[data-slot=skeleton]').first()).toBeVisible();
	const reserved = await placeholder.boundingBox();
	await expect.poll(() => requests).toBe(1);
	releaseEditor();
	const editor = page.locator('.monaco-editor').first();
	await expect(editor.locator('.view-lines')).toContainText('restart');
	await expect(placeholder).toHaveCount(0);
	// Monaco sizes its canvas in whole pixels, while the outer height uses viewport units.
	expect(await editor.boundingBox()).toEqual({ ...reserved, height: Math.floor(reserved!.height) });
	const surface = editor.locator('.monaco-editor-background').first();
	await expect(surface).toHaveCSS('background-color', 'rgb(9, 9, 11)');
	// YAML keys have a different token color from the colon and plain text.
	const key = editor.locator('.view-line').first().getByText('services', { exact: true });
	await expect(key).toHaveCSS('color', 'rgb(94, 234, 212)');
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(surface).toHaveCSS('background-color', 'rgb(250, 250, 250)');
	await expect(key).toHaveCSS('color', 'rgb(15, 118, 110)');
	await editor.locator('.view-line').first().click();
	await page.keyboard.press('End');
	await page.keyboard.insertText(' # café 東京');
	await page.getByRole('button', { name: 'Metadata', exact: true }).click();
	await expect(editor).toHaveCount(0);
	await page.setViewportSize(phone);
	await deployment.click();
	await expect(editor.locator('.view-lines')).toContainText('café 東京');
	expect(requests).toBe(1);
	await expectLayoutFits(page);
});

test('grid filtering, keyboard tabs and lazy solves preserve the current draft', async ({
	page
}) => {
	await page.setViewportSize(phone);
	let solves = 0;
	page.on('request', (request) => {
		if (request.url().endsWith('/solves')) solves++;
	});
	await page.goto('/challenges');
	const search = page.getByRole('textbox', { name: 'Search challenges' });
	await search.fill('  wEb ');
	await expect(page.getByRole('button', { name: /View details for/ })).toHaveCount(1);
	await search.press('Escape');
	await expect(page.getByRole('button', { name: /View details for/ })).toHaveCount(2);
	await page.getByRole('button', { name: 'Filter by tags' }).click();
	await page.getByRole('checkbox', { name: 'Filter by puzzle' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: /View details for/ })).toHaveCount(1);
	await page.getByRole('button', { name: /View details for Paper Planes/ }).click();
	const draft = randomUUID();
	const input = page.getByLabel('Enter flag');
	await input.fill(draft);
	await expect(page.getByRole('dialog').locator('strong')).toHaveText('notes');
	expect(solves).toBe(0);
	await page.getByRole('tab', { name: 'Details' }).press('ArrowRight');
	await expect(page.getByText('No solves yet')).toBeVisible();
	await page.getByRole('tab', { name: 'Solves' }).press('ArrowLeft');
	await expect(input).toHaveValue(draft);
	await page.getByRole('tab', { name: 'Solves' }).click();
	await expect(page.getByText('No solves yet')).toBeVisible();
	expect(solves).toBe(1);
	await expectLayoutFits(page);
});

test('old layout preferences never override the grid or its mobile challenge links', async ({
	page
}) => {
	await page.setViewportSize(phone);
	await page.addInitScript(() => localStorage.setItem('challenge-view-preference', 'sidebar'));
	await page.goto('/challenges?id=2');
	const dialog = page.getByRole('dialog');
	await expect(dialog).toHaveCount(1);
	await expect(dialog.getByRole('heading', { name: 'Spare Change' })).toBeVisible();
	await dialog.getByRole('tab', { name: 'Solves' }).click();
	await expect(dialog.getByRole('link', { name: teams[1].name })).toBeVisible();
	await expectLayoutFits(page);
	await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page.locator('[data-challenge-card]')).toHaveCount(2);
	expect(await page.evaluate(() => localStorage.getItem('challenge-view-preference'))).toBeNull();
	await expect(page.getByRole('button', { name: /Grid view|Split view/ })).toHaveCount(0);
	await page.goto('/challenges?challenge=1');
	await expect(dialog.getByRole('heading', { name: 'Paper Planes' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await page.getByRole('button', { name: 'Open navigation' }).click();
	await expect(page.getByRole('dialog').getByRole('link', { name: 'Challenges' })).toHaveAttribute(
		'aria-current',
		'page'
	);
});

test('mobile scores fit, chart highlighting clears and page links update ranks', async ({
	page
}) => {
	await page.setViewportSize(phone);
	await page.goto('/scoreboard');
	const graph = page.getByRole('img', { name: 'Score history' });
	const lines = graph.locator('path[data-series]');
	await expect(lines).toHaveCount(2);
	await page.getByRole('button', { name: 'Byte Club' }).click();
	await expect(lines.last()).toHaveAttribute('opacity', '0.12');
	await page.getByRole('button', { name: 'Hide legend' }).click();
	await expect(lines.last()).toHaveAttribute('opacity', '1');
	await expect(page.getByText('900 pts')).toBeVisible();
	await expectLayoutFits(page);
	await page.getByRole('button', { name: 'Go to next page' }).click();
	await expect(page).toHaveURL(/\?page=2$/);
	await expect(page.getByText('#21', { exact: true })).toBeVisible();
	await expect(page.getByRole('table').getByText('Team 21')).toBeVisible();
	await page.reload();
	await expect(page.getByText('#21', { exact: true })).toBeVisible();
	await expect(page.getByText('Page 2 of 2')).toBeVisible();
	await page.getByRole('button', { name: 'Go to previous page' }).click();
	await expect(page).toHaveURL(/\/scoreboard$/);
});

test('small screens keep country details, configuration tabs and admin actions in view', async ({
	page
}) => {
	await page.setViewportSize(phone);
	for (const route of [
		'/users',
		'/teams',
		'/admin/users',
		'/admin/teams',
		'/admin/instances',
		'/admin/submissions',
		'/admin/challenges'
	]) {
		await page.goto(route);
		await expect(page.locator('tbody').first()).toContainText(
			route === '/admin/challenges' ? /Paper Planes|Spare Change/ : /Byte Club/
		);
		await expectLayoutFits(page);
		if (route === '/admin/users') {
			const role = page.getByLabel('Role for Byte Club');
			await page.setViewportSize({ width: 540, height: 640 });
			await expect(role).toBeVisible();
			await page.setViewportSize(phone);
			expect(
				await role.evaluate((element) => {
					const cell = element.closest('td')!;
					return cell.scrollWidth <= cell.clientWidth;
				})
			).toBe(true);
		}
		if (!route.startsWith('/admin')) {
			await expect(page.getByText('Italy').first()).toBeVisible();
			const flag = page.getByAltText('IT flag').first();
			await expect
				.poll(() => flag.evaluate((el: HTMLImageElement) => el.naturalWidth))
				.toBeGreaterThan(0);
			await expect(page.getByText('900 pts')).toBeVisible();
		}
	}
	await page.getByRole('checkbox', { name: 'Select Spare Change' }).click();
	await expect(page.getByRole('button', { name: 'Edit Spare Change' })).toBeInViewport({
		ratio: 1
	});
	await expectLayoutFits(page);
	await page.goto('/admin/configs');
	await expect(page.getByRole('button', { name: 'Save changes' })).toBeInViewport({ ratio: 1 });
	await page.getByRole('button', { name: /Registration/ }).click();
	await expect(page.getByRole('button', { name: /Registration/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expectLayoutFits(page);
});

test('mobile profile actions stay visible and appearance settings persist', async ({ page }) => {
	await page.setViewportSize(phone);
	for (const [route, button] of [
		['/account', 'Edit profile'],
		['/team', 'Edit team profile']
	]) {
		await page.goto(route);
		await expect(page.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
		await expect(page.getByText('No category solve data available')).toBeVisible();
		await expectLayoutFits(page);
	}
	await page.goto('/settings/appearance');
	await expect(page.getByRole('main')).toHaveCount(1);
	await page.getByRole('button', { name: 'Light', exact: true }).click();
	await expect(page.getByText('Challenge layout')).toHaveCount(0);
	await page.getByRole('button', { name: 'Apply changes' }).click();
	await page.reload();
	await expect(page.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.locator('html')).not.toHaveClass(/dark/);
	await expect(page.getByRole('button', { name: /Grid view|Split view/ })).toHaveCount(0);
	await expectLayoutFits(page);
});

test('a missing name returns the author to the correct field from a different panel', async ({
	page
}) => {
	await page.goto('/admin/challenges/create');
	await page.getByRole('button', { name: 'Attachments', exact: true }).click();
	await page.getByRole('button', { name: 'Create challenge', exact: true }).click();
	await expect(page.getByLabel('Challenge name', { exact: false })).toBeFocused();
});

async function holdResponse(page: Page, endpoint: string) {
	let release!: () => void;
	const ready = new Promise<void>((done) => (release = done));
	await page.route(
		'**' + endpoint,
		async (route) => {
			await ready;
			await route.fallback();
		},
		{ times: 1 }
	);
	return release;
}

test('the startup and challenge skeletons shine only while waiting and respect reduced motion', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const loadShell = await holdResponse(page, '/api/info');
	const loadCards = await holdResponse(page, '/api/challenges');
	await page.goto('/challenges', { waitUntil: 'domcontentloaded' });
	const shell = page.getByRole('status', { name: 'Loading page' });
	await expect(shell).toBeVisible();
	const sweep = (element: Element) => getComputedStyle(element, '::after').animationName;
	await expect
		.poll(() => shell.locator('[data-slot=skeleton]').first().evaluate(sweep))
		.toBe('shimmer');
	loadShell();
	const grid = page.getByRole('status', { name: 'Loading challenges' });
	await expect(grid).toBeVisible();
	await expect(shell).toHaveCount(0);
	const card = grid.locator('[data-loading-card]').first();
	const title = card.locator('[data-slot=skeleton]').first();
	await expect(title).toBeEmpty();
	const cardSize = await card.boundingBox();
	expect(await title.evaluate(sweep)).toBe('shimmer');
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await expect.poll(() => title.evaluate(sweep)).toBe('none');
	await expectLayoutFits(page);
	loadCards();
	const first = page.getByRole('button', { name: /View details for/ }).first();
	await expect(first).toBeVisible();
	await expect(grid).toHaveCount(0);
	expect(await first.boundingBox()).toEqual(cardSize);
});

for (const view of ['users', 'teams']) {
	test(`/${view} keeps the simple table and shimmers in place until its rows arrive`, async ({
		page
	}) => {
		for (const viewport of [phone, { width: 1440, height: 900 }]) {
			await page.setViewportSize(viewport);
			const release = await holdResponse(page, '/api/' + view + '?**');
			await page.goto('/' + view);
			const main = page.getByRole('main');
			const table = main.getByRole('table');
			const placeholders = table.locator('[data-loading-row]');
			await expect(placeholders).toHaveCount(4);
			await expect(placeholders.locator('[data-slot=skeleton]:visible').first()).toBeVisible();
			await expect(main.getByRole('searchbox')).toHaveCount(0);
			await expect(main.getByRole('combobox')).toHaveCount(0);
			const header = table.locator('thead');
			const bounds = await header.boundingBox();
			release();
			await expect(table.getByRole('link', { name: teams[0].name })).toBeVisible();
			await expect(placeholders).toHaveCount(0);
			expect(await header.boundingBox()).toEqual(bounds);
			await expectLayoutFits(page);
		}
	});
}

test('the score table appears while its history is still loading', async ({ page }) => {
	const showHistory = await holdResponse(page, '/api/scoreboard/graph');
	await page.goto('/scoreboard');
	await expect(page.getByText('900 pts')).toBeVisible();
	const panel = page.getByRole('status', { name: 'Loading score history' });
	await expect(panel).toBeVisible();
	await expect(panel.locator('[data-slot=skeleton]').first()).toBeVisible();
	const rankings = page.locator('#scoreboard-table');
	const reserved = await rankings.boundingBox();
	showHistory();
	await expect(page.getByRole('img', { name: 'Score history' })).toBeVisible();
	await expect(panel).toHaveCount(0);
	expect(await rankings.boundingBox()).toEqual(reserved);
});

test('submission headers stay put during loading and rows stay visible on refresh', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const release = await holdResponse(page, '/api/submissions**');
	await page.goto('/admin/submissions');
	const table = page.getByRole('table');
	const header = table.getByRole('columnheader', { name: 'Team' });
	const placeholders = table.locator('[data-loading-row]');
	await expect(header).toBeVisible();
	await expect(table).toHaveAttribute('aria-busy', 'true');
	await expect(placeholders).toHaveCount(3);
	const shine = placeholders.locator('[data-slot=skeleton]').first();
	await expect(shine).toBeVisible();
	expect(
		await shine.evaluate((el) => {
			const style = getComputedStyle(el, '::after');
			return style.animationName === 'shimmer' && parseFloat(style.animationDelay) < 0;
		})
	).toBe(true);
	const bounds = () =>
		Promise.all([
			page.getByRole('heading', { name: 'Submissions' }).boundingBox(),
			page.getByRole('button', { name: 'Refresh' }).boundingBox(),
			header.boundingBox()
		]);
	const initial = await bounds();
	release();
	const entry = table.getByRole('link', { name: challenges[0].name });
	await expect(entry).toBeVisible();
	await expect(placeholders).toHaveCount(0);
	expect(await bounds()).toEqual(initial);
	const refresh = await holdResponse(page, '/api/submissions**');
	await page.getByRole('button', { name: 'Refresh' }).click();
	await expect(table).toHaveAttribute('aria-busy', 'true');
	await expect(placeholders).toHaveCount(0);
	await expect(entry).toBeVisible();
	refresh();
	await expect(table).toHaveAttribute('aria-busy', 'false');
	await expectLayoutFits(page);
});

for (const [view, endpoint, data, message] of [
	['admin/submissions', 'submissions**', { total: 0, submissions: [] }, 'No submissions found.'],
	['admin/instances', 'instances', [], 'No active instances found.'],
	['admin/categories', 'categories', [], 'No categories found.'],
	['admin/users', 'users**', { total: 0, users: [] }, 'No users found.'],
	['admin/teams', 'teams**', { total: 0, teams: null }, 'No teams found.'],
	['users', 'users**', { total: 0, users: [] }, 'No users found'],
	['teams', 'teams**', { total: 0, teams: [] }, 'No teams found'],
	['scoreboard', 'scoreboard?**', { total: 0, teams: [] }, 'No data yet']
] as const) {
	test(`empty results on /${view} use the space reserved by the loading rows`, async ({ page }) => {
		await page.route('**/api/' + endpoint, (route) => route.fulfill({ json: data }));
		for (const viewport of [{ width: 1440, height: 900 }, phone]) {
			await page.setViewportSize(viewport);
			const release = await holdResponse(page, '/api/' + endpoint);
			await page.goto('/' + view);
			const table = page.getByRole('table');
			await expect(table.locator('[data-loading-row]').first()).toBeVisible();
			const bounds = await table.boundingBox();
			release();
			await expect(table.getByText(message, { exact: true })).toBeVisible();
			expect(await table.boundingBox()).toEqual(bounds);
		}
	});
}

test('long admin lists use compact pagination and retain the current rows on a slow page change', async ({
	page
}) => {
	await page.setViewportSize(phone);
	await page.route('**/api/submissions**', (route) => {
		const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
		const item = {
			id: offset + 1,
			team_name: teams[0].name,
			chall_name: challenges[offset ? 1 : 0].name,
			flag: randomUUID(),
			status: 'Correct',
			timestamp: new Date().toISOString()
		};
		return route.fulfill({ json: { total: 2500, submissions: [item] } });
	});
	await page.goto('/admin/submissions');
	const table = page.getByRole('table');
	await expect(page.getByText('Page 1 of 50')).toBeVisible();
	const release = await holdResponse(page, '/api/submissions**');
	const next = page.getByRole('button', { name: 'Go to next page' });
	await next.click();
	await expect(table).toHaveAttribute('aria-busy', 'true');
	await expect(table).toContainText('Paper Planes');
	await expect(table.locator('[data-loading-row]')).toHaveCount(0);
	release();
	await expect(table).toContainText('Spare Change');
	await expect(page.getByText('Page 2 of 50')).toBeVisible();
	await expectLayoutFits(page);

	await page.route('**/api/users**', (route) => {
		const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
		return route.fulfill({ json: { total: 1000, users: [teams[offset ? 1 : 0]] } });
	});
	await page.goto('/admin/users');
	await expect(page.getByText('Page 1 of 50')).toBeVisible();
	await next.click();
	await expect(table).toContainText(teams[1].name);
	await expect(page.getByText('Page 2 of 50')).toBeVisible();
	await expectLayoutFits(page);
});

test('mobile challenge management highlights the entire row when hovered', async ({ page }) => {
	await page.setViewportSize({ width: 490, height: 800 });
	await page.goto('/admin/challenges');
	const row = page.locator('tbody tr').filter({ hasText: challenges[0].name });
	await row.hover();
	await expect(row).toHaveCSS('display', 'grid');
	const transparent = 'rgba(0, 0, 0, 0)';
	await expect(row).not.toHaveCSS('background-color', transparent);
	const cells = row.locator('td:visible');
	expect(await cells.count()).toBeGreaterThan(1);
	for (const cell of await cells.all()) {
		await expect(cell).toHaveCSS('background-color', transparent);
	}
	await expectLayoutFits(page);
});

test('fixed challenge order survives filtering, opening details, drag and reload', async ({
	page
}) => {
	const cards = [
		{ ...challenges[0], sort_order: 4, points: 50 },
		{ ...challenges[1], sort_order: 2, category: 'Crypto', tags: ['match'] },
		{ ...challenges[0], sort_order: 1, id: 3, name: 'First', points: 300, tags: ['match'] },
		{ ...challenges[0], sort_order: 3, id: 4, name: 'Second' }
	];
	const config = [{ key: 'chall-fixed-order', value: 'true' }];
	await page.route('**/api/configs', (route) => route.fulfill({ json: config }));
	await page.route('**/api/challenges', (route) => route.fulfill({ json: cards }));
	await page.route('**/api/challenges/order', async (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ chall_id: 3, new_order: 4 });
		cards[2].sort_order = 4;
		cards[1].sort_order = 1;
		cards[3].sort_order = 2;
		cards[0].sort_order = 3;
		await route.fulfill({ json: {} });
	});
	await page.goto('/challenges');
	const grid = page.locator('[data-challenge-card] h3');
	const ordered = ['First', 'Second', 'Paper Planes', 'Spare Change'];
	await expect(grid).toHaveText(ordered);
	const search = page.getByRole('textbox', { name: 'Search challenges' });
	await search.fill('match');
	await expect(grid).toHaveText(['First', 'Spare Change']);
	await page.getByRole('button', { name: /View details for First/ }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(grid).toHaveText(['First', 'Spare Change']);
	await search.clear();
	await expect(grid).toHaveText(ordered);
	const handle = page.getByRole('button', { name: 'Drag to reorder First' });
	await handle.dragTo(page.getByRole('group', { name: 'Challenge card Spare Change' }));
	await expect(grid).toHaveText(ordered);
	await handle.dragTo(page.getByRole('group', { name: 'Challenge card Paper Planes' }));
	const moved = ['Spare Change', 'Second', 'Paper Planes', 'First'];
	await expect(page.getByText('Challenge reordered.')).toBeVisible();
	await expect(grid).toHaveText(moved);
	await page.reload();
	await expect(grid).toHaveText(moved);
});

test('keyboard reordering updates management and the grid and a failed save restores the last order', async ({
	page
}) => {
	const cards = challenges.map((item, index) => ({
		...item,
		category: 'Web',
		sort_order: index + 1
	}));
	await page.route('**/api/configs', (route) =>
		route.fulfill({ json: [{ key: 'chall-fixed-order', value: true }] })
	);
	await page.route('**/api/challenges', (route) => route.fulfill({ json: cards }));
	let saves = 0;
	await page.route('**/api/challenges/order', async (route) => {
		saves++;
		if (saves === 1) {
			expect(route.request().postDataJSON()).toEqual({ chall_id: 1, new_order: 2 });
			cards[0].sort_order = 2;
			cards[1].sort_order = 1;
			return route.fulfill({ json: {} });
		}
		expect(route.request().postDataJSON()).toEqual({ chall_id: 1, new_order: 1 });
		// A truncated success response must also roll back the optimistic change.
		return route.fulfill({ contentType: 'application/json', body: '{' });
	});

	await page.goto('/admin/challenges');
	const handle = page.getByRole('button', { name: 'Drag to reorder Paper Planes' });
	await expect(page.getByText('Players see this order')).toBeVisible();
	await handle.press('Alt+ArrowUp');
	await handle.press('Alt+ArrowDown');
	const saved = ['Spare Change', 'Paper Planes'];
	await expect(page.locator('tbody a')).toHaveText(saved);
	await expect(page.getByText('Challenge reordered.')).toBeVisible();
	await page.getByRole('link', { name: 'Challenges', exact: true }).click();
	const grid = page.locator('[data-challenge-card] h3');
	await expect(grid).toHaveText(saved);
	const release = await holdResponse(page, '/api/challenges/order');
	await handle.press('Alt+ArrowUp');
	await expect(grid).toHaveText(['Paper Planes', 'Spare Change']);
	await expect(handle).toBeDisabled();
	release();
	await expect(grid).toHaveText(saved);
	await expect(handle).toBeEnabled();
	expect(saves).toBe(2);
});

test('switching to automatic order replaces the cached custom order on the next visit', async ({
	page
}) => {
	const cards = [
		{ ...challenges[0], sort_order: 1, points: 400 },
		{ ...challenges[1], category: 'Web', sort_order: 2, points: 100 }
	];
	let fixed = true;
	await page.route('**/api/configs', (route) => {
		if (route.request().method() === 'PATCH') {
			expect(route.request().postDataJSON()).toEqual({ key: 'chall-fixed-order', value: 'false' });
			fixed = false;
		}
		return route.fulfill({ json: [{ key: 'chall-fixed-order', value: fixed }] });
	});
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: fixed ? cards : [...cards].reverse() })
	);
	await page.goto('/admin/challenges');
	const toggle = page.getByRole('checkbox', { name: 'Disable automatic sorting by points' });
	const visit = page.getByRole('link', { name: 'Challenges', exact: true });
	await expect(toggle).toBeChecked();
	await visit.click();
	const grid = page.locator('[data-challenge-card] h3');
	await expect(grid).toHaveText(['Paper Planes', 'Spare Change']);
	await page.goBack();
	await expect(toggle).toBeChecked();
	await toggle.click();
	await expect(toggle).not.toBeChecked();
	await expect(toggle).toBeEnabled();
	const release = await holdResponse(page, '/api/challenges');
	await visit.click();
	await expect(page.getByRole('status', { name: 'Loading challenges' })).toBeVisible();
	await expect(grid).toHaveCount(0);
	release();
	await expect(grid).toHaveText(['Spare Change', 'Paper Planes']);
	await expect(page.getByRole('button', { name: /Drag to reorder/ })).toHaveCount(0);
});

test('the player grid preserves the received order without admin-only sort positions', async ({
	page
}) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: {
				id: 5,
				name: 'Luna',
				role: 'Player',
				team_id: 1,
				user_mode: false
			}
		})
	);
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{ ...challenges[0], points: 400 },
				{ ...challenges[1], points: 100 },
				{ ...challenges[0], name: 'New Game', id: 3, points: 50 }
			]
		})
	);
	await page.goto('/challenges');
	const expected = ['Paper Planes', 'New Game', 'Spare Change'];
	await expect(page.locator('[data-challenge-card] h3')).toHaveText(expected);
	await page.reload();
	await expect(page.locator('[data-challenge-card] h3')).toHaveText(expected);
});

test('a slow team lookup only blocks the team parts of a profile', async ({ page }) => {
	await page.setViewportSize(phone);
	const showTeam = await holdResponse(page, '/api/teams/1');
	await page.goto('/account');
	const heading = page.getByRole('heading', { name: 'Paper Lantern Society' });
	await expect(heading).toBeVisible();
	await expect(page.getByRole('status', { name: 'Loading team' })).toBeVisible();
	const role = page.getByText('Admin', { exact: true });
	const profileBounds = () => Promise.all([role.boundingBox(), heading.boundingBox()]);
	const initial = await profileBounds();
	await page.getByRole('tab', { name: 'Overview' }).focus();
	await page.keyboard.press('ArrowRight');
	const solves = page.getByRole('tab', { name: 'Solves' });
	await expect(solves).toHaveAttribute('aria-selected', 'true');
	await expect(page.getByRole('status', { name: 'Loading team solves' })).toBeVisible();
	showTeam();
	await expect(page.getByRole('link', { name: teams[1].name })).toBeVisible();
	await expect(page.getByText('No solves yet')).toBeVisible();
	await expect(page.getByRole('status', { name: /Loading team/ })).toHaveCount(0);
	await expect(heading).toBeVisible();
	expect(await profileBounds()).toEqual(initial);
	await expectLayoutFits(page);
});

test('team solves wrap on phones and support sorting on both screen sizes', async ({ page }) => {
	await page.setViewportSize(phone);
	const member = { id: 5, name: 'Paper Lantern Society' };
	const rows = [
		{ id: 1, name: 'Spare Change', category: 'Misc', points: 100 },
		{
			id: 2,
			name: 'The Last Postcard from the Library of Secrets',
			category: 'Forensics',
			points: 250
		}
	];
	await page.route('**/api/teams/1', (route) =>
		route.fulfill({
			json: {
				...teams[0],
				members: [member],
				solves: rows.map((row, i) => ({
					...row,
					user_id: member.id,
					timestamp: new Date(Date.now() - (i + 1) * 60_000).toISOString()
				}))
			}
		})
	);
	await page.goto('/team');
	await page.getByRole('tab', { name: 'Solves' }).click();
	const first = page.locator('tbody tr').first();
	await expect(first).toContainText('Spare Change');
	await expect(first.getByRole('link', { name: member.name })).toBeVisible();
	await expectLayoutFits(page);
	await page.getByLabel('Sort solves by').selectOption('points');
	await page.getByRole('button', { name: 'Sort descending' }).click();
	await expect(first).toContainText(rows[1].name);
	await expect(first).toContainText('250 pts');
	await expectLayoutFits(page);
	await page.setViewportSize({ width: 1024, height: 768 });
	const points = page.getByRole('button', { name: 'Points' });
	await points.focus();
	await page.keyboard.press('Enter');
	await expect(first).toContainText(rows[0].name);
	await expectLayoutFits(page);
});
