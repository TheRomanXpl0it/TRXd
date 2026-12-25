import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const editor = pathToFileURL(resolve('studio-build/index.html')).href;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const section = (page: Page, name: string) =>
	page
		.getByRole('navigation', { name: 'Editor sections' })
		.getByRole('button', { name, exact: true });
const mode = (page: Page, name: 'Training' | 'CTF event') =>
	page.getByRole('group', { name: 'Platform type' }).getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
	await page.goto(editor);
	await expect(page.getByText('Saved locally', { exact: true })).toBeAttached();
});

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

test('upgrades a saved event draft without losing unfinished edits', async ({ page }) => {
	await section(page, 'Prizes').click();
	await button(page, 'Add prize').click();
	await page.getByLabel('Place', { exact: true }).clear();
	await expect(page.getByText('Saved locally', { exact: true })).toBeAttached();
	// Reproduce a browser draft written before training profiles existed.
	await page.evaluate(
		() =>
			new Promise<void>((resolve, reject) => {
				const request = indexedDB.open('trxd-studio');
				request.onerror = () => reject(request.error);
				request.onsuccess = () => {
					const db = request.result;
					const tx = db.transaction('drafts', 'readwrite');
					const store = tx.objectStore('drafts');
					const current = store.getAll();
					current.onsuccess = () => {
						const [draft] = current.result;
						delete draft.content.features.trainingMode;
						store.put(draft);
					};
					tx.onabort = () => reject(tx.error);
					tx.oncomplete = () => {
						db.close();
						resolve();
					};
				};
			})
	);
	await page.reload();
	await expect(mode(page, 'CTF event')).toHaveAttribute('aria-pressed', 'true');
	await section(page, 'Prizes').click();
	await expect(page.getByLabel('Place', { exact: true })).toHaveValue('');
	await expect(page.getByLabel('Amount')).toHaveValue('');
	await section(page, 'Brand').click();
	await mode(page, 'Training').click();
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	await expect(section(page, 'Prizes')).toHaveCount(0);
});

test('switching to training hides event content on both pages and preserves the CTF draft', async ({
	page
}) => {
	const preview = page.frameLocator('iframe');
	await expect(mode(page, 'CTF event')).toHaveAttribute('aria-pressed', 'true');
	await section(page, 'Event').click();
	await page.getByLabel('Dates').fill('14 November 2027');
	await page.getByLabel('Length').fill('9 hours');
	await page.getByLabel('Competition type').fill('Team relay');
	await section(page, 'Prizes').click();
	await button(page, 'Add prize').click();
	await page.getByLabel('Amount').fill('Team trophy');
	await expect(preview.locator('#prizes')).toContainText('Team trophy');
	await expect(preview.getByRole('timer')).toBeVisible();

	await section(page, 'Brand').click();
	await mode(page, 'Training').click();
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	const rail = page.getByRole('navigation', { name: 'Editor sections' });
	await expect(
		rail.getByRole('button', { name: /^(?:Event|Training|Details|Prizes)/i })
	).toHaveCount(0);
	await section(page, 'Home').click();
	await expect(page.getByLabel('Show countdown')).toHaveCount(0);
	for (const view of ['home', 'landing']) {
		await page.getByLabel('Preview page').selectOption(view);
		const root = preview.locator(view === 'home' ? 'header[data-template]' : '#landing-page');
		await expect(root.getByText('Training platform', { exact: true })).toBeVisible();
		await expect(root.getByRole('link', { name: /^Start practicing$/i })).toBeVisible();
		await expect(preview.getByRole('timer')).toHaveCount(0);
		await expect(preview.locator('#details, #prizes')).toHaveCount(0);
		await expect(preview.getByText(/^(Topics|Level|Format)$/i)).toHaveCount(0);
		await expect(preview.locator('#preview')).not.toContainText(
			/14 November 2027|9 hours|Team relay|Team trophy|Prizes|Schedule|Duration|Timeline/i
		);
	}

	await section(page, 'Brand').click();
	await mode(page, 'CTF event').click();
	await section(page, 'Home').click();
	await expect(page.getByLabel('Show countdown')).toBeChecked();
	await expect(preview.getByRole('timer')).toBeVisible();
	await expect(preview.locator('#prizes')).toContainText('Team trophy');
	await section(page, 'Event').click();
	await expect(page.getByLabel('Dates')).toHaveValue('14 November 2027');
	await expect(page.getByLabel('Length')).toHaveValue('9 hours');
	await expect(page.getByLabel('Competition type')).toHaveValue('Team relay');
});

test('an archived training profile keeps its mode and drops obsolete details on export', async ({
	page
}) => {
	const preview = page.frameLocator('iframe');
	const archived = {
		brand: { shortName: 'Practice Room' },
		features: { trainingMode: true },
		training: { topics: 'Digital forensics', level: 'Introductory', format: 'Guided labs' }
	};
	await page.getByLabel('Import profile file').setInputFiles({
		name: 'event.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(archived))
	});
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	for (const view of ['home', 'landing']) {
		await page.getByLabel('Preview page').selectOption(view);
		const root = preview.locator(view === 'home' ? 'header[data-template]' : '#landing-page');
		await expect(root.getByText('Training platform', { exact: true })).toBeVisible();
		await expect(preview.locator('#details')).toHaveCount(0);
		await expect(preview.locator('#preview')).not.toContainText(
			/Digital forensics|Introductory|Guided labs/
		);
	}

	await expect(page.getByText('Saved locally', { exact: true })).toBeAttached();
	await page.reload();
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	await button(page, 'Export').click();
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: /^Profile JSON/ }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe('event.json');
	const buffer = await readFile(await file.path());
	const profile = JSON.parse(buffer.toString());
	expect(profile.features.trainingMode).toBe(true);
	expect(profile.brand.shortName).toBe(archived.brand.shortName);
	expect(profile).not.toHaveProperty('training');
	await mode(page, 'CTF event').click();
	await page
		.getByLabel('Import profile file')
		.setInputFiles({ name: 'event.json', mimeType: 'application/json', buffer });
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByLabel('Platform name')).toHaveValue(archived.brand.shortName);
	await expect(section(page, 'Training')).toHaveCount(0);
});

test('a new training platform is independent of the current event on mobile', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByLabel('Event name', { exact: true }).fill('Weekend CTF');
	await button(page, 'Event profiles').click();
	await button(page, 'New training platform').click();
	await page.getByRole('dialog').getByLabel('Platform name').fill('Practice Room');
	await button(page, 'Create platform').click();
	await expect(mode(page, 'Training')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.inspector').getByLabel('Platform name')).toHaveValue('Practice Room');
	await button(page, 'Preview').click();
	const preview = page.frameLocator('iframe');
	await expect(preview.locator('header h1')).toContainText('Practice Room');
	await expect(preview.getByRole('link', { name: /^Start practicing$/i })).toHaveAttribute(
		'href',
		'/challenges'
	);
	await expect(preview.locator('#details')).toHaveCount(0);
	await button(page, 'Edit').click();
	await button(page, 'Platform profiles').click();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: /^Weekend CTF/ })
		.click();
	await expect(mode(page, 'CTF event')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.inspector').getByLabel('Event name')).toHaveValue('Weekend CTF');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
