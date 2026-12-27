import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Config, ConfigUpdate } from '../../src/lib/config';

const admin = {
	id: 5,
	team_id: 17,
	role: 'Admin',
	name: 'Luna',
	user_mode: false,
	country: 'ITA',
	email: 'luna@example.org'
};

function settings(): Config[] {
	return [
		{
			key: 'allow-register',
			name: 'Allow Register',
			value: 'false',
			type: 'bool',
			description: 'Allow user registration'
		},
		{ key: 'user-mode', name: 'Single User Mode', value: 'false', type: 'bool' },
		{ key: 'scoreboard-top', name: 'Scoreboard Top Teams', value: '10', type: 'int' },
		{ key: 'chall-fixed-order', name: 'Challenge Fixed Order', value: 'false', type: 'bool' },
		{ key: 'chall-min-points', name: 'Challenge Min Points', value: '50', type: 'int' },
		{ key: 'chall-points-decay', name: 'Challenge Points Decay', value: '15', type: 'int' },
		{ key: 'start-time', name: 'Start Time', type: 'date', value: '2026-04-14T16:30:00Z' },
		{ key: 'end-time', name: 'End Time', type: 'date', value: '' },
		{ key: 'discord-webhook', name: 'Discord Webhook', type: 'remote', value: '' },
		{
			key: 'domain',
			name: 'Domain',
			type: 'remote',
			value: 'ctf.example.org',
			category: 'instances'
		},
		{ key: 'min-port', name: 'Min Port', type: 'port', value: '10000', category: 'instances' },
		{
			key: 'reclaim-instance-interval',
			name: 'Reclaim Instance Interval',
			type: 'duration',
			value: '300',
			category: 'instances'
		},
		{
			key: 'instance-lifetime',
			name: 'Instance Lifetime',
			type: 'duration',
			value: '1800',
			category: 'instances'
		},
		{
			key: 'email-password',
			name: 'Email Password',
			type: 'string',
			value: randomUUID(),
			category: 'email',
			secret: true
		},
		{
			key: 'email-body-template',
			name: 'Email Body Template',
			type: 'text',
			value: 'Welcome\n{{DOMAIN}}',
			category: 'email'
		}
	];
}

test.beforeEach(async ({ page }) => {
	await page.route('**/api/**', (route) => {
		const url = new URL(route.request().url());
		expect(['/api/info', '/api/users/5']).toContain(url.pathname);
		return route.fulfill({ json: admin });
	});
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

test('admin settings load without challenge details or generic form primitives', async ({
	page
}) => {
	const manifest: Record<string, { name?: string; file: string }> = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const files = new Set(
		Object.values(manifest)
			.filter(({ name }) => name === 'fields' || name === 'challenge-details')
			.map(({ file }) => '/' + file)
	);
	const extra: string[] = [];
	page.on('request', (request) => {
		const file = new URL(request.url()).pathname;
		if (files.has(file)) extra.push(file);
	});
	await page.route('**/api/configs', (route) => route.fulfill({ json: settings() }));
	await page.goto('/admin/configs');
	await expect(page.locator('#scoreboard-top')).toBeVisible();
	expect(extra).toEqual([]);
});

test('the configuration read waits for admin access', async ({ page }) => {
	let reads = 0;
	await page.route('**/api/configs', (route) => {
		reads++;
		return route.fulfill({ json: settings() });
	});
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	await page.goto('/admin/configs');
	await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	expect(reads).toBe(0);
});

test('configuration labels focus inputs and toggle their checkboxes once', async ({ page }) => {
	await page.route('**/api/configs', (route) => route.fulfill({ json: settings() }));
	await page.goto('/admin/configs');
	const main = page.getByRole('main');
	await main.locator('label[for="scoreboard-top"]').click();
	await expect(main.getByRole('spinbutton', { name: 'Scoreboard Top Teams' })).toBeFocused();
	const label = main.locator('label[for="allow-register"]');
	const toggle = main.getByRole('checkbox', { name: 'Allow Register' });
	await expect(toggle).not.toBeChecked();
	await label.click();
	await expect(toggle).toBeChecked();
	await label.click();
	await expect(toggle).not.toBeChecked();
	await expect(main.getByRole('button', { name: 'Save changes' })).toBeDisabled();
});

test('a configuration 500 can be retried without saving defaults or reloading the page', async ({
	page
}) => {
	const requests: string[] = [];
	await page.route('**/api/configs', (route) => {
		requests.push(route.request().method());
		if (requests.length === 1) return route.fulfill({ status: 500, body: '' });
		return route.fulfill({ json: settings() });
	});

	await page.goto('/admin/configs');
	const main = page.getByRole('main');
	const alert = main.getByRole('alert');
	await expect(alert).toContainText('Error loading configuration');
	await expect(main.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
	expect(requests).toEqual(['GET']);

	await alert.getByRole('button', { name: 'Retry' }).click();
	await expect(main.getByLabel('Scoreboard Top Teams')).toHaveValue('10');
	await expect(alert).toHaveCount(0);
	expect(requests).toEqual(['GET', 'GET']);
});

async function styles(element: Locator, properties: string[]) {
	return element.evaluate((el, props) => {
		const style = getComputedStyle(el);
		return props.map((property) => style.getPropertyValue(property));
	}, properties);
}

async function settingsStyles(page: Page, tab: Locator, input: Locator) {
	const main = page.getByRole('main');
	await expect(input).toBeVisible();
	return {
		title: await styles(main.locator('h1'), ['font-size', 'font-weight', 'color']),
		tab: await styles(tab, ['color', 'border-bottom-color', 'border-bottom-width', 'font-weight']),
		panel: await styles(main.locator('form section').first(), [
			'background-color',
			'border-radius',
			'border-color'
		]),
		accent: await styles(main.locator('form h2 svg').first(), ['color']),
		input: await styles(input, ['height', 'border-radius', 'background-color']),
		save: await styles(main.getByRole('button', { name: 'Save changes' }), [
			'height',
			'background-color',
			'color'
		])
	};
}

test('admin and player settings share theme colors, controls and responsive layout', async ({
	page
}) => {
	const configs = settings();
	await page.route('**/api/configs', (route) => route.fulfill({ json: configs }));
	const main = page.getByRole('main');
	const categories = main.getByRole('group', { name: 'Configuration categories' });
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: width === 320 ? 640 : 900 });
		await page.emulateMedia({ colorScheme: width === 390 || width === 768 ? 'light' : 'dark' });
		await page.goto('/settings/profile');
		const playerStyles = await settingsStyles(
			page,
			main.getByRole('link', { name: 'Account', exact: true }),
			main.getByLabel('Display name')
		);
		await page.goto('/admin/configs');
		const configStyles = await settingsStyles(
			page,
			categories.getByRole('button', { name: /General/ }),
			main.getByLabel('Scoreboard Top Teams')
		);
		expect(configStyles).toEqual(playerStyles);
		await expect(main.getByRole('button', { name: 'Save changes' })).toBeInViewport({ ratio: 1 });
		await expect(main.getByText('Registration closed')).toBeVisible();
		for (const name of [/General/, /Instances/, /Email/]) {
			await categories.getByRole('button', { name }).click();
			if (width >= 768 && name.test('Instances')) {
				const top = async (label: string) =>
					main.getByLabel(label).evaluate((el) => el.getBoundingClientRect().top);
				expect(await top('Reclaim Instance Interval')).toBe(await top('Instance Lifetime'));
			}
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= document.documentElement.clientWidth
				)
			).toBe(true);
			expect(
				await main
					.locator('code, form label')
					.evaluateAll((elements) => elements.every((el) => el.scrollWidth <= el.clientWidth + 1))
			).toBe(true);
		}
	}
});

test('loading reserves the form and keyboard focus clears the sticky actions on a phone', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/api/configs', async (route) => {
		await pending;
		await route.fulfill({ json: settings() });
	});
	await page.goto('/admin/configs');
	const main = page.getByRole('main');
	const loading = main.getByRole('status', { name: 'Loading configuration' });
	await expect(loading).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	const form = main.getByRole('form', { name: 'Configuration' });
	const actions = form.locator('footer');
	const top = async (element: Locator) => element.evaluate((el) => el.getBoundingClientRect().top);
	const formTop = await top(form);
	const actionTop = await top(actions);
	release();
	await expect(loading).toHaveCount(0);
	expect(await top(form)).toBe(formTop);
	expect(await top(actions)).toBe(actionTop);

	const controls = form.locator('fieldset :is(input, button)');
	await controls.first().focus();
	await page.keyboard.press('Space');
	await expect(main.getByRole('status')).toHaveText('1 unsaved change');
	for (const control of await controls.all()) {
		await expect(control).toBeFocused();
		await expect(control).toBeInViewport({ ratio: 1 });
		const bottom = await control.evaluate((el) => el.getBoundingClientRect().bottom);
		expect(bottom).toBeLessThanOrEqual(await top(actions));
		await page.keyboard.press('Tab');
	}
});

test('the first desktop calendar opens from its label and remains editable after Escape', async ({
	page
}) => {
	await page.route('**/api/configs', (route) => route.fulfill({ json: settings() }));
	await page.goto('/admin/configs');
	const start = page.getByRole('button', { name: /Start Time/ });
	const end = page.getByRole('button', { name: /End Time/ });
	const picker = page.locator('[data-slot="popover-content"]');
	await page.locator('label[for="start-time"]').click();
	await expect(picker).toBeVisible();
	await picker.getByRole('button', { name: 'Next month' }).click();
	await picker.getByRole('button', { name: 'Previous month' }).click();
	const days = picker.locator('button[aria-pressed]');
	await expect(days).toHaveCount(42);
	const selected = picker.locator('button[aria-pressed="true"]');
	await expect(selected).toHaveClass(/bg-teal-700/);
	const other = picker.locator('button[aria-pressed="false"]').filter({ hasText: /^15$/ }).first();
	await other.click();
	await expect(selected).toHaveText('15');
	await expect(selected).toHaveClass(/bg-teal-700/);
	await picker.getByLabel('Minute').selectOption('42');
	await page.keyboard.press('Escape');
	await expect(start).toBeFocused();
	await end.press('Enter');
	await expect(picker).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(end).toBeFocused();
	await start.press('Enter');
	await expect(picker.getByLabel('Minute')).toHaveValue('42');
	await picker.getByRole('button', { name: 'Done' }).click();
	await expect(start).toBeFocused();
	await page.getByRole('button', { name: 'Discard' }).click();
	await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
});

test('reopening configuration in a different time zone uses the local date and hour', async ({
	page
}) => {
	const session = await page.context().newCDPSession(page);
	await session.send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
	await page.route('**/api/configs', (route) => route.fulfill({ json: settings() }));
	await page.goto('/admin/configs');
	const start = page.getByRole('button', { name: /Start Time/ });
	await start.click();
	await expect(page.getByLabel('Hour', { exact: true })).toHaveValue('16');
	await page.keyboard.press('Escape');
	const categories = page.getByRole('group', { name: 'Configuration categories' });
	await categories.getByRole('button', { name: /Instances/ }).click();
	await session.send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Rome' });
	const refreshed = page.waitForResponse('**/api/configs');
	await page.getByRole('button', { name: 'Refresh', exact: true }).click();
	await refreshed;
	await categories.getByRole('button', { name: /General/ }).click();
	const expected = await page.evaluate(() => {
		const date = new Date('2026-04-14T16:30:00Z');
		return {
			text: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
				date
			),
			month: new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date)
		};
	});
	await expect(start).toHaveText(expected.text);
	await start.click();
	await expect(page.getByLabel('Hour', { exact: true })).toHaveValue('18');
	await expect(page.locator('[data-slot="popover-content"]')).toContainText(expected.month);
});

test('the event date picker fits portrait and landscape and returns focus to its field', async ({
	page
}) => {
	await page.route('**/api/configs', (route) => route.fulfill({ json: settings() }));
	await page.goto('/admin/configs');
	const trigger = page.getByRole('button', { name: /Start Time/ });
	for (const [width, height] of [
		[320, 640],
		[640, 360],
		[390, 844]
	]) {
		await page.setViewportSize({ width, height });
		await trigger.click();
		const picker = page.locator('[data-slot="popover-content"]');
		await expect(picker).toBeInViewport({ ratio: 1 });
		await expect(picker.getByRole('button', { name: 'Previous month' })).toBeInViewport({
			ratio: 1
		});
		await expect(picker.getByLabel('Hour')).toBeInViewport({ ratio: 1 });
		const done = picker.getByRole('button', { name: 'Done' });
		await expect(done).toBeInViewport({ ratio: 1 });
		await picker.getByLabel('Minute').selectOption('45');
		await done.click();
		await expect(trigger).toBeFocused();
		await expect(trigger).toContainText('45');
	}
});

test('retrying a failed refresh after saving keeps the secret masked and only reads', async ({
	page
}) => {
	const configs = settings();
	const requests: string[] = [];
	const replacement = randomUUID();
	await page.route('**/api/configs', (route) => {
		const req = route.request();
		requests.push(req.method());
		if (req.method() === 'PATCH') {
			const change = req.postDataJSON() as ConfigUpdate;
			expect(change).toEqual({ key: 'email-password', value: replacement });
			configs.find((field) => field.key === change.key)!.value = change.value;
			return route.fulfill({ body: 'OK' });
		}
		if (requests.length === 3) return route.fulfill({ status: 500, body: '' });
		return route.fulfill({ json: configs });
	});
	await page.goto('/admin/configs');
	const main = page.getByRole('main');
	const save = main.getByRole('button', { name: 'Save changes' });
	await main
		.getByRole('group', { name: 'Configuration categories' })
		.getByRole('button', { name: /Email/ })
		.click();
	const field = main.getByLabel('Email Password', { exact: true });
	await main.getByRole('button', { name: 'Show Email Password' }).click();
	await expect(field).toHaveAttribute('type', 'text');
	await field.fill(replacement);
	await save.click();
	const alert = main.getByRole('alert');
	await expect(alert).toContainText('Error loading configuration');
	await expect(field).toHaveAttribute('type', 'password');
	await expect(field).toHaveValue(replacement);
	await expect(save).toBeDisabled();
	await alert.getByRole('button', { name: 'Retry' }).click();
	await expect(main.getByRole('form', { name: 'Configuration' })).toHaveAttribute(
		'aria-busy',
		'false'
	);
	await expect(alert).toHaveCount(0);
	await expect(field).toHaveAttribute('type', 'password');
	await expect(field).toHaveValue(replacement);
	await expect(save).toBeDisabled();
	expect(requests).toEqual(['GET', 'PATCH', 'GET', 'GET']);
});

test('saving configuration replaces the visible fields only once', async ({ page }) => {
	const configs = settings();
	await page.route('**/api/configs', (route) => {
		if (route.request().method() === 'GET') return route.fulfill({ json: configs });
		const update = route.request().postDataJSON() as ConfigUpdate;
		configs.find((entry) => entry.key === update.key)!.value = update.value;
		return route.fulfill({ body: 'OK' });
	});
	await page.goto('/admin/configs');
	const form = page.getByRole('form', { name: 'Configuration' });
	const top = form.locator('#scoreboard-top');
	await top.fill('25');
	const mounts = await form.evaluateHandle((element) => {
		// Read all insertions, including fields replaced within the same microtask.
		const inputs = new Set<Element>();
		const observer = new MutationObserver((records) => {
			for (const { addedNodes } of records) {
				for (const node of addedNodes) {
					if (!(node instanceof Element)) continue;
					const field = node.id === 'scoreboard-top' ? node : node.querySelector('#scoreboard-top');
					if (field) inputs.add(field);
				}
			}
		});
		observer.observe(element, { childList: true, subtree: true });
		return { observer, inputs };
	});
	await form.getByRole('button', { name: 'Save changes' }).click();
	await expect(page.getByText('Configuration updated successfully.')).toBeVisible();
	await expect(form).toHaveAttribute('aria-busy', 'false');
	await expect(top).toHaveValue('25');
	expect(
		await mounts.evaluate(({ observer, inputs }) => {
			observer.disconnect();
			return inputs.size;
		})
	).toBe(1);
});

test('phone users can fix a hidden invalid field and save across categories once', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const configs = settings();
	const requests: ConfigUpdate[] = [];
	let release!: () => void;
	const pending = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/api/configs', async (route) => {
		if (route.request().method() === 'GET') return route.fulfill({ json: configs });
		expect(route.request().method()).toBe('PATCH');
		const change = route.request().postDataJSON() as ConfigUpdate;
		requests.push(change);
		await pending;
		configs.find((entry) => entry.key === change.key)!.value = change.value;
		return route.fulfill({ body: 'OK' });
	});
	await page.goto('/admin/configs');
	const main = page.getByRole('main');
	const categories = main.getByRole('group', { name: 'Configuration categories' });
	const save = main.getByRole('button', { name: 'Save changes' });
	await main.getByRole('checkbox', { name: 'Allow Register' }).check();
	await expect(main.getByText('Registration open')).toBeVisible();
	await categories.getByRole('button', { name: /Instances/ }).click();
	const port = main.getByLabel('Min Port');
	await port.fill('65536');
	await expect(port).toHaveAttribute('aria-invalid', 'true');
	await categories.getByRole('button', { name: /Email/ }).click();
	await expect(save).toBeDisabled();
	await main.getByRole('button', { name: 'Check Min Port' }).click();
	await expect(port).toBeFocused();
	await port.fill('12000');
	await categories.getByRole('button', { name: /Email/ }).click();
	const password = main.getByLabel('Email Password', { exact: true });
	await main.getByRole('button', { name: 'Show Email Password' }).click();
	await expect(password).toHaveAttribute('type', 'text');
	const body = 'Welcome to {{DOMAIN}}\n\nVerification link\n{{TOKEN}}';
	await main.getByLabel('Email Body Template').fill(body);
	await expect(main.getByRole('status')).toHaveText('3 unsaved changes');
	await expect(save).toBeInViewport({ ratio: 1 });
	await save.click();
	await expect(main.getByRole('button', { name: 'Saving...' })).toBeDisabled();
	await expect(password).toBeDisabled();
	await expect(main.getByRole('button', { name: 'Refresh' })).toBeDisabled();
	await expect.poll(() => requests.length).toBe(3);
	release();
	await expect(save).toBeDisabled();
	await expect(main.getByLabel('Email Body Template')).toHaveValue(body);
	await expect(password).toHaveAttribute('type', 'password');
	expect(requests).toEqual(
		expect.arrayContaining([
			{ key: 'allow-register', value: 'true' },
			{ key: 'min-port', value: '12000' },
			{ key: 'email-body-template', value: body }
		])
	);
});
