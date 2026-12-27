import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const player = {
	id: 5,
	name: 'Luna',
	email: 'luna@example.org',
	country: 'ITA',
	role: 'User',
	team_id: 17,
	user_mode: false
};
const team = {
	id: 17,
	name: 'Paper Lantern Society',
	country: 'ITA',
	members: [player, { id: 6, name: 'Sofia' }],
	tags: ['student']
};

test.beforeEach(async ({ page }) => {
	await page.route('**/api/**', (route) => {
		const url = new URL(route.request().url());
		expect(route.request().method()).toBe('GET');
		switch (url.pathname) {
			case '/api/info':
			case '/api/users/5':
				return route.fulfill({ json: player });
			case '/api/teams/17':
				return route.fulfill({ json: team });
			default:
				throw new Error('Unexpected request to ' + url.pathname);
		}
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

async function fits(page: Page) {
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth
		)
	).toBe(true);
	const controls = page.locator('main :is(a, input, button):visible');
	expect(
		await controls.evaluateAll((elements) =>
			elements.every((el) => {
				const rect = el.getBoundingClientRect();
				return rect.left >= 0 && rect.right <= document.documentElement.clientWidth + 1;
			})
		)
	).toBe(true);
}

test('settings reserve fields and keep password and invite actions in place during loading', async ({
	page
}) => {
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 812 });
		const animate = width === 390;
		await page.emulateMedia({
			colorScheme: width === 768 || width === 390 ? 'light' : 'dark',
			reducedMotion: animate ? 'no-preference' : 'reduce'
		});
		for (const isTeam of [false, true]) {
			let release!: () => void;
			const pending = new Promise<void>((resolve) => (release = resolve));
			const details = isTeam ? team : player;
			await page.route(
				isTeam ? '**/api/teams/17' : '**/api/users/5',
				async (route) => {
					await pending;
					await route.fulfill({
						json: { ...details, name: width === 768 ? details.name.repeat(8) : details.name }
					});
				},
				{ times: 1 }
			);
			await page.goto(isTeam ? '/settings/team' : '/settings/profile');
			const main = page.getByRole('main');
			const status = main.getByRole('status', {
				name: isTeam ? 'Loading team details' : 'Loading profile details'
			});
			await expect(status).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			const animation = await status
				.locator('[data-slot=skeleton]')
				.first()
				.evaluate((el) => getComputedStyle(el, '::after').animationName);
			expect(animation).toBe(animate ? 'shimmer' : 'none');
			const actions = main.getByRole('form', { name: 'Security' });
			await expect(actions.locator('input').first()).toBeEnabled();
			const invite = main.getByRole('button', { name: 'Copy invite link' });
			if (isTeam) await expect(invite).toBeInViewport({ ratio: 1 });
			const geometry = () =>
				Promise.all([
					main.getByRole('navigation', { name: 'Settings' }).boundingBox(),
					main.getByRole('form').first().boundingBox(),
					main.getByRole('button', { name: 'Save changes' }).boundingBox(),
					actions.boundingBox(),
					isTeam ? invite.boundingBox() : null
				]);
			const before = await geometry();
			release();
			await expect(main.getByLabel(isTeam ? 'Team name' : 'Display name')).toBeVisible();
			await expect(main.locator('[data-slot=skeleton]')).toHaveCount(0);
			expect(await geometry()).toEqual(before);
			await fits(page);
		}
	}
});

for (const section of ['profile', 'team']) {
	test(`the ${section} nationality label opens the picker without loading form primitives up front`, async ({
		page
	}) => {
		const manifest: Record<string, { name?: string; file: string }> = JSON.parse(
			readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
		);
		const assets = new Set(
			Object.values(manifest)
				.filter(
					({ name }) =>
						name && ['fields', 'bits-core', 'entry-forms', 'profile', 'pagination'].includes(name)
				)
				.map(({ file }) => '/' + file)
		);
		const requests: string[] = [];
		page.on('request', (request) => {
			const file = new URL(request.url()).pathname;
			if (assets.has(file)) requests.push(file);
		});
		await page.goto('/settings/' + section);
		const picker = page.getByRole('combobox', { name: 'Nationality' });
		await expect(picker).toBeVisible();
		expect(requests).toEqual([]);
		await page.locator('label[for="settings-country"]').click();
		await expect(page.getByRole('textbox', { name: 'Search countries' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(picker).toBeFocused();
	});
}

test('the account menu opens the profile form directly and Back returns home', async ({ page }) => {
	await page.goto('/home');
	await page.getByRole('button', { name: player.name, exact: true }).press('ArrowDown');
	await expect(page.getByRole('menuitem', { name: 'View profile' })).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/settings\/profile$/);
	await expect(page.getByLabel('Display name')).toHaveValue(player.name);
	await page.goBack();
	await expect(page).toHaveURL(/\/home$/);
});

test('an initial profile error stays visible until the user retries', async ({ page }) => {
	let reads = 0;
	await page.route('**/api/users/5', (route) => {
		reads++;
		return reads === 1
			? route.fulfill({ status: 403, json: { message: 'Profile temporarily unavailable' } })
			: route.fulfill({ json: player });
	});
	await page.goto('/settings/profile');
	const form = page.getByRole('form', { name: 'Profile details' });
	await expect(form.getByRole('alert')).toContainText('Profile temporarily unavailable');
	expect(reads).toBe(1);
	await form.getByRole('button', { name: 'Try again' }).click();
	await expect(form.getByLabel('Display name')).toHaveValue(player.name);
	expect(reads).toBe(2);
});

test('team reads are skipped for solo players and players without a team', async ({ page }) => {
	const reads: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.pathname.startsWith('/api/')) reads.push(url.pathname);
	});
	for (const [info, text] of [
		[{ ...player, user_mode: true }, 'Page not found'],
		[{ ...player, team_id: null }, 'Find your team']
	] as const) {
		await page.route('**/api/info', (route) => route.fulfill({ json: info }), { times: 1 });
		await page.goto('/settings/team');
		await expect(page.getByRole('heading', { name: text })).toBeVisible();
	}
	expect(reads).toEqual(['/api/info', '/api/info']);
});

test('account settings preview and discard edits, then save the selected country and name together', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 740 });
	let current = { ...player };
	await page.route('**/api/info', (route) => route.fulfill({ json: current }));
	await page.route('**/api/users/5', (route) => route.fulfill({ json: current }));
	await page.route('**/api/users', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ id: 5, name: 'Aurora', country: 'JPN' });
		current = { ...current, name: 'Aurora', country: 'JPN' };
		return route.fulfill({ json: { success: true } });
	});
	await page.goto('/settings');
	await expect(page).toHaveURL(/\/settings\/profile$/);
	const main = page.getByRole('main');
	const name = main.getByLabel('Display name');
	const country = main.getByRole('combobox', { name: 'Nationality' });
	const save = main.getByRole('button', { name: 'Save changes' });
	await expect(name).toHaveValue(player.name);
	await expect(country).toContainText('Italy');
	await expect(save).toBeDisabled();
	await name.fill('Nova');
	await expect(main.getByText('Nova', { exact: true })).toBeVisible();
	await country.click();
	await page.getByRole('option', { name: 'No nationality' }).click();
	await expect(country).toContainText('No nationality');
	await main.getByRole('button', { name: 'Discard' }).click();
	await expect(country).toContainText('Italy');
	await expect(name).toHaveValue(player.name);
	await name.fill('  Aurora  ');
	await country.click();
	await page.getByRole('textbox', { name: 'Search countries' }).fill('jpn');
	await page.getByRole('option', { name: /Japan/ }).click();
	await expect(country).toBeFocused();
	await save.click();
	await expect(name).toHaveValue('Aurora');
	await expect(country).toContainText('Japan');
	await expect(save).toBeDisabled();
	await main.getByRole('link', { name: 'View profile' }).click();
	await expect(main.getByRole('heading', { name: 'Aurora' })).toBeVisible();
	await expect(main.getByText('Japan', { exact: true })).toBeVisible();
	await fits(page);
	await main.getByRole('link', { name: 'Change password' }).click();
	await expect(main.getByRole('form', { name: 'Security' })).toBeInViewport({ ratio: 1 });
	await page.keyboard.press('Tab');
	await expect(main.getByLabel('New password', { exact: true })).toBeFocused();
});

test('team settings fit on a small phone and keep invites, team edits and passwords independent', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const token = randomUUID() + '+/=';
	let copies = 0;
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			value: {
				writeText: async (value: string) => {
					document.body.dataset.copied = value;
				}
			}
		});
	});
	await page.route('**/api/teams/join', (route) => {
		expect(route.request().method()).toBe('GET');
		copies++;
		return route.fulfill({ json: { token } });
	});
	const password = ' ' + randomUUID() + ' ';
	let updates = 0;
	await page.route('**/api/teams/password', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ team_id: team.id, new_password: password });
		updates++;
		return route.fulfill({ json: { success: true } });
	});
	let current = { ...team };
	await page.route('**/api/teams/17', (route) => route.fulfill({ json: current }));
	await page.route('**/api/teams', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({
			id: team.id,
			name: 'Daybreak',
			country: team.country,
			tags: team.tags
		});
		current = { ...current, name: 'Daybreak' };
		return route.fulfill({ json: { success: true } });
	});
	await page.goto('/settings/team');
	const main = page.getByRole('main');
	await expect(main.getByText('2 members')).toBeVisible();
	expect(copies).toBe(0);
	const invite = main.getByRole('button', { name: 'Copy invite link' });
	await expect(invite).toBeInViewport({ ratio: 1 });
	await invite.click();
	await expect(main.getByRole('button', { name: 'Copied!' })).toBeVisible();
	await expect(page.locator('body')).toHaveAttribute(
		'data-copied',
		new URL('/join?token=' + encodeURIComponent(token), page.url()).href
	);
	expect(copies).toBe(1);
	const name = main.getByLabel('Team name');
	await name.fill('  Daybreak  ');
	const passwordForm = main.getByRole('form', { name: 'Security' });
	const first = passwordForm.getByLabel('New team password', { exact: true });
	const second = passwordForm.getByLabel('Confirm new password', { exact: true });
	const submit = passwordForm.getByRole('button', { name: 'Update team password' });
	const height = () => passwordForm.evaluate((el) => el.getBoundingClientRect().height);
	const before = await height();
	await first.fill(password);
	await second.fill(password.trim());
	await expect(submit).toBeDisabled();
	await second.fill(password);
	await expect(passwordForm.getByText('Matches')).toBeVisible();
	expect(await height()).toBe(before);
	await fits(page);
	await submit.click();
	await expect(first).toHaveValue('');
	await expect(second).toHaveValue('');
	expect(updates).toBe(1);
	await expect(name).toHaveValue('  Daybreak  ');
	await main.getByRole('button', { name: 'Save changes' }).click();
	await expect(name).toHaveValue('Daybreak');
	await main.getByRole('link', { name: 'View team' }).click();
	await expect(main.getByRole('heading', { name: 'Daybreak' })).toBeVisible();
});

test('settings handle individual competition IDs and hide the team section', async ({ page }) => {
	const solo = { ...player, user_mode: true };
	await page.route('**/api/info', (route) => route.fulfill({ json: solo }));
	await page.route('**/api/teams/17', (route) =>
		route.fulfill({ json: { ...solo, id: solo.team_id } })
	);
	const password = randomUUID();
	let calls = 0;
	await page.route('**/api/users/password', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ user_id: solo.id, new_password: password });
		calls++;
		return route.fulfill({ json: { success: true } });
	});
	await page.goto('/settings/profile');
	const main = page.getByRole('main');
	const nav = main.getByRole('navigation', { name: 'Settings' });
	await expect(nav.getByRole('link')).toHaveCount(2);
	await expect(nav.getByRole('link', { name: 'Team' })).toHaveCount(0);
	await expect(main.getByLabel('Display name')).toHaveValue(player.name);
	const first = main.getByLabel('New password', { exact: true });
	const second = main.getByLabel('Confirm password', { exact: true });
	await first.fill(password);
	await second.fill(password);
	await main.getByRole('button', { name: 'Show new password' }).click();
	await expect(first).toHaveAttribute('type', 'text');
	await main.getByRole('button', { name: 'Clear', exact: true }).click();
	await expect(first).toHaveAttribute('type', 'password');
	await expect(second).toHaveValue('');
	await first.fill(password);
	await second.fill(password);
	await second.press('Enter');
	await expect(first).toHaveValue('');
	expect(calls).toBe(1);
	await page.goto('/settings/team');
	await expect(main.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	await expect(main.getByRole('form')).toHaveCount(0);
});

test('appearance changes stay pending until applied and System follows device changes', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.goto('/settings/profile');
	const main = page.getByRole('main');
	const nav = main.getByRole('navigation', { name: 'Settings' });
	await nav.getByRole('link', { name: 'Appearance' }).click();
	await expect(nav.getByRole('link', { name: 'Appearance' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	const theme = (name: string) => main.getByRole('button', { name, exact: true });
	const system = theme('System');
	for (const [label, copies] of [
		['Light', 1],
		['Dark', 1],
		['System', 2]
	] as const) {
		const preview = theme(label).locator('svg[viewBox="0 0 272 152"]');
		await expect(preview).toBeVisible();
		await expect(preview.locator('circle[r="4.5"]')).toHaveCount(3 * copies);
	}
	const light = theme('Light');
	const apply = theme('Apply changes');
	const root = page.locator('html');
	await expect(system).toHaveAttribute('aria-pressed', 'true');
	await expect(apply).toBeDisabled();
	await page.evaluate(() => document.fonts.ready);
	const before = await apply.boundingBox();
	await light.click();
	await expect(light).toHaveAttribute('aria-pressed', 'true');
	await expect(root).toHaveClass(/dark/);
	await expect(apply).toBeEnabled();
	expect(await apply.boundingBox()).toEqual(before);
	await fits(page);
	await theme('Discard').click();
	await expect(system).toHaveAttribute('aria-pressed', 'true');
	await light.click();
	await apply.click();
	await expect(root).not.toHaveClass(/dark/);
	await page.reload();
	await expect(light).toHaveAttribute('aria-pressed', 'true');
	await expect(root).not.toHaveClass(/dark/);
	await system.click();
	await apply.click();
	await expect(root).toHaveClass(/dark/);
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(root).not.toHaveClass(/dark/);
	await expect(system).toHaveAttribute('aria-pressed', 'true');
	await expect(main.getByText(/device is using light mode/)).toBeVisible();
	await fits(page);
});

function countryChunks() {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { file: string; name?: string }>;
	const entries = Object.values(manifest);
	const file = (name: string) => '/' + entries.find((item) => item.name === name)!.file;
	return { controls: file('controls'), overlays: file('overlays') };
}

for (const scope of ['profile', 'team']) {
	test(
		scope + ' settings defer country controls and allow cancellation during loading',
		async ({ page }) => {
			const { controls, overlays } = countryChunks();
			const requests: string[] = [];
			page.on('request', (request) => requests.push(new URL(request.url()).pathname));
			await page.goto('/settings/' + scope);
			const trigger = page.getByRole('combobox', { name: 'Nationality' });
			const search = page.getByRole('textbox', { name: 'Search countries' });
			await expect(trigger).toContainText('Italy');
			expect(requests).not.toContain(controls);
			expect(requests).not.toContain(overlays);
			expect(requests.filter((url) => url.startsWith('/api/'))).toEqual([
				'/api/info',
				scope === 'team' ? '/api/teams/17' : '/api/users/5'
			]);

			let release!: () => void;
			const pending = new Promise<void>((resolve) => (release = resolve));
			await page.route('**' + overlays, async (route) => {
				await pending;
				await route.continue();
			});
			try {
				await trigger.focus();
				await expect.poll(() => requests.includes(overlays)).toBe(true);
				await expect(trigger).toHaveAttribute('aria-expanded', 'false');
				await trigger.press('Space');
				await expect(trigger).toHaveAttribute('aria-busy', 'true');
				await trigger.press('Escape');
				await expect(trigger).not.toHaveAttribute('aria-busy', 'true');
				await expect(trigger).toBeFocused();
				await trigger.click();
				await expect(trigger).toHaveAttribute('aria-busy', 'true');
				await page.locator('#settings-name').focus();
				await expect(trigger).not.toHaveAttribute('aria-busy', 'true');
				await trigger.click();
				await expect(trigger).toHaveAttribute('aria-busy', 'true');
				await expect(search).toHaveCount(0);
			} finally {
				release();
			}
			await expect(search).toBeFocused();
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');
			await search.press('Escape');
			await expect(trigger).toBeFocused();
			await expect(trigger).toContainText('Italy');
			await trigger.click();
			await expect(search).toBeFocused();
			const popup = page.getByRole('listbox', { name: 'Countries' });
			const id = await popup.getAttribute('id');
			expect(id).toBeTruthy();
			await expect(trigger).toHaveAttribute('aria-controls', id!);
			await trigger.click();
			await expect(search).toHaveCount(0);
			await expect(trigger).toHaveAttribute('aria-expanded', 'false');
			expect(requests.filter((url) => url === overlays)).toHaveLength(1);
		}
	);
}

test('a failed country popup download leaves the settings draft editable', async ({ page }) => {
	await page.goto('/settings/profile');
	const name = page.getByLabel('Display name');
	await name.fill('Aurora');
	await page.route('**' + countryChunks().overlays, (route) => route.abort());
	const trigger = page.getByRole('combobox', { name: 'Nationality' });
	await trigger.click();
	await expect(page.getByText(/Could not load countries/)).toBeVisible();
	await expect(trigger).not.toHaveAttribute('aria-busy', 'true');
	await expect(trigger).toContainText('Italy');
	await expect(name).toHaveValue('Aurora');
	await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled();
});

test('each country option uses the correct production flag, including shared images', async ({
	page
}) => {
	const countries = JSON.parse(readFileSync('src/lib/data/countries.json', 'utf8')) as {
		iso2: string;
		iso3?: string;
	}[];
	const flags = await import('country-flag-icons/string/3x2');
	await page.goto('/settings/profile');
	await page.getByRole('combobox', { name: 'Nationality' }).click();
	const list = page.getByRole('listbox', { name: 'Countries' });
	await expect(list).toBeVisible();
	const images = await list
		.locator('img')
		.evaluateAll((elements: HTMLImageElement[]) =>
			elements.map((img) => ({ code: img.alt.split(' ')[0], file: new URL(img.src).pathname }))
		);
	const selectable = countries.filter((c) => c.iso3);
	expect(images.map((img) => img.code).sort()).toEqual(selectable.map((c) => c.iso2).sort());
	for (const { code, file } of images) {
		expect(file).toMatch(/^\/_app\/immutable\/assets\/flag-[A-Z]{2}\.[\w-]+\.svg$/);
		expect(readFileSync('build' + file, 'utf8'), code).toBe(flags[code as keyof typeof flags]);
	}
});

test('offscreen countries retain their labels and exact scroll positions', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/settings/profile');
	await page.getByRole('combobox', { name: 'Nationality' }).click();
	const search = page.getByRole('textbox', { name: 'Search countries' });
	await expect(search).toBeFocused();
	const list = page.getByRole('listbox', { name: 'Countries' });
	const geometry = await list.evaluate(async (element) => {
		await document.fonts.ready;
		const rows = Array.from(element.children) as HTMLElement[];
		const measure = () => [
			element.scrollHeight,
			...rows.flatMap((row) => [row.offsetTop, row.offsetHeight])
		];
		const initial = measure();
		// Compare with all content laid out using only the original line height and padding.
		for (const row of rows) {
			row.style.contentVisibility = 'visible';
			row.style.minHeight = '0';
		}
		const full = measure();
		for (const row of rows) {
			row.style.removeProperty('content-visibility');
			row.style.removeProperty('min-height');
		}
		return { initial, full };
	});
	expect(geometry.initial).toEqual(geometry.full);
	const options = list.getByRole('option');
	expect(await options.count()).toBeGreaterThan(200);
	await expect(list.getByRole('option', { name: /Japan/ })).toHaveCount(1);
	await expect(list.getByRole('option', { selected: true })).toContainText('Italy');
	for (const [key, option] of [
		['ArrowUp', options.last()],
		['ArrowDown', options.first()]
	] as const) {
		await search.press(key);
		await expect(option).toBeInViewport({ ratio: 1 });
		await expect(search).toHaveAttribute(
			'aria-activedescendant',
			(await option.getAttribute('id'))!
		);
		await expect(search).toBeFocused();
	}
});

test('country rows keep their images and keyboard targets while the filter changes', async ({
	page
}) => {
	await page.goto('/settings/profile');
	const trigger = page.getByRole('combobox', { name: 'Nationality' });
	await trigger.click();
	const search = page.getByRole('textbox', { name: 'Search countries' });
	const list = page.getByRole('listbox', { name: 'Countries' });
	const italy = list.getByRole('option', { name: /Italy/ });
	await expect(italy).toHaveAttribute('aria-selected', 'true');
	const first = await italy.locator('img').elementHandle();
	if (!first) throw new Error('Missing Italy flag in the country list');
	for (const text of ['italy', '', 'ita']) {
		await search.fill(text);
		await expect(search).not.toHaveAttribute('aria-activedescendant', /.+/);
		await expect(list.locator('[data-highlighted]')).toHaveCount(0);
		await expect(italy).toHaveAttribute('aria-selected', 'true');
		await expect(italy.getByRole('img', { name: 'IT flag' })).toBeVisible();
		expect(await italy.locator('img').evaluate((img, original) => img === original, first)).toBe(
			true
		);
		await search.press('ArrowDown');
		const active = list.getByRole('option').first();
		await expect(active).toHaveAttribute('data-highlighted', 'true');
		await expect(search).toHaveAttribute(
			'aria-activedescendant',
			(await active.getAttribute('id'))!
		);
	}
	await first.dispose();
	await search.fill('japan');
	await list.getByRole('option', { name: /Japan/ }).click();
	await expect(trigger).toContainText('Japan');
	await expect(trigger).toBeFocused();
});

test('settings nationality search supports the keyboard and stays inside a short screen', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 410 });
	await page.goto('/settings/team');
	const trigger = page.getByRole('combobox', { name: 'Nationality' });
	await trigger.focus();
	const position = await trigger.boundingBox();
	await trigger.press('Enter');
	const search = page.getByRole('textbox', { name: 'Search countries' });
	const list = page.getByRole('listbox', { name: 'Countries' });
	await expect(search).toBeFocused();
	await expect(list).toBeInViewport({ ratio: 1 });
	// Take the baseline after the popover finishes scaling into view.
	await page.locator('[data-slot="popover-content"]').evaluate(async (popover) => {
		await Promise.all(popover.getAnimations().map((animation) => animation.finished));
	});
	const searchBox = await search.boundingBox();
	await search.press('ArrowUp');
	await expect(list.getByRole('option').last()).toBeInViewport({ ratio: 1 });
	await search.fill('germ');
	await search.press('ArrowDown');
	expect(await search.boundingBox()).toEqual(searchBox);
	expect(await trigger.boundingBox()).toEqual(position);
	const result = list.getByRole('option', { name: /Germany/ });
	await expect(result).toHaveAttribute('data-highlighted', 'true');
	await expect(search).toHaveAttribute('aria-activedescendant', (await result.getAttribute('id'))!);
	await search.press('Enter');
	await expect(trigger).toContainText('Germany');
	await expect(trigger).toBeFocused();
	await trigger.press('Enter');
	await search.fill('jpn');
	await search.press('Enter');
	await expect(trigger).toContainText('Japan');
	await trigger.press('Enter');
	await search.fill('no matching country');
	await expect(page.getByText('No countries found')).toBeVisible();
	await search.press('Escape');
	await expect(trigger).toBeFocused();
	await expect(trigger).toContainText('Japan');
	await page.getByRole('button', { name: 'Discard' }).click();
	await expect(trigger).toContainText('Italy');
	await fits(page);
});
