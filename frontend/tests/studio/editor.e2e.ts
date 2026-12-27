import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readZip } from '../../studio/zip';

const editor = pathToFileURL(resolve('studio-build/index.html')).href;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const preview = (page: Page) => page.frameLocator('iframe');
const importFile = (page: Page, name: string, buffer: Buffer) =>
	page.getByLabel('Import profile file').setInputFiles({
		name,
		buffer,
		mimeType: name.endsWith('zip') ? 'application/zip' : 'application/json'
	});
async function openStudio(page: Page) {
	await page.goto(editor);
	await expect(page.getByText('Saved locally', { exact: true })).toBeAttached();
}
async function downloadFile(page: Page, format: 'ZIP' | 'JSON') {
	await button(page, 'Export').click();
	const download = page.waitForEvent('download');
	await page
		.getByRole('button', { name: format === 'ZIP' ? /^Branding ZIP/ : /^Profile JSON/ })
		.click();
	const file = await download;
	expect(file.suggestedFilename()).toBe(format === 'ZIP' ? 'branding.zip' : 'event.json');
	return readFile(await file.path());
}

test('the offline editor previews five player pages without HTTP traffic', async ({ page }) => {
	const issues: string[] = [];
	page.on('pageerror', (e) => issues.push(e.message));
	page.on('request', (request) => {
		if (/^https?:/.test(request.url())) issues.push(request.url());
	});
	await openStudio(page);
	await expect(page.locator('#embedded')).toHaveCount(0);
	const frame = preview(page);
	await expect(frame.locator('[data-template="rome"]')).toBeVisible();
	await page.getByLabel('Event name').fill('Orbit CTF');
	await expect(frame.locator('header h1')).toContainText('Orbit CTF');
	await button(page, 'Theme').click();
	await button(page, 'Arctic preset').click();
	await expect(frame.locator('html')).toHaveCSS('--brand-primary', '#2584ed');
	await page.getByLabel('primary hex').fill('#6d28d9');
	await page.getByLabel('primary hex').blur();
	await expect(frame.locator('html')).toHaveCSS('--brand-primary', '#6d28d9');
	await button(page, 'Light mode').click();
	await expect(frame.locator('html')).not.toHaveClass(/dark/);
	await button(page, 'Phone').click();
	await expect(page.locator('iframe')).toHaveAttribute('width', '390');
	await button(page, 'Expand preview').click();
	await expect(button(page, 'Close expanded preview')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(button(page, 'Expand preview')).toBeVisible();
	for (const [key, text] of [
		['landing', 'ORBIT CTF'],
		['signIn', 'Welcome back'],
		['challenges', 'Paper Planes'],
		['scoreboard', 'Score history']
	]) {
		await page.getByLabel('Preview page').selectOption(key);
		await expect(frame.locator('body')).toContainText(text, { ignoreCase: true });
	}
	// Studio must keep its own flag artwork when the app loads flags by URL.
	for (const code of ['IT', 'GB', 'US']) {
		const flag = frame.locator('#scoreboard-table img[alt="' + code + ' flag"]').first();
		await expect(flag).toHaveAttribute('src', /^data:image\/svg\+xml,/);
		await flag.scrollIntoViewIfNeeded();
		await expect
			.poll(() => flag.evaluate((img: HTMLImageElement) => img.naturalWidth))
			.toBeGreaterThan(0);
	}
	await button(page, 'Home').click();
	for (const [label, id] of [
		['Minimal', 'minimal'],
		['Terminal', 'terminal'],
		['Banner', 'banner'],
		['Pixel Rome', 'rome']
	]) {
		await button(page, label).click();
		await expect(frame.locator('header[data-template="' + id + '"]')).toBeVisible();
	}
	expect(issues).toEqual([]);
});

test('live text edits leave preview colors alone and theme controls update immediately', async ({
	page
}) => {
	await openStudio(page);
	const frame = preview(page);
	const root = frame.locator('html');
	await expect(frame.locator('header h1')).toBeVisible();
	const writes = await root.evaluateHandle((element) => {
		const names: string[] = [];
		const set = element.style.setProperty.bind(element.style);
		element.style.setProperty = (name, value, priority) => {
			if (name.startsWith('--brand-')) names.push(name);
			set(name, value, priority);
		};
		return names;
	});
	await page.getByLabel('Event name').fill('Orbit Café · 東京');
	await expect(frame.locator('header h1')).toContainText('Orbit Café · 東京');
	expect(await writes.jsonValue()).toEqual([]);
	await button(page, 'Theme').click();
	await button(page, 'Arctic preset').click();
	await expect(root).toHaveCSS('--brand-primary', '#2584ed');
	expect(await writes.jsonValue()).toContain('--brand-primary');
	await page.getByLabel('Corner radius').fill('19');
	await expect(root).toHaveCSS('--brand-radius', '19px');
	await page.getByRole('button', { name: /Mono/ }).click();
	await expect(root).toHaveCSS('--brand-font', /monospace/);
	await button(page, 'Light mode').click();
	await expect(root).toHaveCSS('color-scheme', 'light');
});

test('previews optional sections, reorders prizes and undoes individual button actions', async ({
	page
}) => {
	await openStudio(page);
	const frame = preview(page);
	await button(page, 'Rules').click();
	await page.getByLabel('Rules in Markdown').fill('Stay **respectful**.');
	await expect(frame.locator('#rules strong')).toHaveText('respectful');
	await expect(frame.locator('#rules')).toBeInViewport();
	await button(page, 'Prizes').click();
	await button(page, 'Add prize').click();
	await button(page, 'Add prize').click();
	const places = frame.locator('#prizes h3');
	await expect(places).toHaveText(['Place 1', 'Place 2']);
	await button(page, 'Move Prize 2 up').click();
	await expect(places).toHaveText(['Place 2', 'Place 1']);
	await button(page, 'Undo').click();
	await expect(places).toHaveText(['Place 1', 'Place 2']);
	await button(page, 'Sponsors').click();
	await button(page, 'Add sponsor').click();
	await page.getByLabel('Name', { exact: true }).fill('Orbit');
	await expect(frame.locator('#sponsors h3')).toHaveText('Orbit');
	await expect(frame.locator('#sponsors')).toBeInViewport();
	await button(page, 'Home').click();
	await expect(frame.locator('header h1')).toBeInViewport();
});

test('saves local edits, restores history and manages independent profiles on mobile', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await openStudio(page);
	const title = page.locator('.inspector').getByLabel('Event name', { exact: true });
	const original = await title.inputValue();
	await title.fill('Orbit CTF');
	await button(page, 'Undo').click();
	await expect(title).toHaveValue(original);
	await button(page, 'Redo').click();
	await expect(title).toHaveValue('Orbit CTF');
	await expect(page.getByText('Saved locally', { exact: true })).toBeAttached();
	await page.reload();
	await expect(title).toHaveValue('Orbit CTF');
	await button(page, 'Event profiles').click();
	await button(page, 'Duplicate current event').click();
	await button(page, 'Duplicate').click();
	await expect(title).toHaveValue('Orbit CTF copy');
	await button(page, 'Event profiles').click();
	await button(page, 'Delete current event').click();
	await button(page, 'Delete event').click();
	await expect(title).toHaveValue('Orbit CTF');
	await button(page, 'Event profiles').click();
	await button(page, 'New event').click();
	await page.getByRole('dialog').getByLabel('Event name').fill('Metro CTF');
	await button(page, 'Create event').click();
	await button(page, 'Preview').click();
	await expect(preview(page).locator('[data-template="minimal"] h1')).toContainText('Metro CTF');
	await button(page, 'Edit').click();
	await button(page, 'Event profiles').click();
	await page.getByRole('button', { name: /^Orbit CTF/ }).click();
	await expect(title).toHaveValue('Orbit CTF');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('validates edits, preserves the current draft on failed import, and opens an older profile', async ({
	page
}) => {
	await openStudio(page);
	const title = page.getByLabel('Event name');
	const original = await title.inputValue();
	await importFile(page, 'bad.json', Buffer.from('{'));
	await expect(page.getByText(/valid event profile/)).toBeVisible();
	await expect(title).toHaveValue(original);
	await title.fill('');
	await button(page, 'Export').click();
	await expect(page.getByRole('alert')).toHaveText('Enter an event name.');
	await expect(page.getByRole('button', { name: /^Branding ZIP/ })).toBeDisabled();
	await button(page, 'Close dialog').click();
	await importFile(
		page,
		'site-content.json',
		Buffer.from(JSON.stringify({ brand: { shortName: 'Legacy' } }))
	);
	await expect(title).toHaveValue('Legacy');
	await button(page, 'Reset section').click();
	await page.getByRole('dialog').getByRole('button', { name: 'Reset section' }).click();
	await expect(title).toHaveValue(original);
});

async function serveProfile(
	player: Page,
	overlay: ReturnType<typeof readZip>,
	keepOriginalHTML = false
) {
	const mime: Record<string, string> = {
		'.css': 'text/css',
		'.html': 'text/html',
		'.js': 'application/javascript',
		'.png': 'image/png',
		'.json': 'application/json',
		'.ico': 'image/x-icon',
		'.svg': 'image/svg+xml'
	};
	const requests: string[] = [];
	const errors: string[] = [];
	player.on('pageerror', (err) => errors.push(err.message));
	await player.route('http://studio.test/**', async (route) => {
		const url = new URL(route.request().url());
		requests.push(url.pathname);
		if (url.pathname === '/api/info')
			return route.fulfill({
				json: { user_mode: false, start_time: new Date(Date.now() + 60_000).toISOString() }
			});
		const file = ['/', '/home'].includes(url.pathname) ? 'index.html' : url.pathname.slice(1);
		const bundled = keepOriginalHTML && file === 'index.html' ? undefined : overlay[file];
		const body = bundled
			? Buffer.from(bundled)
			: await readFile(resolve('build', file)).catch(() => undefined);
		if (!body) return route.fulfill({ status: 404 });
		return route.fulfill({ body, contentType: mime[extname(file)] });
	});
	return { requests, errors };
}

test('exports and reimports images and runs the actual player with both deployment options', async ({
	page,
	context
}) => {
	await openStudio(page);
	await page.getByLabel('Event name').fill('Orbit CTF');
	await page.getByLabel('Browser title').fill('Orbit & Friends');
	await page.locator('input[aria-label="Upload Event logo"]').setInputFiles('static/trx.svg');
	await expect(button(page, 'Reset Event logo')).toBeVisible();
	await button(page, 'Ember preset').click();
	await button(page, 'Home').click();
	await button(page, 'Terminal').click();
	const json = await downloadFile(page, 'JSON');
	expect(JSON.parse(json.toString()).brand.logo).toMatch(/^data:image\/png/);
	const archive = await downloadFile(page, 'ZIP');
	const overlay = readZip(archive);
	const config = JSON.parse(new TextDecoder().decode(overlay['site-content.json']));
	expect(config.brand.logo).toMatch(/^\/branding\/logo-.*\.png$/);
	expect(overlay[config.brand.logo.slice(1)].length).toBeGreaterThan(0);
	await button(page, 'Brand').click();
	await page.getByLabel('Event name').fill('Other');
	await importFile(page, 'branding.zip', archive);
	await expect(page.getByLabel('Event name')).toHaveValue('Orbit CTF');
	await expect(button(page, 'Reset Event logo')).toBeVisible();
	await importFile(page, 'event.json', json);
	await expect(page.getByText('Imported as a new profile.')).toBeVisible();
	await expect(preview(page).locator('[data-template="terminal"]')).toBeVisible();

	for (const keepOriginalHTML of [false, true]) {
		const player = await context.newPage();
		const { requests, errors } = await serveProfile(player, overlay, keepOriginalHTML);
		await player.goto('http://studio.test/home');
		await expect(player.locator('header[data-template="terminal"] h1')).toContainText('Orbit CTF');
		await expect(player).toHaveTitle('Orbit & Friends');
		await expect(player.locator('html')).toHaveCSS('--brand-primary', '#f26634');
		await expect(player.locator('img[src="' + config.brand.logo + '"]').first()).toHaveJSProperty(
			'complete',
			true
		);
		expect(requests.filter((url) => url === '/theme.js')).toHaveLength(1);
		expect(requests).toContain(config.brand.logo);
		expect(requests).not.toContain('/site-content.json');
		expect(errors).toEqual([]);
		await player.close();
	}
});

test('a training ZIP serves both player pages without event details or timers', async ({
	page,
	context
}) => {
	await openStudio(page);
	await button(page, 'Training').click();
	await button(page, 'Home').click();
	await page.getByLabel('Separate landing page').check();
	await page.getByLabel('Button link').fill('/signUp');
	const overlay = readZip(await downloadFile(page, 'ZIP'));
	const config = JSON.parse(new TextDecoder().decode(overlay['site-content.json']));
	expect(config.features.trainingMode).toBe(true);
	expect(config).not.toHaveProperty('training');
	const player = await context.newPage();
	const { errors } = await serveProfile(player, overlay);
	for (const url of ['/', '/home']) {
		await player.goto('http://studio.test' + url);
		await expect(player).toHaveURL('http://studio.test' + url);
		await expect(player.getByText('Training platform', { exact: true })).toBeVisible();
		await expect(player.getByRole('link', { name: /^Start practicing$/i })).toHaveAttribute(
			'href',
			'/signUp'
		);
		await expect(player.getByRole('timer')).toHaveCount(0);
		await expect(player.locator('#details, #prizes')).toHaveCount(0);
		await expect(player.getByText(/^(Topics|Level|Format|Prizes|Timeline)$/i)).toHaveCount(0);
		await expect(player.locator('body')).not.toContainText(/Schedule|Duration|Jeopardy CTF/i);
	}
	expect(errors).toEqual([]);
	await player.close();
});
