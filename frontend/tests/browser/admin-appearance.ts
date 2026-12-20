import { expect, type Page } from '@playwright/test';

export async function settingsStyles(page: Page, withRefresh = true) {
	await page.locator('main h2 svg').first().waitFor();
	return page.getByRole('main').evaluate((main, refreshable) => {
		const style = (selector: string) => getComputedStyle(main.querySelector(selector)!);
		const heading = style('h1');
		const panel = style('section');
		const preview = style('svg[viewBox="0 0 304 96"]');
		const refresh = refreshable ? style('button[aria-label="Refresh"]') : null;
		return {
			title: [heading.fontSize, heading.fontWeight, heading.color],
			accent: style('h2 svg').color,
			panel: [panel.backgroundColor, panel.borderRadius, panel.borderColor, panel.boxShadow],
			preview: [preview.color, preview.opacity],
			refresh: refresh && [refresh.height, refresh.borderRadius, refresh.backgroundColor]
		};
	}, withRefresh);
}

export async function expectLayoutFits(page: Page) {
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	expect(
		await page
			.locator('main table, main th, main td, [role=dialog]')
			.evaluateAll((elements) =>
				elements.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.tagName)
			)
	).toEqual([]);
}
