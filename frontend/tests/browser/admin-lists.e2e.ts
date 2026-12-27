import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectLayoutFits, settingsStyles } from './admin-appearance';

const admin = { id: 5, team_id: 7, name: 'Luna', role: 'Admin', user_mode: false };
const team = { id: 7, name: 'Paper Lantern Society', country: 'ITA' };
const user = { id: 9, name: 'River', role: 'Player', email: 'river@example.org' };
const activity = {
	team_id: team.id,
	team_name: team.name,
	chall_id: 11,
	chall_name: 'Paper Planes'
};
const instance = {
	...activity,
	docker_id: randomUUID().repeat(2),
	host: 'instance.example.org',
	port: 0,
	conn_type: 'TCP',
	expires_at: null
};
const submission = {
	...activity,
	id: 51,
	user_id: user.id,
	user_name: user.name,
	flag: randomUUID().repeat(5),
	status: 'Correct',
	first_blood: true,
	timestamp: new Date().toISOString()
};

test.beforeEach(async ({ page }) => {
	const responses: Record<string, unknown> = {
		'/info': admin,
		'/configs': [{ key: 'allow-register', name: 'Allow Register', value: 'true', type: 'bool' }],
		'/teams': { total: 1, teams: [team] },
		'/users': { total: 1, users: [user] },
		'/instances': [instance],
		'/submissions': { total: 1, submissions: [submission] }
	};
	await page.route('**/api/**', (route) => {
		const key = new URL(route.request().url()).pathname.slice(4);
		expect(route.request().method()).toBe('GET');
		expect(responses).toHaveProperty(key);
		return route.fulfill({ json: responses[key] });
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

test('each staff directory loads only its own controls', async ({ page }) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { name?: string; file: string }>;
	const names = new Map(Object.values(manifest).map(({ file, name }) => ['/' + file, name]));
	const loaded = new Set<string | undefined>();
	page.on('request', (request) => loaded.add(names.get(new URL(request.url()).pathname)));

	await page.goto('/admin/teams');
	await expect(page.getByAltText('IT flag')).toBeVisible();
	await expect(page.getByTitle('Italy')).toHaveText('ITA');
	expect(loaded.has('country-flag')).toBe(true);
	expect(loaded.has('select')).toBe(false);
	expect(loaded.has('EntryField')).toBe(false);
	loaded.clear();
	await page.goto('/admin/users');
	await expect(page.getByLabel('Role for ' + user.name)).toBeVisible();
	expect(loaded.has('select')).toBe(true);
	expect(loaded.has('EntryField')).toBe(true);
	expect(loaded.has('country-flag')).toBe(false);
});

test('the first role menu opens from the keyboard, restores focus and accepts a change', async ({
	page
}) => {
	const updates: unknown[] = [];
	await page.route('**/api/users/role', (route) => {
		expect(route.request().method()).toBe('PATCH');
		updates.push(route.request().postDataJSON());
		return route.fulfill({ json: {} });
	});
	await page.goto('/admin/users');
	const role = page.getByLabel('Role for ' + user.name);
	await role.press('Enter');
	await expect(page.getByRole('option', { name: 'Author' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('listbox')).toHaveCount(0);
	await expect(role).toBeFocused();
	expect(updates).toEqual([]);
	await role.press('Enter');
	const author = page.getByRole('option', { name: 'Author' });
	await expect(author).toBeVisible();
	await page.keyboard.press('ArrowDown');
	await expect(author).toHaveAttribute('data-highlighted', '');
	await page.keyboard.press('Enter');
	await expect(role).toHaveText('Author');
	expect(updates).toEqual([{ user_id: user.id, new_role: 'Author' }]);
});

test('role menus can be revisited after focus moves to another user', async ({ page }) => {
	const users = [user, { ...user, id: user.id + 1, name: 'Sage', role: 'Author' }];
	await page.route('**/api/users?**', (route) => route.fulfill({ json: { users, total: 2 } }));
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/admin/users');

	for (const row of [users[0], users[1], users[0]]) {
		const trigger = page.getByLabel('Role for ' + row.name);
		await trigger.focus();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await trigger.press('Enter');
		await expect(page.getByRole('option', { selected: true })).toHaveText(row.role);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('listbox')).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(trigger).not.toBeFocused();
	}
});

test('blocks player access to staff pages and hides teams in solo mode', async ({ page }) => {
	let solo = false;
	const requests: string[] = [];
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		if (endpoint === '/api/info') {
			return route.fulfill({
				json: { ...admin, role: solo ? 'Admin' : 'Player', user_mode: solo }
			});
		}
		requests.push(endpoint);
		return route.fallback();
	});
	for (const section of ['users', 'teams', 'instances', 'submissions', 'challenges/1/edit']) {
		await page.goto('/admin/' + section);
		await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	}
	solo = true;
	await page.goto('/admin/teams');
	await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	expect(requests).toEqual([]);
});

test('out-of-range profile and editor links show a missing page without loading records', async ({
	page
}) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		const endpoint = new URL(request.url()).pathname;
		if (endpoint.startsWith('/api/') && endpoint !== '/api/info') requests.push(endpoint);
	});
	for (const url of [
		'/account/2147483648',
		'/team/2147483648',
		'/admin/challenges/2147483648/edit',
		'/admin/challenges/1e2/edit'
	]) {
		await page.goto(url);
		await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	}
	expect(requests).toEqual([]);
});

test('authors can search both directories and inspect activity without admin actions', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 780 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	await page.route('**/api/users?**', (route) =>
		route.fulfill({ json: { total: 1, users: [{ id: user.id, name: user.name }] } })
	);
	for (const section of ['users', 'teams']) {
		const match =
			section === 'users' ? { ...user, name: 'Moonlight' } : { ...team, name: 'Moon Club' };
		await page.route('**/api/' + section + '/search?**', (route) => {
			expect(route.request().method()).toBe('GET');
			expect(new URL(route.request().url()).searchParams.get('name')).toBe('Moon');
			return route.fulfill({ json: [match] });
		});
		await page.goto('/admin/' + section);
		const rows = page.locator('tbody');
		await expect(rows).toContainText(section === 'users' ? user.name : team.name);
		if (section === 'users') {
			await expect(rows.locator('td')).toHaveCount(3);
			await expect(rows).not.toContainText('N/A');
			await expectLayoutFits(page);
		}
		const search = page.getByRole('searchbox');
		await search.fill('Moon');
		await search.press('Enter');
		await expect(rows).toContainText(match.name);
		if (section === 'users') await expect(rows.getByText('Player')).toBeVisible();
		await expect(rows.getByRole('link', { name: 'Profile' })).toBeVisible();
		await expect(rows.getByRole('button', { name: 'Reset' })).toHaveCount(0);
		await expect(rows.getByLabel(/Role for/)).toHaveCount(0);
		await expectLayoutFits(page);
	}
	for (const section of ['instances', 'submissions']) {
		await page.goto('/admin/' + section);
		const rows = page.locator('tbody');
		await expect(rows).toContainText(team.name);
		await expect(rows.getByRole('button', { name: /Stop instance|Delete submission/ })).toHaveCount(
			0
		);
		await rows.getByRole('button', { name: /Expand/ }).click();
		await expect(rows).toContainText(
			section === 'instances' ? instance.docker_id : submission.flag
		);
		await expectLayoutFits(page);
	}
	await page.goto('/admin/configs');
	await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('only admins see the role column on the team-mode public user directory', async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 900 });
	const author = { ...admin, id: 8, name: 'Aster', role: 'Author' };
	let viewer = author;
	await page.route('**/api/info', (route) => route.fulfill({ json: viewer }));
	await page.route('**/api/users?**', (route) =>
		route.fulfill({
			json:
				viewer === admin
					? { total: 3, users: [user, author, admin] }
					: { total: 1, users: [{ id: user.id, name: user.name }] }
		})
	);
	await page.goto('/users');
	const rows = page.locator('tbody');
	await expect(rows.getByRole('link', { name: user.name })).toHaveAttribute('href', '/account/9');
	const role = page.getByRole('columnheader', { name: 'Role' });
	await expect(role).toHaveCount(0);
	await expect(rows.locator('td')).toHaveCount(3);
	await expect(rows.getByText('Player', { exact: true })).toHaveCount(0);
	viewer = admin;
	await page.reload();
	await expect(role).toBeVisible();
	await expect(rows.getByText('Author', { exact: true })).toBeVisible();
	await expect(rows.getByRole('link', { name: author.name })).toHaveAttribute('href', '/account/8');
	await expect(rows.getByRole('link', { name: admin.name })).toHaveAttribute('href', '/account/5');
});

test('authors still see the roles returned by the solo team directory', async ({ page }) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { ...admin, role: 'Author', user_mode: true } })
	);
	await page.route('**/api/teams?**', (route) =>
		route.fulfill({ json: { total: 1, teams: [{ ...team, role: 'Author' }] } })
	);
	await page.goto('/users');
	const rows = page.locator('tbody');
	await expect(rows.getByText('Author', { exact: true })).toBeVisible();
	await expect(rows.getByRole('link', { name: team.name })).toHaveAttribute('href', '/account/7');
});

test('admin lists match the configuration colors, heading, preview and panels in both themes', async ({
	page
}) => {
	for (const width of [320, 390, 840, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ colorScheme: width === 320 || width === 1440 ? 'dark' : 'light' });
		await page.goto('/admin/configs');
		await expect(page.getByText('Registration open')).toBeVisible();
		const expected = await settingsStyles(page);
		for (const section of ['users', 'teams', 'instances', 'submissions']) {
			await page.goto('/admin/' + section);
			await expect(page.locator('tbody')).toContainText(
				section === 'users' ? user.name : team.name
			);
			expect(await settingsStyles(page)).toEqual(expected);
			await expectLayoutFits(page);
			if (section === 'submissions' || section === 'instances') {
				await page
					.getByRole('button', {
						name: section === 'submissions' ? 'Expand flag' : 'Expand Docker ID'
					})
					.click();
				expect(
					await page
						.locator('tbody code')
						.first()
						.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
				).toBe(true);
				await expectLayoutFits(page);
			} else {
				const input = page.getByRole('searchbox');
				await expect(input).toBeVisible();
				expect(
					await input.evaluate((element: HTMLInputElement) => {
						const style = getComputedStyle(element);
						const ctx = document.createElement('canvas').getContext('2d')!;
						ctx.font = style.font;
						return (
							ctx.measureText(element.placeholder).width <=
							element.getBoundingClientRect().width -
								parseFloat(style.paddingLeft) -
								parseFloat(style.paddingRight) -
								parseFloat(style.borderLeftWidth) -
								parseFloat(style.borderRightWidth)
						);
					})
				).toBe(true);
			}
		}
	}
});

test('team search restores the current page and closes the join password after a reset', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const password = randomUUID();
	const updates: unknown[] = [];
	let finishReset!: () => void;
	const response = new Promise<void>((resolve) => (finishReset = resolve));
	await page.route('**/api/teams?**', (route) => {
		const offset = new URL(route.request().url()).searchParams.get('offset');
		return route.fulfill({
			json: { total: 21, teams: offset === '20' ? [team] : [{ id: 1, name: 'Byte Club' }] }
		});
	});
	await page.route('**/api/teams/search?**', (route) => {
		expect(new URL(route.request().url()).searchParams.get('email')).toBe(user.email);
		const match = { ...team, name: 'Team Moon', id: 22 };
		return route.fulfill({ json: [match, match] });
	});
	await page.route('**/api/teams/password', async (route) => {
		updates.push(route.request().postDataJSON());
		await response;
		return route.fulfill({ json: { new_password: password } });
	});
	await page.goto('/admin/teams');
	await page.getByRole('button', { name: 'Go to next page' }).click();
	await expect(page.getByText(team.name)).toBeVisible();
	await page.getByRole('button', { name: 'Email', exact: true }).click();
	const query = page.getByRole('searchbox', { name: 'Search teams by email' });
	await query.fill(user.email);
	await query.press('Enter');
	await expect(page.getByText('Team Moon')).toBeVisible();
	await expect(page.getByText('1 team', { exact: true })).toBeVisible();
	await expect(page.getByText('Page 2 of 2')).toHaveCount(0);
	const reset = page.getByRole('button', { name: 'Reset', exact: true });
	await reset.click();
	const dialog = page.getByRole('dialog');
	const generate = dialog.getByRole('button', { name: 'Generate password' });
	await generate.click();
	await expect(generate).toBeDisabled();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeVisible();
	finishReset();
	await expect(dialog.getByText(password)).toBeVisible();
	expect(updates).toEqual([{ team_id: 22 }]);
	await expectLayoutFits(page);
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(page.getByText(password)).toHaveCount(0);
	await expect(reset).toBeFocused();
	await page.getByRole('button', { name: 'Clear search' }).click();
	await expect(page.getByText('Page 2 of 2')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Profile', exact: true })).toHaveAttribute(
		'href',
		'/team/7'
	);
	await expectLayoutFits(page);
});

test('solo account actions use the search result user ID and preserve the public profile link', async ({
	page
}) => {
	const changes: unknown[] = [];
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { ...admin, user_mode: true } })
	);
	await page.route('**/api/teams/search?**', (route) =>
		route.fulfill({ json: [{ ...team, user_id: user.id, role: 'Player' }] })
	);
	await page.route('**/api/users/{password,role}', (route) => {
		changes.push(route.request().postDataJSON());
		return route.fulfill({ json: {} });
	});
	await page.goto('/admin/users');
	const role = page.getByLabel('Role for ' + team.name);
	await expect(role).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Reset' })).toHaveCount(0);
	const query = page.getByRole('searchbox');
	await query.fill(team.name);
	await query.press('Enter');
	await expect(role).toBeEnabled();
	await expect(page.getByRole('link', { name: 'Profile', exact: true })).toHaveAttribute(
		'href',
		'/account/7'
	);
	await role.click();
	await page.getByRole('option', { name: 'Author' }).click();
	await expect(role).toHaveText('Author');
	const reset = page.getByRole('button', { name: 'Reset', exact: true });
	await reset.click();
	const password = randomUUID();
	await page.getByLabel('New password', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Update password' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(changes).toEqual([
		{ user_id: user.id, new_role: 'Author' },
		{ user_id: user.id, new_password: password }
	]);
	await query.press('Escape');
	await expect(role).toHaveText('Author');
	await expect(role).toBeDisabled();
});

test('instance stops and submission deletions require explicit confirmation', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const changes: unknown[] = [];
	await page.route('**/api/instances', (route) => {
		if (route.request().method() === 'DELETE') {
			changes.push(route.request().postDataJSON());
			return route.fulfill({ status: 204 });
		}
		return route.fulfill({ json: changes.length ? [] : [instance] });
	});
	await page.route('**/api/submissions**', (route) => {
		if (route.request().method() === 'DELETE') {
			changes.push(route.request().postDataJSON());
			return route.fulfill({ status: 204 });
		}
		const offset = new URL(route.request().url()).searchParams.get('offset');
		const rows =
			offset === '50' ? (changes.length === 2 ? [] : [submission]) : [{ ...submission, id: 1 }];
		return route.fulfill({ json: { total: changes.length === 2 ? 50 : 51, submissions: rows } });
	});
	await page.goto('/admin/instances');
	await expect(page.getByText('ncat --ssl instance.example.org 443')).toBeVisible();
	const stop = page.getByRole('button', { name: /Stop instance for/ });
	const dialog = page.getByRole('dialog');
	await stop.click();
	await expect(dialog).toContainText(team.name);
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	expect(changes).toEqual([]);
	await stop.click();
	await dialog.getByRole('button', { name: 'Stop instance' }).click();
	await expect(page.getByText('No active instances found.')).toBeVisible();
	expect(changes).toEqual([{ team_id: team.id, chall_id: activity.chall_id }]);
	await page.goto('/admin/submissions');
	await page.getByRole('button', { name: 'Go to next page' }).click();
	await page.getByRole('button', { name: 'Delete submission 51' }).click();
	await expect(dialog).toContainText('#51');
	expect(changes).toHaveLength(1);
	await dialog.getByRole('button', { name: 'Delete submission' }).click();
	await expect(
		page.getByRole('button', { name: 'Delete submission 1', exact: true })
	).toBeVisible();
	expect(changes[1]).toEqual({ sub_id: 51 });
	await expect(page.getByRole('button', { name: 'Go to next page' })).toHaveCount(0);
});

test('table actions keep keyboard access, expansion and profile link semantics', async ({
	page
}) => {
	for (const section of ['users', 'teams']) {
		await page.goto('/admin/' + section);
		const row = page.locator('tbody tr').first();
		const link = row.getByRole('link', { name: 'Profile' });
		await expect(link).toHaveAttribute('href', section === 'users' ? '/account/9' : '/team/7');
		await expect(link).toHaveAttribute('target', '_blank');
		await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
		await expect(link).toHaveAttribute('data-slot', 'button');
		const reset = row.getByRole('button', { name: 'Reset' });
		await expect(reset).toHaveAttribute('type', 'button');
		await reset.focus();
		await page.keyboard.press('Tab');
		await expect(link).toBeFocused();
	}

	for (const section of ['instances', 'submissions']) {
		await page.goto('/admin/' + section);
		const row = page.locator('tbody tr').first();
		const expand = row.getByRole('button', { name: /^Expand/ });
		await expect(expand).toHaveAttribute('aria-expanded', 'false');
		await expect(expand).toHaveAttribute('type', 'button');
		await expand.press('Enter');
		const collapse = row.getByRole('button', { name: /^Collapse/ });
		await expect(collapse).toBeFocused();
		await expect(collapse).toHaveAttribute('aria-expanded', 'true');
		await collapse.press('Space');
		await expect(expand).toBeFocused();
		await expect(expand).toHaveAttribute('aria-expanded', 'false');
	}
});

test('activity links keep player and team IDs distinct in solo and team mode', async ({ page }) => {
	for (const solo of [false, true]) {
		await page.route('**/api/info', (route) =>
			route.fulfill({ json: { ...admin, user_mode: solo } })
		);
		for (const section of ['instances', 'submissions']) {
			await page.goto('/admin/' + section);
			const row = page.locator('tbody tr').first();
			await expect(row.getByRole('link', { name: team.name })).toHaveAttribute(
				'href',
				solo ? '/account/7' : '/team/7'
			);
			await expect(row.getByRole('link', { name: activity.chall_name })).toHaveAttribute(
				'href',
				'/challenges?id=11'
			);
			if (section === 'instances') {
				await expect(row).toContainText('#11');
				await expect(row).toContainText('#7');
			} else if (solo) {
				await expect(row.getByRole('link', { name: user.name })).toHaveCount(0);
			} else {
				await expect(row.getByRole('link', { name: user.name })).toHaveAttribute(
					'href',
					'/account/9'
				);
			}
		}
	}
});

test('missing activity names or IDs stay plain text', async ({ page }) => {
	await page.route('**/api/instances', (route) =>
		route.fulfill({ json: [{ ...instance, team_id: undefined, chall_name: '' }] })
	);
	await page.goto('/admin/instances');
	const row = page.locator('tbody tr').first();
	await expect(row).toContainText(team.name);
	await expect(row).toContainText('N/A');
	await expect(row).toContainText('#11');
	await expect(row.getByRole('link')).toHaveCount(0);
});
