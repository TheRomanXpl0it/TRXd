import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectLayoutFits, settingsStyles } from './admin-appearance';

const admin = { id: 5, name: 'Luna', role: 'Admin', user_mode: false, team_id: 7 };
const stats = {
	total_users: 42,
	total_players: 36,
	total_teams: 16,
	total_challenges: 12,
	total_released_challenges: 10,
	total_submissions: 205,
	total_correct_submissions: 85
};
const challenge = {
	id: 1,
	name: 'Paper Planes',
	category: 'Web',
	tags: ['intro'],
	author_tags: ['review'],
	authors: ['Luna'],
	points: 500,
	solves: 10,
	score_type: 'Dynamic',
	hidden: false,
	instance_type: 'Container',
	image: 'app:latest',
	sort_order: 1,
	attachments: ['/files/notes.txt'],
	envs: { MODE: 'test' }
};
const second = { ...challenge, id: 2, name: 'Spare Change', hidden: true, sort_order: 2 };
const longName = 'UnusuallyLongCategoryName'.repeat(4);

test.beforeEach(async ({ page }) => {
	const responses: Record<string, unknown> = {
		'/info': admin,
		'/configs': [{ key: 'allow-register', name: 'Allow Register', value: 'true', type: 'bool' }],
		'/stats': stats,
		'/instances': [],
		'/categories': ['Web', 'Misc', longName],
		'/challenges': [
			challenge,
			second,
			{
				...challenge,
				id: 3,
				sort_order: 3,
				name: longName,
				category: longName,
				tags: [longName],
				author_tags: [longName],
				authors: [longName]
			}
		],
		'/challenges/1': challenge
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

test('the editor keeps a dirty draft when navigation is cancelled', async ({ page }) => {
	await page.goto('/admin/challenges/1/edit');
	const name = page.getByLabel(/Challenge name/);
	await name.fill('Paper Planes revised');
	const cancel = page.getByRole('link', { name: 'Cancel' });
	// Client-side navigation can prompt after the click itself has resolved.
	async function leaveEditor(discard: boolean) {
		const [message] = await Promise.all([
			page.waitForEvent('dialog').then(async (dialog) => {
				if (discard) await dialog.accept();
				else await dialog.dismiss();
				return dialog.message();
			}),
			cancel.click()
		]);
		expect(message).toBe('Discard unsaved challenge changes?');
	}
	await leaveEditor(false);
	await expect(page).toHaveURL(/\/admin\/challenges\/1\/edit$/);
	await expect(name).toHaveValue('Paper Planes revised');
	await leaveEditor(true);
	await expect(page).toHaveURL(/\/admin\/challenges$/);
});

test('Tab and Shift+Tab leave the Compose YAML editor without losing edits', async ({ page }) => {
	await page.goto('/admin/challenges/create');
	await page.locator('#instance_type').press('Enter');
	const compose = page.getByRole('option', { name: 'Compose' });
	await compose.press('Enter');
	await expect(compose).toBeHidden();
	await page.getByRole('button', { name: 'Deployment', exact: true }).press('Enter');
	const editor = page.getByRole('textbox', { name: 'Docker Compose YAML' });
	const attachments = page.getByRole('button', { name: 'Attachments', exact: true });
	await expect(editor).toBeAttached();
	await attachments.press('Tab');
	await expect(editor).toBeFocused();
	await page.keyboard.type('services:');
	await page.keyboard.press('Tab');
	await expect(page.getByLabel('Max CPU')).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	await expect(editor).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	await expect(attachments).toBeFocused();
	await expect(page.locator('.monaco-editor .view-lines')).toContainText('services:');
});

test('the instance list reuses dashboard data until the admin requests a refresh', async ({
	page
}) => {
	let requests = 0;
	await page.route('**/api/instances', (route) => {
		requests++;
		return route.fulfill({ json: [] });
	});
	await page.goto('/admin');
	const instances = page.getByRole('main').getByRole('link', { name: /Active instances/ });
	await expect(instances).toContainText('Active instances');
	await instances.click();
	await expect(page.getByText('No active instances found.')).toBeVisible();
	expect(requests).toBe(1);
	await page.getByRole('button', { name: 'Refresh', exact: true }).click();
	await expect.poll(() => requests).toBe(2);
});

test('deleting a challenge refreshes cached instances and sends only the confirmed delete', async ({
	page
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	let reads = 0;
	let deleted = false;
	const writes: string[] = [];
	page.on('request', (request) => {
		if (request.method() !== 'GET')
			writes.push(request.method() + ' ' + new URL(request.url()).pathname);
	});
	await page.route('**/api/instances', (route) => {
		reads++;
		return route.fulfill({ json: deleted ? [] : [{ chall_id: challenge.id, expires_at: null }] });
	});
	await page.route('**/api/challenges', (route) => {
		if (route.request().method() === 'GET') {
			return route.fulfill({ json: deleted ? [second] : [challenge, second] });
		}
		expect(route.request().postDataJSON()).toEqual({ chall_id: challenge.id });
		deleted = true;
		return route.fulfill({ body: 'OK' });
	});
	await page.goto('/admin');
	const main = page.getByRole('main');
	await expect(main.getByRole('link', { name: /Active instance/ })).toContainText('1');
	const nav = page.getByRole('navigation', { name: 'Admin navigation' });
	await nav.getByRole('link', { name: 'Manage challenges' }).click();
	await page.getByRole('button', { name: 'Delete Paper Planes' }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('stop all active instances');
	await expect(dialog).toContainText('remove its attachments');
	expect(writes).toEqual([]);
	await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Delete Paper Planes' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Delete Spare Change' })).toBeVisible();
	await nav.getByRole('link', { name: 'Instances' }).click();
	await expect(page.getByText('No active instances found.')).toBeVisible();
	expect(reads).toBe(2);
	expect(writes).toEqual(['DELETE /api/challenges']);
});

test('a deletion conflict lets an author review the remaining attachments on mobile', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 780 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	const message = 'Error deleting challenge: challenge has attachments left';
	let attempts = 0;
	await page.route('**/api/challenges', (route) => {
		if (route.request().method() === 'GET') return route.fulfill({ json: [challenge] });
		expect(route.request().method()).toBe('DELETE');
		attempts++;
		return route.fulfill({ status: 409, json: { error: message } });
	});
	await page.goto('/admin/challenges');
	await page.getByRole('button', { name: 'Delete Paper Planes' }).press('Enter');
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Delete', exact: true }).press('Enter');
	await expect(dialog.getByRole('alert')).toContainText(message);
	await expectLayoutFits(page);
	await dialog.getByRole('link', { name: 'Review attachments' }).press('Enter');
	await expect(page).toHaveURL(/\/admin\/challenges\/1\/edit#attachments$/);
	await expect(page.getByRole('button', { name: 'Attachments', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.getByRole('button', { name: 'Delete attachment notes.txt' })).toBeVisible();
	expect(attempts).toBe(1);
});

test('the dashboard drops expired instances without another download', async ({ page }) => {
	const now = Date.UTC(2026, 3, 25);
	await page.clock.install({ time: now });
	let requests = 0;
	await page.route('**/api/instances', (route) => {
		requests++;
		return route.fulfill({
			json: [
				{ expires_at: new Date(now - 5_000).toISOString() },
				{ expires_at: new Date(now + 20_000).toISOString() },
				{ expires_at: null }
			]
		});
	});
	await page.goto('/admin');
	const card = page.getByRole('link', { name: /Active instance/ });
	await expect(card.getByText('2', { exact: true })).toBeVisible();
	await page.clock.fastForward(21_000);
	await expect(card.getByText('1', { exact: true })).toBeVisible();
	expect(requests).toBe(1);
});

for (const [width, theme] of [
	[320, 'dark'],
	[390, 'light'],
	[840, 'light'],
	[1440, 'dark']
] as const) {
	test(
		'overview, categories, challenges and both editors match settings at ' + width + 'px',
		async ({ page }) => {
			await page.setViewportSize({ width, height: 820 });
			await page.emulateMedia({ colorScheme: theme });
			await page.goto('/admin/configs');
			await expect(page.getByText('Registration open')).toBeVisible();
			const expected = await settingsStyles(page);

			for (const [url, content] of [
				['/admin', '10/12'],
				['/admin/categories', '3 categories'],
				['/admin/challenges', '3 challenges'],
				['/admin/challenges/create', 'New challenge'],
				['/admin/challenges/1/edit', 'Paper Planes']
			]) {
				await page.goto(url);
				await expect(page.getByText(content, { exact: true }).first()).toBeVisible();
				if (url === '/admin/challenges') await expect(page).toHaveTitle(/^Challenges \| /);
				const editor = url.endsWith('/create') || url.endsWith('/edit');
				expect(await settingsStyles(page, !editor)).toEqual(
					editor ? { ...expected, refresh: null } : expected
				);
				await expectLayoutFits(page);
				if (!editor) continue;
				await expect(
					page.getByRole('button', {
						name: url.endsWith('/edit') ? 'Update challenge' : 'Create challenge',
						exact: true
					})
				).toBeInViewport();
				for (const name of ['Flags', 'Deployment', 'Attachments', 'Metadata']) {
					const tab = page.getByRole('button', { name, exact: true });
					await tab.click();
					await expect(tab).toHaveAttribute('aria-pressed', 'true');
					await expectLayoutFits(page);
				}
			}
		}
	);
}

test('the mobile menu routes authors between allowed views without loading admin configuration', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 540 });
	const configs: string[] = [];
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	await page.route('**/api/configs', (route) => {
		configs.push(route.request().url());
		return route.fallback();
	});
	await page.goto('/admin');
	await expect(page.getByText('10/12')).toBeVisible();
	await expect(page).toHaveTitle(/^Admin dashboard \| /);
	await expect(page.getByRole('main').getByRole('link', { name: /Instances/ })).toHaveAttribute(
		'href',
		'/admin/instances'
	);
	await page.getByRole('button', { name: 'Admin navigation, Overview' }).click();
	const menu = page.getByRole('menu');
	await expect(menu.getByRole('menuitem')).toHaveCount(8);
	for (const name of ['Users', 'Teams', 'Instances', 'Submissions']) {
		await expect(menu.getByRole('menuitem', { name, exact: true })).toHaveCount(1);
	}
	await expect(menu.getByRole('menuitem', { name: 'Configuration' })).toHaveCount(0);
	await menu.getByRole('menuitem', { name: 'Manage challenges' }).click();
	await expect(
		page.getByRole('button', { name: 'Admin navigation, Manage challenges' })
	).toBeVisible();
	await expect(page.getByRole('button', { name: 'Edit Paper Planes' })).toBeVisible();
	await expect(page).toHaveTitle(/^Manage challenges \| /);
	await expect(page.getByRole('checkbox', { name: /automatic sorting/ })).toHaveCount(0);
	await page.getByRole('button', { name: 'Edit Paper Planes' }).click();
	await expect(page.getByRole('heading', { name: 'Edit challenge' })).toBeVisible();
	await expect(page).toHaveTitle(/^Edit Paper Planes \| /);
	await expect(
		page.getByRole('button', { name: 'Admin navigation, Manage challenges' })
	).toBeVisible();
	expect(configs).toEqual([]);
});

test('the mobile menu scrolls to the last admin destination on a short screen', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 480 });
	await page.goto('/admin');
	await page.getByRole('button', { name: 'Admin navigation, Overview' }).click();
	const settings = page.getByRole('menuitem', { name: 'Configuration' });
	await settings.scrollIntoViewIfNeeded();
	await expect(settings).toBeInViewport();
	await settings.click();
	await expect(page.getByText('Registration open')).toBeVisible();
});

test('category actions use the current name and wait for confirmation on a narrow screen', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	const writes: string[] = [];
	let categories: string[] = [];
	await page.route('**/api/categories', (route) => {
		const request = route.request();
		const method = request.method();
		if (method === 'GET') return route.fulfill({ json: categories });
		writes.push(method);
		const body = request.postDataJSON();
		if (method === 'POST') {
			expect(body).toEqual({ name: 'Forensics' });
			categories = [body.name];
		} else if (method === 'PATCH') {
			expect(body).toEqual({ name: 'Forensics', new_name: 'Misc' });
			categories = [body.new_name];
		} else if (method === 'DELETE') {
			expect(body).toEqual({ name: 'Misc' });
			categories = [];
		}
		return route.fulfill({ json: {} });
	});

	await page.goto('/admin/categories');
	await expect(page.getByText('No categories found.')).toBeVisible();
	const name = page.getByLabel('Category name', { exact: true });
	await name.fill('  Forensics  ');
	await name.press('Enter');
	await expect(page.getByText('1 category')).toBeVisible();
	await page.getByRole('button', { name: 'Rename Forensics' }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('button', { name: 'Rename', exact: true })).toBeDisabled();
	await dialog.getByLabel('New category name').fill(' Misc ');
	await expectLayoutFits(page);
	await dialog.getByRole('button', { name: 'Rename', exact: true }).click();
	await page.getByRole('button', { name: 'Delete Misc' }).click();
	await expect(dialog).toContainText('Misc');
	await expectLayoutFits(page);
	expect(writes).toEqual(['POST', 'PATCH']);
	await dialog.getByRole('button', { name: 'Delete category' }).click();
	await expect(page.getByText('No categories found.')).toBeVisible();
	expect(writes).toEqual(['POST', 'PATCH', 'DELETE']);
});

test('bulk actions leave the selected row and its edit control in reach', async ({ page }) => {
	await page.route('**/api/challenges', (route) =>
		route.fulfill({ json: [challenge, { ...second, category: 'Misc' }] })
	);
	for (const height of [640, 844]) {
		await page.setViewportSize({ width: 320, height });
		await page.goto('/admin/challenges');
		const edit = page.getByRole('button', { name: 'Edit Spare Change' });
		await page.getByRole('checkbox', { name: 'Select Spare Change' }).check();
		const bar = page.getByRole('group', { name: 'Selected challenges' });
		await expect(bar).toBeInViewport({ ratio: 1 });
		await expect(edit).toBeInViewport({ ratio: 1 });
		const control = await edit.boundingBox();
		expect(control!.y + control!.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);
		await expectLayoutFits(page);
		await bar.getByRole('button', { name: 'Clear selection' }).click();
		await expect(bar).toHaveCount(0);
	}
});

test('an author can set a global position across categories on mobile', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	const misc = { ...second, category: 'Misc' };
	let cards = [challenge, misc];
	let writes = 0;
	await page.route('**/api/challenges', (route) => route.fulfill({ json: cards }));
	await page.route('**/api/challenges/order', (route) => {
		expect(route.request().method()).toBe('PATCH');
		expect(route.request().postDataJSON()).toEqual({ chall_id: 2, new_order: 1 });
		writes++;
		cards = [
			{ ...challenge, sort_order: 2 },
			{ ...misc, sort_order: 1 }
		];
		return route.fulfill({ json: {} });
	});

	await page.goto('/admin/challenges');
	const links = page.locator('tbody a');
	await expect(links).toHaveText(['Paper Planes', 'Spare Change']);
	await page.getByRole('button', { name: 'Drag to reorder Spare Change' }).click();
	const dialog = page.getByRole('dialog', { name: 'Set challenge position' });
	const position = dialog.getByRole('spinbutton', { name: 'Global position (1 to 2)' });
	await expect(position).toHaveValue('2');
	await position.fill('1');
	await expect(dialog).toContainText('Before Paper Planes (Web)');
	await expectLayoutFits(page);
	expect(writes).toBe(0);
	await dialog.getByRole('button', { name: 'Move challenge' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(links).toHaveText(['Spare Change', 'Paper Planes']);
	await page.reload();
	await expect(links).toHaveText(['Spare Change', 'Paper Planes']);
	await page.getByRole('button', { name: 'Toggle Misc category' }).click();
	await expect(links).toHaveText(['Paper Planes']);
	expect(writes).toBe(1);
});

test('challenge rows reorder by drag and visibility changes only after confirmation', async ({
	page
}) => {
	await page.setViewportSize({ width: 1440, height: 940 });
	let cards = [challenge, second];
	const writes: string[] = [];
	await page.route('**/api/challenges', (route) => route.fulfill({ json: cards }));
	await page.route('**/api/challenges/order', (route) => {
		expect(route.request().postDataJSON()).toEqual({ chall_id: 1, new_order: 2 });
		writes.push('order');
		cards = [
			{ ...second, sort_order: 1 },
			{ ...challenge, sort_order: 2 }
		];
		return route.fulfill({ json: {} });
	});
	await page.route('**/api/challenges/hidden', (route) => {
		expect(route.request().postDataJSON()).toEqual({ chall_ids: [1] });
		writes.push('visibility');
		cards[1] = { ...cards[1], hidden: true };
		return route.fulfill({ json: {} });
	});
	await page.goto('/admin/challenges');
	await page
		.getByRole('button', { name: 'Drag to reorder Paper Planes' })
		.dragTo(page.getByRole('row').filter({ hasText: 'Spare Change' }));
	await expect(page.locator('tbody a')).toHaveText(['Spare Change', 'Paper Planes']);
	const visibility = page.getByRole('button', { name: 'Visible. Click to hide Paper Planes' });
	await visibility.click();
	await expect(page.getByRole('dialog')).toContainText('Paper Planes');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(writes).toEqual(['order']);
	await visibility.click();
	await page.getByRole('button', { name: 'Hide', exact: true }).click();
	await expect(page.getByText('0 visible · 2 hidden')).toBeVisible();
	expect(writes).toEqual(['order', 'visibility']);
});

test('an author can update a static hash domain and edit a flag in place', async ({ page }) => {
	const oldFlag = randomUUID();
	const newFlag = randomUUID();
	const writes: string[] = [];
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	await page.route('**/api/challenges/1', (route) =>
		route.fulfill({
			json: {
				...challenge,
				instance_type: 'Static',
				image: '',
				hash_domain: false,
				flags: [{ flag: oldFlag, regex: false }]
			}
		})
	);
	await page.route('**/api/challenges', (route) => {
		if (route.request().method() === 'GET') return route.fallback();
		writes.push(route.request().method() + ' challenges');
		expect(route.request().postDataJSON()).toMatchObject({
			chall_id: 1,
			instance_type: 'Static',
			hash_domain: true
		});
		return route.fulfill({ json: {} });
	});
	await page.route('**/api/flags', (route) => {
		writes.push(route.request().method() + ' flags');
		expect(route.request().postDataJSON()).toEqual({
			chall_id: 1,
			flag: oldFlag,
			new_flag: newFlag,
			regex: true
		});
		return route.fulfill({ json: {} });
	});
	await page.goto('/admin/challenges/1/edit');
	await page.getByRole('button', { name: 'Deployment', exact: true }).click();
	await page.getByRole('checkbox', { name: 'Hash domain' }).check();
	await page.getByRole('button', { name: 'Flags', exact: true }).click();
	await page.getByRole('textbox', { name: 'Flag 1', exact: true }).fill(newFlag);
	await page.getByRole('checkbox', { name: /Regex/ }).check();
	await page.getByRole('button', { name: 'Update challenge' }).click();
	await expect(page).toHaveURL(/\/admin\/challenges$/);
	expect(writes).toEqual(['PATCH challenges', 'PATCH flags']);
});

test('editing across all four panels preserves the draft and submits each change once', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 760 });
	const flag = randomUUID();
	const calls: string[] = [];
	await page.route('**/api/challenges', (route) => {
		if (route.request().method() === 'GET') return route.fallback();
		calls.push('update');
		expect(route.request().postDataJSON()).toMatchObject({
			chall_id: 1,
			name: 'Revised Planes',
			category: 'Web',
			hidden: true,
			max_points: 600,
			authors: ['Luna', 'Kai'],
			tags: ['intro', 'tutorial'],
			author_tags: ['review'],
			image: 'app:latest',
			port: 8080,
			envs: { MODE: 'test', PORT: '8080' }
		});
		return route.fulfill({ json: {} });
	});
	await page.route('**/api/flags', (route) => {
		calls.push('flag');
		expect(route.request().postDataJSON()).toEqual({ chall_id: 1, flag, regex: false });
		return route.fulfill({ json: {} });
	});
	await page.route('**/api/attachments', (route) => {
		calls.push('files');
		expect(route.request().method()).toBe('POST');
		expect(route.request().postDataBuffer()?.toString()).toContain('example.txt');
		return route.fulfill({ json: {} });
	});
	await page.goto('/admin/challenges/1/edit');
	await page.getByLabel(/Challenge name/).fill('Revised Planes');
	await page.getByLabel(/Initial points/).fill('600');
	await page.getByRole('checkbox', { name: 'Hidden' }).check();
	await page.getByLabel(/Authors \(comma separated\)/).fill('Luna, Kai, Luna ');
	await page.getByLabel('Tags', { exact: true }).fill('intro, tutorial, tutorial');
	await page.getByLabel('Tags', { exact: true }).press('Enter');
	await page.getByLabel('Author-only tags').fill('review, review');
	await page.getByRole('button', { name: 'Flags', exact: true }).click();
	await page.getByRole('textbox', { name: 'Flag 1', exact: true }).fill(flag);
	await page.getByRole('button', { name: 'Deployment', exact: true }).click();
	await page.getByRole('button', { name: 'Add variable' }).click();
	await page.getByLabel('Environment variable key 2').fill('PORT');
	await page.getByLabel('Environment variable value 2').fill('8080');
	await page.getByLabel('Port', { exact: true }).fill('8080');
	await page.getByRole('button', { name: 'Attachments', exact: true }).click();
	await page
		.getByLabel('Upload attachments')
		.setInputFiles({ name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from('Notes') });
	await expect(page.getByText('example.txt')).toBeVisible();
	await page.getByRole('button', { name: 'Metadata', exact: true }).click();
	await expect(page.getByLabel(/Challenge name/)).toHaveValue('Revised Planes');
	await expect(page.getByText('600 pts · Web')).toBeVisible();
	await page.getByRole('button', { name: 'Update challenge' }).click();
	await expect(page).toHaveURL(/\/admin\/challenges$/);
	expect(calls).toEqual(['update', 'flag', 'files']);
});

for (const width of [390, 1440]) {
	test(`large challenge tables preserve selection, focus and order at ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 844 });
		const rows = Array.from({ length: 300 }, (_, i) => ({
			...challenge,
			name: `Puzzle ${i + 1}`,
			sort_order: i + 1,
			id: i + 1
		}));
		await page.route('**/api/challenges', (route) => route.fulfill({ json: rows }));
		const moves: unknown[] = [];
		await page.route('**/api/challenges/order', (route) => {
			moves.push(route.request().postDataJSON());
			return route.fulfill({ json: {} });
		});
		await page.goto('/admin/challenges');
		const first = page.locator('#challenge-row-1');
		const last = page.locator('#challenge-row-300');
		const headings = page
			.getByRole('table')
			.first()
			.locator('thead th[scope="col"][data-slot="table-head"]');
		await expect(headings).toHaveText([
			'Order',
			'Select',
			'ID',
			'Name',
			'Tags',
			'Author tags',
			'Visible',
			'Points',
			'Solves',
			'Actions'
		]);
		await expect(headings.first().locator('span')).toHaveClass('sr-only');
		const check = (id: number) =>
			page.getByRole('checkbox', { name: `Select Puzzle ${id}`, exact: true });
		await check(1).press('Enter');
		await expect(check(1)).not.toBeChecked();
		await check(1).press('Space');
		await expect(check(1)).toBeChecked();
		await expect(check(1)).toHaveAttribute('data-state', 'checked');
		await expect(check(1).locator('[data-slot="checkbox-indicator"] svg')).toBeVisible();
		await check(1).press('Space');
		await expect(check(1)).not.toBeChecked();
		await expect(check(1)).toHaveAttribute('data-state', 'unchecked');
		await check(1).click();
		await check(1).focus();
		expect(await page.getByRole('checkbox').count()).toBeLessThan(48);
		await last.scrollIntoViewIfNeeded();
		await expect(check(300)).toBeInViewport();
		await expect(check(1)).toBeFocused();
		await check(300).click();
		await expect(check(1)).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Toggle hidden (2)' })).toBeVisible();
		await last.getByRole('button', { name: 'Drag to reorder Puzzle 300' }).press('Alt+ArrowUp');
		await expect.poll(() => moves).toEqual([{ chall_id: 300, new_order: 299 }]);
		await first.scrollIntoViewIfNeeded();
		await expect(check(1)).toBeChecked();
		await expect(check(300)).toHaveCount(0);
		expect(await page.getByRole('checkbox').count()).toBeLessThan(48);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	});
}

function menuAsset() {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	) as Record<string, { file: string; name?: string }>;
	const asset = Object.values(manifest).find(({ name }) => name === 'menus');
	if (!asset) throw new Error('Missing production menus chunk');
	return '/' + asset.file;
}

test('only the visible admin navigation is mounted when crossing the sidebar breakpoint', async ({
	page
}) => {
	const asset = menuAsset();
	let downloads = 0;
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === asset) downloads++;
	});
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/admin');
	const menu = page.locator('button[aria-label="Admin navigation, Overview"]');
	const sidebar = page.locator('aside nav[aria-label="Admin navigation"]');
	await expect(sidebar).toBeVisible();
	await expect(menu).toHaveCount(0);
	expect(downloads).toBe(0);
	await page.setViewportSize({ width: 1279, height: 900 });
	await expect(menu).toBeVisible();
	await expect(sidebar).toHaveCount(0);
	await expect.poll(() => downloads).toBe(1);
	await menu.focus();
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('menuitem', { name: 'Overview' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(menu).toBeFocused();
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(sidebar.locator('a[aria-current=page]')).toHaveText('Overview');
	await expect(menu).toHaveCount(0);
	await page.setViewportSize({ width: 390, height: 844 });
	await menu.click();
	await expect(page.getByRole('menu')).toBeVisible();
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(page.getByRole('menu')).toHaveCount(0);
	await expect(sidebar).toBeVisible();
	await expect(sidebar.locator('a[aria-current=page]')).toHaveText('Overview');
	await expect(page).toHaveURL(/\/admin$/);
	expect(downloads).toBe(1);
});

test('compact admin navigation supports dragging onto an item on the first press', async ({
	page
}) => {
	await page.setViewportSize({ width: 1024, height: 900 });
	await page.goto('/admin');
	const trigger = page.getByRole('button', { name: 'Admin navigation, Overview' });
	await trigger.click({ modifiers: ['Control'] });
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('menu')).toHaveCount(0);
	await trigger.hover();
	await page.mouse.down();
	try {
		const item = page.getByRole('menuitem', { name: 'Manage challenges' });
		await expect(item).toBeVisible();
		await item.hover();
	} finally {
		await page.mouse.up();
	}
	await expect(page.getByRole('button', { name: 'Edit Paper Planes' })).toBeVisible();
	await expect(page.getByRole('menu')).toHaveCount(0);
});

test('compact admin navigation accepts a first click without pointer events', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/admin');
	const trigger = page.getByRole('button', { name: 'Admin navigation, Overview' });
	await trigger.evaluate((button: HTMLButtonElement) => button.click());
	await expect(page.getByRole('menuitem', { name: 'Overview' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(trigger).toBeFocused();
});

test.describe('admin navigation on touch screens', () => {
	test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

	test('a first tap opens the menu and a second tap opens the chosen view', async ({ page }) => {
		await page.goto('/admin');
		await page.getByRole('button', { name: 'Admin navigation, Overview' }).tap();
		await page.getByRole('menuitem', { name: 'Manage challenges' }).tap();
		await expect(page.getByRole('button', { name: 'Edit Paper Planes' })).toBeVisible();
		await expect(page.getByRole('menu')).toHaveCount(0);
	});
});

async function pauseMenuDownload(page: Page) {
	await page.setViewportSize({ width: 390, height: 844 });
	const chunk = '**' + menuAsset();
	let release!: () => void;
	const paused = new Promise<void>((resolve) => (release = resolve));
	await page.route(chunk, async (route) => {
		await paused;
		await route.continue();
	});
	const trigger = page.getByRole('button', { name: 'Admin navigation, Overview' });
	await page.goto('/admin', { waitUntil: 'domcontentloaded' });
	const loaded = page.waitForResponse(chunk);
	return { trigger, release, loaded };
}

test('ArrowDown keeps a pending compact menu open and focuses its first item', async ({ page }) => {
	const { trigger, release, loaded } = await pauseMenuDownload(page);
	try {
		await trigger.press('ArrowDown');
		await trigger.press('ArrowDown');
		await expect(trigger).toHaveAttribute('aria-busy', 'true');
	} finally {
		release();
	}
	await (await loaded).finished();
	await expect(page.getByRole('menuitem', { name: 'Overview' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(trigger).toBeFocused();
});

test('a late admin menu download respects Escape, blur and a switch to desktop', async ({
	page
}) => {
	const { trigger, release, loaded } = await pauseMenuDownload(page);
	try {
		await trigger.press('Enter');
		await expect(trigger).toHaveAttribute('aria-busy', 'true');
		await trigger.press('Escape');
		await expect(trigger).toHaveAttribute('aria-busy', 'false');
		await trigger.press('Space');
		await expect(trigger).toHaveAttribute('aria-busy', 'true');
		await page.keyboard.press('Tab');
		await expect(trigger).toHaveAttribute('aria-busy', 'false');
		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-busy', 'true');
		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-busy', 'false');
		await trigger.press('ArrowDown');
		await expect(trigger).toHaveAttribute('aria-busy', 'true');
		await page.setViewportSize({ width: 1280, height: 900 });
		await expect(trigger).toHaveCount(0);
	} finally {
		release();
	}
	await (await loaded).finished();
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('menu')).toHaveCount(0);
	await trigger.press('Enter');
	await expect(page.getByRole('menuitem', { name: 'Overview' })).toBeFocused();
});

test('allowed admin destinations remain accessible after a menu download failure', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { ...admin, role: 'Author' } }));
	await page.route('**' + menuAsset(), (route) => route.abort());
	await page.goto('/admin');
	await page.getByRole('button', { name: 'Admin navigation, Overview' }).press('Enter');
	const links = page.getByRole('navigation', { name: 'Admin navigation' });
	await expect(links.getByRole('link', { name: 'Overview' })).toBeFocused();
	await expect(links.getByRole('link')).toHaveCount(8);
	await expect(links.getByRole('link', { name: 'Configuration' })).toHaveCount(0);
	await links.getByRole('link', { name: 'Manage challenges' }).click();
	await expect(page.getByRole('button', { name: 'Edit Paper Planes' })).toBeVisible();
});
