import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { importBranding } from '../../studio/packaging';

test('edit the original, paste artwork, keep the artwork on the homepage and preserve both export formats', async ({
	page
}) => {
	const btn = (name: string) => page.getByRole('button', { name, exact: true });
	await page.goto(pathToFileURL(resolve('studio-build/index.html')).href);
	const preview = page.frameLocator('iframe');
	await expect(preview.locator('.scene svg')).toBeVisible();
	await btn('Home').click();
	const editor = page.getByLabel('Colosseum SVG');
	await btn('Edit original').click();
	await expect(editor).toHaveValue(/rome-arch/);
	await btn('Apply SVG').click();
	const img = preview.locator('.scene img');
	await expect(img).toBeVisible();
	expect(await img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="#22aacc"/></svg>';
	await editor.fill(svg);
	await btn('Apply SVG').click();
	await expect(img).toHaveAttribute('src', /22aacc/);
	await editor.fill('<svg><path>');
	await btn('Apply SVG').click();
	await expect(page.getByText(/Paste a complete SVG/)).toBeVisible();
	await expect(img).toHaveAttribute('src', /22aacc/);
	for (const invalid of [
		'<svg OnLoad=""/>',
		'<svg xmlns:ui="urn:ui"><rect/><g><circle cx="5" ui:onClick=""/></g></svg>'
	]) {
		await editor.fill(invalid);
		await btn('Apply SVG').click();
		await expect(page.getByText(/without scripts, HTML or event handlers/)).toBeVisible();
		await expect(img).toHaveAttribute('src', /22aacc/);
	}
	await editor.fill(svg);
	await page.getByLabel('Preview page').selectOption('scoreboard');
	await expect(preview.getByRole('img', { name: 'Score history' })).toBeVisible();
	await expect(preview.locator('img[src*="22aacc"]')).toHaveCount(0);
	for (const name of [/^Profile JSON/, /^Branding ZIP/]) {
		await btn('Export').click();
		const result = page.waitForEvent('download');
		await page.getByRole('button', { name }).click();
		const dl = await result;
		expect(importBranding(await readFile(await dl.path())).home.sceneSvg).toBe(svg);
	}
	await page.getByLabel('Preview page').selectOption('home');
	await btn('Home').click();
	await btn('Reset').click();
	await expect(preview.locator('.scene svg')).toBeVisible();
	await btn('Undo').click();
	await expect(img).toHaveAttribute('src', /22aacc/);
});
