import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

test('the production theme script is smaller on the wire than its source', () => {
	const compressed = (file: string) => gzipSync(readFileSync(file)).length;
	expect(compressed('build/theme.js')).toBeLessThan(compressed('static/theme.js'));
});

const renderer = JSON.parse(readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8'))[
	'src/lib/utils/markdown.ts'
].file;

test('the app downloads alongside the theme and uses the saved mode from the first render', async ({
	page
}) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.addInitScript(() => {
		localStorage.setItem('mode-watcher-mode', 'dark');
		const observer = new MutationObserver(() => {
			if (!document.getElementById('app-loading')) return;
			sessionStorage.setItem(
				'initial-dark',
				String(document.documentElement.classList.contains('dark'))
			);
			observer.disconnect();
		});
		observer.observe(document, { childList: true, subtree: true });
	});
	let release!: () => void;
	const theme = new Promise<void>((done) => (release = done));
	let requests = 0;
	await page.route('**/theme.js', async (route) => {
		requests++;
		await theme;
		await route.continue();
	});
	await page.route('**/api/info', (route) => route.fulfill({ json: { user_mode: false } }));
	const app = page.waitForRequest('**/_app/immutable/entry/app.*.js');
	try {
		await page.goto('/home', { waitUntil: 'commit' });
		await app;
	} finally {
		release();
	}
	await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
	expect(requests).toBe(1);
	expect(await page.evaluate(() => sessionStorage.getItem('initial-dark'))).toBe('true');
	expect(await page.pageErrors()).toEqual([]);
});

test('a direct board visit warms one authorized read and refreshes normally', async ({ page }) => {
	let release!: () => void;
	const account = new Promise<void>((done) => (release = done));
	let mount!: () => void;
	const board = new Promise<void>((done) => (mount = done));
	// Allow the root layout and error route to load, hold the page module.
	await page.route('**/_app/immutable/nodes/*.js', async (route) => {
		if (!/\/nodes\/[01]\./.test(route.request().url())) await board;
		await route.continue();
	});
	let reads = 0;
	await page.route('**/api/info', async (route) => {
		await account;
		await route.fulfill({ json: { id: 8, role: 'Player', team_id: 17, user_mode: false } });
	});
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			headers: { 'cache-control': 'no-store' },
			json: [{ id: 1, name: 'Board ' + ++reads, category: 'Web', tags: [], points: 100 }]
		})
	);
	try {
		await page.goto('/challenges', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('#app-loading')).toBeAttached();
		expect(reads).toBe(0);
		release();
		await expect.poll(() => reads).toBe(1);
	} finally {
		release();
		mount();
	}
	await expect(page.getByRole('button', { name: 'View details for Board 1' })).toBeVisible();
	expect(reads).toBe(1);
	await page.getByRole('button', { name: 'Refresh challenges' }).click();
	await expect(page.getByRole('button', { name: 'View details for Board 2' })).toBeVisible();
	expect(reads).toBe(2);
	expect(await page.pageErrors()).toEqual([]);
});

for (const key of ['id', 'challenge']) {
	test(`a direct ${key} link starts Markdown before the board mounts`, async ({ page }) => {
		let release!: () => void;
		const board = new Promise<void>((done) => (release = done));
		await page.route('**/_app/immutable/nodes/*.js', async (route) => {
			if (!/\/nodes\/[01]\./.test(route.request().url())) await board;
			await route.continue();
		});
		await page.route('**/api/info', (route) =>
			route.fulfill({ json: { id: 8, role: 'Player', team_id: 17, user_mode: false } })
		);
		let described = false;
		await page.route('**/api/challenges', (route) => {
			described = true;
			return route.fulfill({
				json: [{ id: 42, name: 'Paper', category: 'Web', points: 100, description: '**Planes**' }]
			});
		});
		const reads: boolean[] = [];
		page.on('request', (request) => {
			if (request.url().endsWith(renderer)) reads.push(described);
		});
		try {
			await page.goto('/challenges?' + key + '=42', { waitUntil: 'domcontentloaded' });
			await expect.poll(() => reads).toEqual([true]);
			await expect(page.getByRole('dialog')).toHaveCount(0);
		} finally {
			release();
		}
		await expect(page.getByRole('dialog').locator('strong')).toHaveText('Planes');
		expect(reads).toEqual([true]);
		expect(await page.pageErrors()).toEqual([]);
	});
}

test('opening a card fetches Markdown only for descriptions and keeps a text fallback', async ({
	page
}) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 8, role: 'Player', team_id: 17, user_mode: false } })
	);
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{ id: 1, name: 'Blank', category: 'Web', points: 100 },
				{ id: 2, name: 'Paper', category: 'Web', points: 100, description: '**Planes**' }
			]
		})
	);
	let requests = 0;
	await page.route('**/' + renderer, (route) => {
		requests++;
		return route.abort();
	});
	await page.goto('/challenges');
	const dialog = page.getByRole('dialog');
	await page.getByRole('button', { name: 'View details for Blank' }).click();
	await expect(dialog).toContainText('No description available.');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	expect(requests).toBe(0);
	await page.getByRole('button', { name: 'View details for Paper' }).press('Enter');
	await expect(dialog.locator('.markdown-content')).toHaveText('**Planes**');
	expect(requests).toBe(1);
	await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
	expect(await page.pageErrors()).toEqual([]);
});

test('a player without a team never preloads private challenges', async ({ page }) => {
	const requests: string[] = [];
	await page.route('**/api/**', (route) => {
		requests.push(new URL(route.request().url()).pathname);
		return route.fulfill({ json: { id: 8, role: 'Player', team_id: null, user_mode: false } });
	});
	page.on('request', (request) => {
		if (request.url().endsWith(renderer)) requests.push(renderer);
	});
	await page.goto('/challenges?id=42');
	await expect(page.getByRole('heading', { name: 'Team Required' })).toBeVisible();
	expect(requests).toEqual(['/api/info']);
});

for (const [search, offset, limit] of [
	['', 0, 20],
	['?page=2', 0, 40],
	['?page=3', 40, 20],
	['?page=invalid', 0, 20]
] as const) {
	test(`/scoreboard${search} starts exactly its public reads before the app loads`, async ({
		page
	}) => {
		const ranking = `/api/scoreboard?offset=${offset}&limit=${limit}`;
		const graph = '/api/scoreboard/graph';
		const expected = ['/api/info', ranking, graph];
		if (offset > 0) expected.push('/api/scoreboard?offset=0&limit=1');
		expected.sort();
		const requests: string[] = [];
		let topScore = 100;
		let release!: () => void;
		const modules = new Promise<void>((done) => (release = done));
		await page.route('**/_app/immutable/entry/*.js', async (route) => {
			await modules;
			await route.continue();
		});
		await page.route('**/api/**', (route) => {
			const { pathname, searchParams, search: query } = new URL(route.request().url());
			requests.push(pathname + query);
			if (pathname === '/api/info') return route.fulfill({ json: { user_mode: false } });
			if (pathname === graph) return route.fulfill({ json: [] });
			const start = Number(searchParams.get('offset'));
			const teams = Array.from({ length: Number(searchParams.get('limit')) }, (_, i) => ({
				id: start + i + 1,
				name: 'Team ' + (start + i + 1),
				score: topScore - start - i
			}));
			return route.fulfill({
				headers: { 'cache-control': 'no-store' },
				json: { total: 60, teams }
			});
		});
		try {
			await page.goto('/scoreboard' + search, { waitUntil: 'commit' });
			await expect.poll(() => requests.slice().sort()).toEqual(expected);
		} finally {
			release();
		}
		const first = limit === 40 ? 21 : offset + 1;
		await expect(page.getByRole('link', { name: 'Team ' + first, exact: true })).toBeVisible();
		const refresh = page.getByRole('button', { name: 'Refresh scores' });
		await expect(refresh).toBeEnabled();
		expect(requests.slice().sort()).toEqual(expected);
		if (!search) {
			topScore = 120;
			await refresh.click();
			await expect(page.getByRole('table').getByText('120 pts')).toBeVisible();
			await expect(refresh).toBeEnabled();
			expect(requests.slice().sort()).toEqual([...expected, ranking, graph].sort());
		}
		expect(await page.pageErrors()).toEqual([]);
	});
}

test('a stalled lookup offers retry and the next private navigation uses the recovered account', async ({
	page
}) => {
	await page.clock.install();
	let lookups = 0;
	let release!: () => void;
	const pending = new Promise<void>((done) => (release = done));
	await page.route('**/api/**', async (route) => {
		expect(new URL(route.request().url()).pathname).toBe('/api/info');
		if (++lookups === 1) {
			await pending;
			return route.abort();
		}
		return route.fulfill({ json: { user_mode: false } });
	});

	try {
		await page.goto('/home', { waitUntil: 'domcontentloaded' });
		await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
		expect(lookups).toBe(1);
		await page.clock.fastForward(10_001);
		await expect(page.getByRole('alert')).toContainText('Unable to load event information');
		await page.getByRole('button', { name: 'Retry' }).click();
		const nav = page.getByRole('navigation');
		await expect(nav.getByRole('link', { name: 'Sign in' })).toBeVisible();
		await nav.getByRole('link', { name: 'Challenges' }).click();
		await expect(page).toHaveURL(/\/signIn$/);
		expect(lookups).toBe(2);
	} finally {
		release();
	}
	expect(await page.pageErrors()).toEqual([]);
});

for (const url of ['/home', '/scoreboard']) {
	test(`${url} renders before event info and recovers without reloading the page`, async ({
		page
	}) => {
		const requests: string[] = [];
		let release!: () => void;
		const pending = new Promise<void>((done) => (release = done));
		let lookups = 0;
		await page.route('**/api/**', async (route) => {
			const endpoint = new URL(route.request().url()).pathname;
			requests.push(endpoint);
			switch (endpoint) {
				case '/api/info':
					if (++lookups === 1) {
						await pending;
						return route.fulfill({ status: 503, json: { error: 'Offline' } });
					}
					return route.fulfill({
						json: { id: 8, role: 'Player', name: 'Luna', team_id: 17, user_mode: false }
					});
				case '/api/scoreboard':
					return route.fulfill({
						json: { total: 1, teams: [{ id: 17, name: 'Byte Club', score: 100 }] }
					});
				case '/api/scoreboard/graph':
					return route.fulfill({ json: [] });
				default:
					throw new Error('Unexpected request to ' + endpoint);
			}
		});
		const title = page.getByRole('main').getByRole('heading', { level: 1 });
		const team = page.getByRole('link', { name: /Byte Club/ });
		try {
			await page.goto(url, { waitUntil: 'domcontentloaded' });
			await expect(title).toBeVisible();
			await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
			if (url === '/scoreboard') {
				await expect(page.getByText('Byte Club')).toBeVisible();
				await expect(team).toHaveCount(0);
			}
			expect(lookups).toBe(1);
		} finally {
			release();
		}
		await expect(page.getByText('Unable to load event information')).toBeVisible();
		await expect(title).toBeVisible();
		await page.getByRole('button', { name: 'Retry' }).click();
		await expect(page.getByRole('button', { name: 'Luna' })).toBeVisible();
		await expect(page.getByText('Unable to load event information')).toHaveCount(0);
		expect(lookups).toBe(2);
		if (url === '/scoreboard') {
			await expect(team).toHaveAttribute('href', '/team/17');
			expect(requests.filter((r) => r === '/api/scoreboard')).toHaveLength(1);
		}
		expect(await page.pageErrors()).toEqual([]);
	});
}

for (const routeName of ['home', 'challenges', 'signIn', 'team/join']) {
	test(`${routeName} starts its page module before the app entry completes`, async ({ page }) => {
		// Vite preview renders its own shell. Use the same fallback HTML as a static deployment.
		await page.route('**/' + routeName, (route) =>
			route.fulfill({ path: 'build/index.html', contentType: 'text/html' })
		);
		const modules: string[] = [];
		page.on('request', (request) => {
			const url = new URL(request.url());
			if (url.pathname.startsWith('/_app/immutable/nodes/')) modules.push(url.pathname);
		});
		let release!: () => void;
		const app = new Promise<void>((done) => (release = done));
		await page.route('**/_app/immutable/entry/app.*.js', async (route) => {
			await app;
			await route.continue();
		});
		const reads: string[] = [];
		await page.route('**/api/**', (route) => {
			const endpoint = new URL(route.request().url()).pathname;
			reads.push(endpoint);
			return route.fulfill({
				json:
					endpoint !== '/api/info'
						? []
						: routeName === 'signIn'
							? { user_mode: false }
							: {
									id: 8,
									role: 'Player',
									team_id: routeName === 'team/join' ? null : 1,
									user_mode: false
								}
			});
		});
		try {
			await page.goto('/' + routeName, { waitUntil: 'commit' });
			// Only the requested page. Both root modules are already in the layout chunk.
			await expect.poll(() => new Set(modules).size).toBe(1);
			await expect(page.locator('#app-loading')).toBeAttached();
			// The HTML already preloads the account. The catalog still waits for access.
			await expect.poll(() => reads).toEqual(['/api/info']);
		} finally {
			release();
		}
		if (routeName === 'challenges') {
			await expect(page.getByRole('textbox', { name: 'Search challenges' })).toBeVisible();
			await expect.poll(() => reads).toEqual(['/api/info', '/api/challenges']);
		} else if (routeName === 'team/join') {
			await expect(page.getByLabel('Team name')).toBeVisible();
			const manifest = JSON.parse(
				readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
			) as Record<string, { file: string; name?: string }>;
			const files = await page.evaluate(() =>
				performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname)
			);
			const scripts = Object.values(manifest)
				.filter(({ file }) => files.includes('/' + file))
				.map(({ name }) => name);
			expect(scripts).toContain('team-entry');
			expect(scripts).not.toContain('profile-api');
		} else {
			await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
		}
		expect(modules).toHaveLength(1);
		expect(modules.some((file) => /\/nodes\/[01]\./.test(file))).toBe(false);
		expect(await page.pageErrors()).toEqual([]);
	});
}

for (const [section, endpoint] of [
	['settings/profile', '/api/users/8'],
	['settings/team', '/api/teams/1'],
	['settings/appearance', ''],
	['admin/configs', '/api/configs'],
	['admin/submissions', '/api/submissions']
]) {
	test(`${section} starts its assets before the app and waits for access before reading data`, async ({
		page
	}) => {
		await page.route('**/' + section, (route) =>
			route.fulfill({ path: 'build/index.html', contentType: 'text/html' })
		);
		let release!: () => void;
		const app = new Promise<void>((done) => (release = done));
		await page.route('**/_app/immutable/entry/app.*.js', async (route) => {
			await app;
			await route.continue();
		});
		const modules: string[] = [];
		page.on('request', (request) => {
			const file = new URL(request.url()).pathname;
			if (file.startsWith('/_app/immutable/nodes/')) modules.push(file);
		});
		const reads: string[] = [];
		const account = { id: 8, role: 'Admin', name: 'Luna', team_id: 1, user_mode: false };
		await page.route('**/api/**', (route) => {
			const key = new URL(route.request().url()).pathname;
			reads.push(key);
			if (key === '/api/submissions') return route.fulfill({ json: { total: 0, submissions: [] } });
			const json =
				key === '/api/configs'
					? [{ key: 'scoreboard-top', type: 'int', value: 10 }]
					: key === '/api/teams/1'
						? { id: 1, name: 'Paper Planes', members: [] }
						: account;
			return route.fulfill({ json });
		});
		try {
			await page.goto('/' + section, { waitUntil: 'commit' });
			await expect.poll(() => new Set(modules).size).toBe(2);
			await expect.poll(() => reads).toEqual(['/api/info']);
		} finally {
			release();
		}
		if (section === 'admin/submissions') {
			await expect(page.getByText('No submissions found.')).toBeVisible();
		} else if (section === 'settings/appearance') {
			await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
		} else {
			await expect(
				page.locator(section === 'admin/configs' ? '#scoreboard-top' : '#settings-name')
			).toBeVisible();
		}
		expect(reads).toEqual(endpoint ? ['/api/info', endpoint] : ['/api/info']);
		expect(modules).toHaveLength(2);
		expect(modules.some((file) => /\/nodes\/[01]\./.test(file))).toBe(false);
		expect(await page.pageErrors()).toEqual([]);
	});
}
