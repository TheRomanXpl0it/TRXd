import { expect, test } from '@playwright/test';

test('mobile home fills the screen with or without vertical scrolling', async ({ page }) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 8, role: 'Admin', name: 'Luna', user_mode: false } })
	);
	await page.goto('/home');
	await expect(page.getByRole('button', { name: 'Luna' })).toBeVisible();
	const navbar = page.getByRole('navigation', { name: 'Main navigation' });
	const hero = page.getByRole('main').locator('header.cover');

	for (const width of [320, 375, 435]) {
		for (const height of [1080, 640]) {
			await page.setViewportSize({ width, height });
			const size = await page.evaluate(() => {
				const root = document.documentElement;
				return {
					gutter: getComputedStyle(root).scrollbarGutter,
					width: root.clientWidth,
					content: root.scrollWidth,
					scrolls: root.scrollHeight > innerHeight
				};
			});
			// Overlay scrollbars can hide an incorrectly reserved gutter in headless runs.
			expect(size.gutter).toBe('auto');
			expect(size.content).toBe(size.width);
			if (!size.scrolls) expect(size.width).toBe(width);
			for (const section of [navbar, hero]) {
				expect(await section.boundingBox()).toMatchObject({ x: 0, width: size.width });
			}
		}
	}
});
