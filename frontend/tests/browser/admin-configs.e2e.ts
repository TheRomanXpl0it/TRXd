import { randomUUID } from 'node:crypto';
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
