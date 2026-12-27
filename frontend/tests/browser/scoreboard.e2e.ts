import { expect, test, type Locator, type Page } from '@playwright/test';

const hour = 3_600_000;
const start = Date.UTC(2024, 10, 23, 8);
const at = (hours: number) => new Date(start + hours * hour).toISOString();
const teams = [
	{ id: 8, name: 'Byte Club', score: 1200, country: 'ITA' },
	{
		id: 13,
		name: 'Paper Lantern Society',
		score: 900,
		country: 'DEU',
		badges: ['Forensics']
	},
	{ id: 23, name: 'Chronos', score: 900, country: 'FRA' }
];
const history = teams.map((team, i) => ({
	team_id: team.id,
	team_name: team.name,
	submissions: [
		{ timestamp: at(i + 1), score: 100 + i * 50, first_blood: i !== 1 },
		{ timestamp: at(i + 6), score: 600, first_blood: i === 1 },
		{ timestamp: at(i + 18), score: team.score, first_blood: false }
	]
}));

async function setup(
	page: Page,
	{ solo = false, upcoming = false, ranked = teams, graph = history } = {}
) {
	const calls = { rankings: 0, graph: 0 };
	await page.route('**/api/**', async (route) => {
		const url = new URL(route.request().url());
		switch (url.pathname) {
			case '/api/info':
				return route.fulfill({
					json: {
						id: 42,
						name: 'Luna',
						team_id: 13,
						role: 'Player',
						user_mode: solo,
						start_time: upcoming ? at(1) : at(0),
						end_time: at(24)
					}
				});
			case '/api/scoreboard': {
				calls.rankings++;
				const offset = Number(url.searchParams.get('offset'));
				const limit = Number(url.searchParams.get('limit'));
				const rows = [
					...ranked,
					...Array.from({ length: 20 - ranked.length }, (_, i) => ({
						id: 100 + i,
						name: 'Team ' + (i + ranked.length + 1),
						score: 500 - i
					})),
					{ id: 25, name: 'Astra', score: 75 }
				];
				return route.fulfill({
					json: { total: rows.length, teams: rows.slice(offset, offset + limit) }
				});
			}
			case '/api/scoreboard/graph':
				calls.graph++;
				return route.fulfill({ json: graph });
			default:
				throw new Error('Unexpected request to ' + url.pathname);
		}
	});
	return calls;
}

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

for (const colorScheme of ['dark', 'light'] as const) {
	test(`page numbers keep their contrast on hover and selection in ${colorScheme} mode`, async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme, reducedMotion: 'no-preference' });
		await setup(page);
		await page.goto('/scoreboard');
		const pager = page.getByRole('navigation', { name: 'pagination' });
		const first = pager.getByRole('button', { name: 'Page 1', exact: true });
		const second = pager.getByRole('button', { name: 'Page 2', exact: true });
		const palette = await page.locator('body').evaluate((body) => {
			const { color, backgroundColor } = getComputedStyle(body);
			return { color, backgroundColor };
		});
		async function expectSelected(current: Locator) {
			await expect(current).toHaveAttribute('aria-current', 'page');
			await current.hover();
			await expect(current).toHaveCSS('background-color', palette.color);
			await expect(current).toHaveCSS('color', palette.backgroundColor);
			// Inverting both colors through a fade makes the numeral disappear halfway.
			await expect(current).not.toHaveCSS('transition-property', /\b(all|color)\b/);
		}
		await expectSelected(first);
		await second.click();
		await expect(page).toHaveURL(/\?page=2$/);
		await expectSelected(second);
		await expect(first).toHaveCSS('color', palette.color);
		await expect(first).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(first).not.toHaveCSS('transition-property', /\b(all|color)\b/);
	});
}

test('pagination only mounts the visible controls and keeps the selected page across widths', async ({
	page
}) => {
	const calls = await setup(page);
	await page.setViewportSize({ width: 639, height: 844 });
	await page.goto('/scoreboard');
	const pager = page.getByRole('navigation', { name: 'pagination' });
	const numbers = pager.locator('[data-pagination-page]');
	const next = pager.getByRole('button', { name: 'Go to next page' });
	const prev = pager.getByRole('button', { name: 'Go to previous page' });
	await expect(pager.getByText('Page 1 of 2')).toBeVisible();
	await expect(numbers).toHaveCount(0);
	await next.press('Enter');
	await expect(page).toHaveURL(/\?page=2$/);
	await expect(pager.getByText('Page 2 of 2')).toBeVisible();
	await expect(next).toBeDisabled();
	await prev.focus();
	const reads = calls.rankings;
	await page.setViewportSize({ width: 640, height: 844 });
	await expect(numbers).toHaveCount(2);
	await expect(prev).toBeFocused();
	await expect(pager.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(pager.getByText('Page 2 of 2')).toHaveCount(0);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(pager.getByText('Page 2 of 2')).toBeVisible();
	await expect(numbers).toHaveCount(0);
	await expect(prev).toBeFocused();
	expect(calls.rankings).toBe(reads);
	await prev.press('Enter');
	await expect(pager.getByText('Page 1 of 2')).toBeVisible();
});

test('the replay and time cursor only change the chart, including during a focused comparison', async ({
	page
}) => {
	await setup(page);
	await page.goto('/scoreboard');
	const slider = page.getByRole('slider', { name: 'Explore score history' });
	const standings = page.getByRole('table', { name: 'Standings' });
	const legend = page.getByRole('button', { name: teams[1].name });
	await expect(standings.getByText('900 pts')).toHaveCount(2);
	await expect(legend).toHaveAccessibleDescription(/^900 points/);
	await legend.click();
	await expect(legend).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('heading', { name: teams[1].name })).toBeVisible();
	await expect(page.locator('[data-first-blood]')).toHaveCount(1);

	await slider.hover({ position: { x: 1, y: 1 } });
	await expect(legend).toHaveAccessibleDescription(/^0 points/);
	await page.getByRole('heading', { name: 'Scoreboard' }).hover();
	await expect(legend).toHaveAccessibleDescription(/^900 points/);
	const region = await slider.boundingBox();
	await slider.click({ position: { x: region!.width / 2, y: region!.height / 2 } });
	await expect(legend).toHaveAccessibleDescription(/^600 points/);
	await expect(page.getByText('2 solves', { exact: false }).first()).toBeVisible();
	await slider.press('Home');
	await expect(legend).toHaveAccessibleDescription(/^0 points/);
	await slider.press('ArrowRight');
	await expect(slider).not.toHaveValue('0');
	await slider.press('End');
	await expect(legend).toHaveAccessibleDescription(/^900 points/);

	await page.getByRole('button', { name: 'Replay', exact: true }).click();
	await expect(legend).toHaveAccessibleDescription(/^0 points/);
	await page.getByRole('button', { name: 'Pause', exact: true }).click();
	const paused = await slider.inputValue();
	expect(Number(paused)).toBeGreaterThan(0);
	await expect(standings.getByText('900 pts')).toHaveCount(2);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(slider).not.toHaveValue(paused);
	await page.getByRole('button', { name: 'Return to latest scores' }).click();
	await expect(legend).toHaveAccessibleDescription(/^900 points/);
	await expect(standings.getByText('900 pts')).toHaveCount(2);
});

test('a trailing window keeps earlier points and mobile selection preserves the timeline', async ({
	page
}) => {
	await setup(page);
	await page.goto('/scoreboard');
	const slider = page.getByRole('slider');
	await expect(slider).toHaveAttribute('max', String(24 * hour));
	await page.getByRole('button', { name: '6h' }).click();
	await expect(slider).toHaveAttribute('max', String(6 * hour));
	await slider.press('Home');
	await expect(page.getByRole('button', { name: 'Byte Club' })).toHaveAccessibleDescription(
		/^1,200 points/
	);
	await expect(page.getByRole('button', { name: 'Chronos' })).toHaveAccessibleDescription(
		/^600 points/
	);
	await slider.press('Escape');
	await page.setViewportSize({ width: 320, height: 640 });
	const control = page.getByRole('combobox', { name: 'Time range' });
	await expect(control).toHaveValue('6');
	await control.selectOption({ label: '1h' });
	await expect(slider).toHaveAttribute('max', String(hour));
	await expect(page.getByRole('table')).toContainText('1,200 pts');
	await page.getByRole('button', { name: teams[1].name }).click();
	await expect(page.getByRole('heading', { name: teams[1].name })).toBeVisible();
});

test('solo rankings show the right account, country, badge and official gap even when graph totals differ', async ({
	page
}) => {
	const calls = await setup(page, { solo: true, graph: history.slice(1) });
	await page.goto('/scoreboard');
	const table = page.getByRole('table');
	await expect(table.getByRole('columnheader', { name: 'Player' })).toBeVisible();
	await expect(table.locator('[data-medal]')).toHaveCount(3);
	for (const place of [1, 2, 3]) {
		const cell = table.getByRole('cell', { name: '#' + place, exact: true });
		await expect(cell.locator(`[data-medal="${place}"]`)).toBeVisible();
	}
	const row = table.getByRole('row').filter({ hasText: teams[1].name });
	await expect(row.getByRole('link')).toHaveAttribute('href', '/account/13');
	await expect(row.getByText('You', { exact: true })).toBeVisible();
	await expect(row.getByText('Germany')).toBeVisible();
	await expect(row.getByText('−300', { exact: true })).toBeVisible();
	// Scrolling dismisses open tooltips. Bring the row into view before hovering.
	const badge = row.getByRole('button', { name: 'Forensics' });
	await badge.scrollIntoViewIfNeeded();
	await expect(badge).toBeInViewport({ ratio: 1 });
	await badge.hover();
	await expect(page.getByRole('tooltip')).toContainText('Completed all Forensics challenges');
	await page.goto('/scoreboard?page=2');
	await expect(table.getByRole('link', { name: 'Astra' })).toHaveAttribute('href', '/account/25');
	await expect(table.getByText('−1,125', { exact: true })).toBeVisible();
	await expect(table.getByText('#21')).toBeVisible();
	expect(calls.rankings).toBe(2);
	await page.getByRole('button', { name: 'Refresh scores' }).click();
	await expect.poll(() => calls.rankings).toBe(3);
});

test('standings badges follow hover, keyboard focus and refreshed categories', async ({ page }) => {
	const ranked = [{ ...teams[0], badges: ['Web', 'Crypto'] }, teams[1], teams[2]];
	await setup(page, { ranked });
	await page.goto('/scoreboard');
	const table = page.getByRole('table', { name: 'Standings' });
	const badge = (name: string) => table.getByRole('button', { name, exact: true });
	const tooltip = page.getByRole('tooltip');
	// Scrolling dismisses open tooltips. Put both rows in view before switching badges.
	await badge('Forensics').scrollIntoViewIfNeeded();
	await expect(badge('Web')).toBeInViewport({ ratio: 1 });
	await expect(badge('Forensics')).toBeInViewport({ ratio: 1 });
	for (const name of ['Web', 'Crypto', 'Forensics']) {
		await badge(name).hover();
		await expect(tooltip).toHaveText('Completed all ' + name + ' challenges');
		await expect(badge(name)).toHaveAttribute('data-state', 'instant-open');
		await expect(table.locator('[data-tooltip-trigger][data-state="instant-open"]')).toHaveCount(1);
	}
	await page.keyboard.press('Escape');
	await expect(tooltip).toHaveCount(0);
	await page.mouse.move(0, 0);
	await table.getByRole('link', { name: teams[0].name }).focus();
	for (const name of ['Web', 'Crypto']) {
		await page.keyboard.press('Tab');
		await expect(badge(name)).toBeFocused();
		await expect(tooltip).toHaveText('Completed all ' + name + ' challenges');
	}
	ranked[0].badges = ['Misc'];
	await page.getByRole('button', { name: 'Refresh scores' }).dispatchEvent('click');
	await expect(badge('Crypto')).toHaveCount(0);
	await expect(tooltip).toHaveCount(0);
	await badge('Misc').hover();
	await expect(tooltip).toHaveText('Completed all Misc challenges');
});

test('loading and empty standings follow the visible columns on resize', async ({ page }) => {
	await setup(page, { graph: [] });
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/api/scoreboard?*', async (route) => {
		await pending;
		return route.fulfill({ json: { total: 0, teams: [] } });
	});
	const table = page.getByRole('table', { name: 'Standings' });
	const widths = [
		[639, 3],
		[640, 4],
		[768, 5]
	] as const;
	try {
		await page.goto('/scoreboard');
		for (const [width, count] of widths) {
			await page.setViewportSize({ width, height: 844 });
			await expect(table.locator('thead th')).toHaveCount(count);
			await expect(table.locator('[data-loading-row]')).toHaveCount(4);
			await expect(table.locator('[data-loading-row] td')).toHaveCount(count * 4);
		}
	} finally {
		release();
	}
	await expect(table.getByText('No data yet')).toBeVisible();
	for (const [width, count] of [...widths].reverse()) {
		await page.setViewportSize({ width, height: 844 });
		await expect(table.locator('thead th')).toHaveCount(count);
		await expect(table.locator('tbody td')).toHaveAttribute('colspan', String(count));
	}
});

test('a standings refresh updates country flags and the gap for the same team', async ({
	page
}) => {
	const ranked = structuredClone(teams);
	const calls = await setup(page, { ranked });
	await page.goto('/scoreboard');
	const row = page.getByRole('row').filter({ hasText: teams[1].name });
	const flags = row.locator('img');
	await expect(row.locator('img[alt="DE flag"]')).toHaveCount(1);
	const original = await flags.getAttribute('src');
	const refresh = page.getByRole('button', { name: 'Refresh scores' });
	ranked[1].country = 'ITA';
	ranked[1].score = ranked[0].score;
	await refresh.click();
	await expect(row.locator('img[alt="IT flag"]')).toHaveCount(1);
	await expect(flags).not.toHaveAttribute('src', original!);
	await expect(row.getByText('Tied', { exact: true })).toBeVisible();
	const url = await flags.getAttribute('src');
	const reads = calls.rankings;
	for (const width of [390, 639, 640, 767, 768, 1440, 390]) {
		await page.setViewportSize({ width, height: 844 });
		await expect(row.getByRole('cell')).toHaveCount(width < 640 ? 3 : width < 768 ? 4 : 5);
		await expect(row.locator('td')).toHaveCount(width < 640 ? 3 : width < 768 ? 4 : 5);
		await expect(flags).toHaveCount(1);
		await expect(flags).toBeVisible();
		await expect(flags).toHaveAttribute('src', url!);
		await expect(row.locator('.bar')).toHaveCount(width < 640 ? 0 : 1);
		await expect(row.getByText(/Tied/)).toBeVisible();
	}
	expect(calls.rankings).toBe(reads);
	ranked[1].country = '';
	ranked[1].score = 750;
	await refresh.click();
	await expect(flags).toHaveCount(0);
	await expect(row.getByText(/−450/).last()).toBeVisible();
});

test('manual refresh keeps both panels visible and updates them together', async ({ page }) => {
	const calls = await setup(page);
	await page.goto('/scoreboard');
	const refresh = page.getByRole('button', { name: 'Refresh scores' });
	const rankings = page.getByRole('table');
	const chart = page.getByRole('img', { name: 'Score history' });
	await expect(chart).toBeVisible();
	await expect(rankings.getByText('Your team')).toBeVisible();
	let release!: () => void;
	const wait = new Promise<void>((done) => (release = done));
	await page.route('**/api/scoreboard**', async (route) => {
		await wait;
		return route.fallback();
	});
	await refresh.click();
	await expect(refresh).toBeDisabled();
	await expect(rankings).toHaveAttribute('aria-busy', 'true');
	await expect(rankings.getByText('1,200 pts')).toBeVisible();
	await expect(chart).toBeVisible();
	await expect(page.locator('[data-loading-row]')).toHaveCount(0);
	release();
	await expect(refresh).toBeEnabled();
	expect(calls).toEqual({ rankings: 2, graph: 2 });
});

test('a refresh skips unchanged score timestamps and still applies new results', async ({
	page
}) => {
	const graph = structuredClone(history);
	await setup(page, { graph });
	await page.goto('/scoreboard');
	const legend = page.getByRole('button', { name: 'Byte Club' });
	await expect(legend).toHaveAccessibleDescription(/^1,200 points/);
	await expect(page.getByText('Final', { exact: true })).toBeVisible();
	// Track one solve timestamp, excluding unrelated parsing of the event schedule.
	await page.evaluate((timestamp) => {
		const parse = Date.parse;
		Date.parse = (value) => {
			if (value === timestamp) performance.mark('score-parsed');
			return parse(value);
		};
	}, at(6));
	const refresh = page.getByRole('button', { name: 'Refresh scores' });
	await refresh.click();
	await expect(refresh).toBeEnabled();
	expect(await page.evaluate(() => performance.getEntriesByName('score-parsed').length)).toBe(0);
	graph[0].submissions.at(-1)!.score = 1300;
	await refresh.click();
	await expect(legend).toHaveAccessibleDescription(/^1,300 points/);
	await expect(refresh).toBeEnabled();
	expect(await page.evaluate(() => performance.getEntriesByName('score-parsed').length)).toBe(1);
	graph[1].submissions.at(-1)!.score = 950;
	await refresh.click();
	await expect(page.getByRole('button', { name: teams[1].name })).toHaveAccessibleDescription(
		/^950 points/
	);
	expect(await page.evaluate(() => performance.getEntriesByName('score-parsed').length)).toBe(1);
});

test('a new peak rescales unchanged score lines and their markers together', async ({ page }) => {
	const graph = structuredClone(history);
	await setup(page, { graph });
	await page.goto('/scoreboard');
	const line = page.locator('path[data-series="13"]');
	const marker = page
		.getByRole('region', { name: 'Score progression' })
		.locator('circle[cy]')
		.nth(1);
	await expect(line).toHaveAttribute('d', /^M.+V[\d.]+H[\d.]+$/);
	const initial = await line.getAttribute('d');
	const refresh = page.getByRole('button', { name: 'Refresh scores' });
	graph[0].submissions.at(-1)!.score = 130_000;
	await refresh.click();
	await expect(refresh).toBeEnabled();
	await expect(line).not.toHaveAttribute('d', initial!);
	const tail = (await line.getAttribute('d'))!.split('V').at(-1)!.split('H')[0];
	await expect.poll(async () => Number(await marker.getAttribute('cy')).toFixed(2)).toBe(tail);
	graph[0].submissions.at(-1)!.score = history[0].submissions.at(-1)!.score;
	await refresh.click();
	await expect(line).toHaveAttribute('d', initial!);
});

test('the live window starts polling and stops after the final refresh', async ({ page }) => {
	await page.clock.install({ time: start });
	const calls = await setup(page, { upcoming: true });
	await page.goto('/scoreboard');
	await expect(page.getByText('Upcoming', { exact: true })).toBeVisible();
	await expect(page.getByRole('table').getByText('1,200 pts')).toBeVisible();
	await page.clock.fastForward(50_000);
	expect(calls).toEqual({ rankings: 1, graph: 1 });
	await page.clock.fastForward(hour);
	await expect(page.getByText('Live', { exact: true })).toBeVisible();
	await expect.poll(() => calls.graph).toBe(2);
	await page.clock.fastForward(31_000);
	await expect.poll(() => calls.rankings).toBe(3);
	expect(calls.graph).toBe(2);
	await page.clock.fastForward(31_000);
	await expect.poll(() => calls.graph).toBe(3);
	await page.clock.fastForward(24 * hour);
	await expect(page.getByText('Final', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Refresh scores' })).toBeEnabled();
	const final = { ...calls };
	await page.clock.fastForward(2 * hour);
	expect(calls).toEqual(final);
});

test('only polls history while the graph is in view and catches up on return', async ({ page }) => {
	await page.clock.install({ time: start + 20 * hour });
	await page.setViewportSize({ width: 1200, height: 600 });
	const calls = await setup(page);
	await page.goto('/scoreboard');
	const graph = page.getByRole('img', { name: 'Score history' });
	await expect(graph).toBeInViewport();
	await page.getByRole('table').getByRole('row').last().scrollIntoViewIfNeeded();
	await expect(graph).not.toBeInViewport();
	await page.clock.fastForward(61_000);
	await expect.poll(() => calls.rankings).toBe(2);
	expect(calls.graph).toBe(1);
	await graph.scrollIntoViewIfNeeded();
	await expect.poll(() => calls.graph).toBe(2);
});

test('large point totals, badges and unbroken names fit the smallest supported viewports', async ({
	page
}) => {
	const ranked = teams.map((team, i) => ({
		...team,
		score: 2_147_483_647 - i,
		name: team.name.repeat(6)
	}));
	await setup(page, { ranked });
	await page.goto('/scoreboard');
	const table = page.getByRole('table');
	await expect(table.getByRole('link').first()).toBeVisible();
	for (const width of [320, 375, 640, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 800 });
		expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	}
});

const topTen = Array.from({ length: 10 }, (_, i) => ({
	...history[i % history.length],
	team_id: i + 1,
	team_name: 'Contender ' + (i + 1)
}));

test('scrubbing keeps the plot stationary and every marker aligned with the time cursor', async ({
	page
}) => {
	await setup(page, { graph: topTen });
	await page.goto('/scoreboard');
	const slider = page.getByRole('slider', { name: 'Explore score history' });
	const chart = page.getByRole('img', { name: 'Score history' });
	const entries = page.getByRole('button', { name: /^Contender / });
	await expect(entries).toHaveCount(topTen.length);
	const markers = page.getByRole('region', { name: 'Score progression' }).locator('circle[cy]');
	const box = (await slider.boundingBox())!;
	const bounds = (await chart.boundingBox())!;

	for (const fraction of [0.5, 0, 1]) {
		if (fraction === 0.5) await slider.click({ position: { x: box.width / 2, y: box.height / 2 } });
		else await slider.press(fraction === 0 ? 'Home' : 'End');
		const expectedX = box.x + box.width * fraction;
		const xs = await markers.evaluateAll((items) =>
			items.map((item) => {
				const { x, width } = item.getBoundingClientRect();
				return x + width / 2;
			})
		);
		expect(xs).toHaveLength(topTen.length);
		for (const x of xs) expect(Math.abs(x - expectedX)).toBeLessThan(2);
		expect(Math.abs((await chart.boundingBox())!.x - bounds.x)).toBeLessThan(1);
		const instant = (await slider.getAttribute('aria-valuetext'))!.split(', Contender')[0];
		const score = fraction === 1 ? '1,200' : fraction === 0 ? '0' : '600';
		await expect(entries.first()).toHaveAccessibleDescription(
			`${score} points at ${instant}. Select to highlight solves and first bloods.`
		);
	}
});

test('all ten leaders are visible at once on narrow phones, tablets and desktops', async ({
	page
}) => {
	await setup(page, { graph: topTen });
	await page.goto('/scoreboard');
	const entries = page.getByRole('button', { name: /^Contender / });
	await expect(entries).toHaveCount(10);
	for (const width of [320, 375, 640, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await expect(entries.first()).toBeInViewport({ ratio: 1 });
		await expect(entries.last()).toBeInViewport({ ratio: 1 });
	}
});

test('score lines use the measured plot on first display and resize', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await setup(page);
	await page.goto('/scoreboard');
	const plot = page.getByRole('img', { name: 'Score history' });
	const first = plot.locator('path[data-series]').first();
	await expect(first).toHaveAttribute('d', /^M.+H[\d.]+$/);
	const initial = await first.getAttribute('d');
	const lineEndsAtEdge = () =>
		plot.evaluate((el) => {
			const end = Math.round(el.getBoundingClientRect().width) - 10;
			const lines = Array.from(el.querySelectorAll('path[data-series]'));
			return (
				lines.length > 0 &&
				lines.every((line) => Number(line.getAttribute('d')?.split('H').at(-1)) === end)
			);
		});
	await expect.poll(lineEndsAtEdge).toBe(true);
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(first).not.toHaveAttribute('d', initial!);
	await expect.poll(lineEndsAtEdge).toBe(true);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(first).toHaveAttribute('d', initial!);

	const container = page.locator('section[aria-label="Score progression"]');
	await container.evaluate((el) => (el.style.display = 'none'));
	await expect(page.locator('path[data-series][d]')).toHaveCount(0);
	await container.evaluate((el) => el.style.removeProperty('display'));
	await expect(first).toHaveAttribute('d', initial!);
	await expect.poll(lineEndsAtEdge).toBe(true);
});

test('hiding the legend gives the plot its space without moving the standings', async ({
	page
}) => {
	await setup(page, { graph: topTen });
	await page.goto('/scoreboard');
	const panel = page.getByRole('region', { name: 'Score progression' });
	const plot = panel.getByRole('img', { name: 'Score history' });
	const legend = panel.getByRole('complementary');
	const standings = page.getByRole('table', { name: 'Standings' });
	await expect(plot).toBeVisible();
	await expect(standings).toBeVisible();

	for (const [width, height] of [
		[1920, 1046],
		[1024, 720],
		[768, 1024],
		[375, 812]
	]) {
		await page.setViewportSize({ width, height });
		await expect(legend).toBeVisible();
		const frame = await panel.boundingBox();
		const table = await standings.boundingBox();
		const original = await plot.boundingBox();
		const key = await legend.boundingBox();
		expect(key!.y).toBeGreaterThanOrEqual(original!.y + original!.height - 1);
		expect(original!.width).toBeGreaterThan(frame!.width * 0.9);
		await expect(plot.locator('path[data-series]')).toHaveCount(10);
		await expect(plot.locator('linearGradient')).toHaveCount(0);

		await page.getByRole('button', { name: 'Hide legend', expanded: true }).click();
		await expect(legend).toBeHidden();
		expect(await panel.boundingBox()).toEqual(frame);
		expect(await standings.boundingBox()).toEqual(table);
		const expanded = await plot.boundingBox();
		// The legend now sits below a full-width plot at every breakpoint.
		expect(expanded!.width).toBe(original!.width);
		expect(expanded!.height).toBeGreaterThan(original!.height);

		await page.getByRole('button', { name: 'Show legend', expanded: false }).click();
		await expect(legend).toBeVisible();
		expect(await plot.boundingBox()).toEqual(original);
		expect(await standings.boundingBox()).toEqual(table);
	}
});

test('replay skips offscreen frames and catches up to elapsed time on return', async ({ page }) => {
	await page.clock.install();
	await page.setViewportSize({ width: 1200, height: 600 });
	await setup(page);
	await page.goto('/scoreboard');
	const chart = page.getByRole('region', { name: 'Score progression' });
	const slider = page.getByRole('slider');
	await page.getByRole('button', { name: 'Replay', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	await page.getByRole('table').getByRole('row').last().scrollIntoViewIfNeeded();
	await expect(chart).not.toBeInViewport();
	await page.clock.runFor(64);
	const hidden = await slider.inputValue();
	await page.clock.fastForward(7000);
	expect(await slider.inputValue()).toBe(hidden);
	await chart.scrollIntoViewIfNeeded();
	await expect(chart).toBeInViewport();
	// Seven seconds of an 18-second replay cover over nine hours of this 24-hour event.
	await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(9 * hour);
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	await page.clock.fastForward(20_000);
	await expect(page.getByRole('button', { name: 'Replay', exact: true })).toBeVisible();
});

test('a complete replay returns to the latest score', async ({ page }) => {
	await page.clock.install();
	await setup(page);
	await page.goto('/scoreboard');
	const replay = page.getByRole('button', { name: 'Replay', exact: true });
	await replay.click();
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	await page.clock.fastForward(20_000);
	await expect(replay).toBeVisible();
	await expect(page.getByRole('button', { name: 'Byte Club' })).toHaveAccessibleDescription(
		/^1,200 points/
	);
});

test.describe('touch controls', () => {
	test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
	test('a tap locks a historical instant until the player returns to latest', async ({ page }) => {
		await setup(page);
		await page.goto('/scoreboard');
		const slider = page.getByRole('slider');
		const box = await slider.boundingBox();
		await slider.tap({ position: { x: box!.width / 2, y: box!.height / 2 } });
		const entry = page.getByRole('button', { name: 'Chronos' });
		await expect(entry).toHaveAccessibleDescription(/^600 points/);
		await entry.tap();
		await expect(page.getByRole('heading', { name: 'Chronos' })).toBeVisible();
		await page.getByRole('button', { name: 'Return to latest scores' }).tap();
		await expect(entry).toHaveAccessibleDescription(/^900 points/);
	});
});

test('a compact heading leads directly into the graph with medals only in the standings', async ({
	page
}) => {
	await setup(page);
	await page.goto('/scoreboard');
	const header = page
		.locator('main header')
		.filter({ has: page.getByRole('heading', { name: 'Scoreboard', exact: true }) });
	await expect(page.getByRole('table').locator('[data-medal]')).toHaveCount(3);
	await expect(page.getByRole('list', { name: 'Podium' })).toHaveCount(0);
	await expect(header.locator('img, [data-medal], #rome-sun')).toHaveCount(0);
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 800 });
		await expect(header).toBeVisible();
		expect((await header.boundingBox())!.height).toBeLessThan(72);
		await expect(page.getByRole('img', { name: 'Score history' })).toBeInViewport({ ratio: 1 });
	}
});

test('a single team remains linked when no graph data is available', async ({ page }) => {
	await setup(page, { ranked: teams.slice(0, 1), graph: [] });
	await page.route('**/api/scoreboard?*', (route) =>
		route.fulfill({ json: { total: 1, teams: teams.slice(0, 1) } })
	);
	await page.goto('/scoreboard');
	const standings = page.getByRole('table', { name: 'Standings' });
	await expect(standings.getByRole('link')).toHaveCount(1);
	await expect(standings.getByRole('link')).toHaveAttribute('href', '/team/8');
	await expect(page.getByText('No score history yet')).toBeVisible();
});

test('an unscheduled graph fits all solves and can switch back to the full elapsed timeline', async ({
	page
}) => {
	await page.clock.install({ time: start + 24 * 10 * hour });
	await setup(page);
	await page.route('**/api/info', (route) => route.fulfill({ json: { user_mode: false } }));
	await page.goto('/scoreboard');
	const slider = page.getByRole('slider', { name: 'Explore score history' });
	const fit = page.getByRole('button', { name: 'Fit', exact: true });
	await expect(fit).toHaveAttribute('aria-pressed', 'true');
	const span = Number(await slider.getAttribute('max'));
	const times = history.flatMap((entry) =>
		entry.submissions.map((solve) => Date.parse(solve.timestamp))
	);
	const active = Math.max(...times) - Math.min(...times);
	expect(span).toBeGreaterThanOrEqual(active);
	expect(span).toBeLessThan(active + hour);
	await expect(page.getByRole('button', { name: 'Chronos' })).toHaveAccessibleDescription(
		/^900 points/
	);
	const team = page.getByRole('button', { name: 'Byte Club' });
	await expect(team).toHaveAccessibleDescription(/^1,200 points/);
	await page.getByRole('button', { name: 'All', exact: true }).click();
	expect(Number(await slider.getAttribute('max'))).toBeGreaterThan(238 * hour);
	await page.getByRole('button', { name: '1h', exact: true }).click();
	await expect(slider).toHaveAttribute('max', String(hour));
	await fit.click();
	await expect(slider).toHaveAttribute('max', String(span));
	await slider.press('Home');
	await expect(team).toHaveAccessibleDescription(/^100 points/);
	await slider.press('End');
	await expect(team).toHaveAccessibleDescription(/^1,200 points/);
});

test('standings avatars share shadows and keep separate gradients across pages', async ({
	page
}) => {
	await setup(page);
	await page.goto('/scoreboard');
	const table = page.getByRole('table', { name: 'Standings' });
	const avatars = table.locator('tbody svg[viewBox="0 0 100 100"]');
	async function effects(count: number) {
		await expect(avatars).toHaveCount(count);
		return avatars.evaluateAll((items) => {
			const masks = new Set<string>();
			const shadows = new Set<string>();
			const gradients = new Set<string>();
			function resolve(node: Element, attribute: string) {
				const id = node.getAttribute(attribute)!.slice(5, -1);
				const effect = document.getElementById(id);
				if (!effect || effect.namespaceURI !== 'http://www.w3.org/2000/svg')
					throw new Error('Unresolved avatar effect ' + id);
				return effect;
			}
			for (const svg of items) {
				masks.add(resolve(svg.querySelector('g[mask]')!, 'mask').id);
				for (const layer of svg.querySelectorAll('g[filter]')) {
					if (getComputedStyle(layer).pointerEvents !== 'none')
						throw new Error('Filtered artwork inherited the page pointer lock');
					const shadow = resolve(layer, 'filter');
					if (shadow.querySelectorAll('feDropShadow').length !== 2)
						throw new Error('Missing layer shadows');
					shadows.add(shadow.id);
					gradients.add(resolve(layer.firstElementChild!, 'fill').id);
				}
			}
			return { masks: masks.size, shadows: shadows.size, gradients: gradients.size };
		});
	}
	await expect(effects(20)).resolves.toEqual({ masks: 1, shadows: 1, gradients: 60 });
	await page.getByRole('button', { name: 'Page 2', exact: true }).click();
	await expect(table.getByText('Astra')).toBeVisible();
	await expect(effects(1)).resolves.toEqual({ masks: 1, shadows: 1, gradients: 3 });
});

test('navigation releases page filters while the account avatar keeps both shadows', async ({
	page
}) => {
	await setup(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/home');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });
	const avatar = nav.getByRole('button', { name: 'Luna' }).locator('svg[viewBox="0 0 100 100"]');
	await expect(avatar).toBeVisible();
	const original = await avatar.elementHandle();
	const shadow = page.locator('filter[id$="-shadow"]');
	const first = await shadow.elementHandle();
	const origin = await page.evaluate(() => performance.timeOrigin);
	async function checkAvatar() {
		expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
		expect(await avatar.evaluate((node, initial) => node === initial, original)).toBe(true);
		await expect(shadow).toHaveCount(1);
		await expect(shadow.locator('feDropShadow')).toHaveCount(2);
		const reference = 'url(#' + (await shadow.getAttribute('id')) + ')';
		const layers = avatar.locator('g[filter]');
		await expect(layers).toHaveCount(3);
		for (const layer of await layers.all()) {
			await expect(layer).toHaveAttribute('filter', reference);
			await expect(layer).not.toHaveCSS('filter', 'none');
		}
	}
	await checkAvatar();
	await nav.getByRole('button', { name: 'Open navigation' }).click();
	await page.getByRole('dialog').getByRole('link', { name: 'Scoreboard' }).click();
	await expect(page.getByRole('table', { name: 'Standings' })).toBeVisible();
	expect(await first.evaluate((node) => node.isConnected)).toBe(false);
	await checkAvatar();
	const second = await shadow.elementHandle();
	await page.getByRole('button', { name: 'Go to next page' }).click();
	await expect(page.getByRole('table').getByText('Astra')).toBeVisible();
	expect(await second.evaluate((node) => node.isConnected)).toBe(true);
	await nav.locator('a[href="/home"]').click();
	await expect(page).toHaveURL(/\/home$/);
	expect(await second.evaluate((node) => node.isConnected)).toBe(false);
	await checkAvatar();
});
