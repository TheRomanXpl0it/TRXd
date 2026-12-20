import { expect, test } from '@playwright/test';
import content from '../../static/site-content.json' with { type: 'json' };

for (const colorScheme of ['light', 'dark'] as const) {
	test(
		'home fits phones and desktops in ' + colorScheme + ' mode without extra API calls',
		async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			const requests: string[] = [];
			await page.route('**/api/**', (route) => {
				requests.push(new URL(route.request().url()).pathname);
				return route.fulfill({ json: { user_mode: false } });
			});
			await page.goto(content.features.noLandingPage ? '/' : '/home');
			await expect(page).toHaveURL(/\/home$/);
			const main = page.getByRole('main');
			const title = main.getByRole('heading', { level: 1 });
			await expect(title).toHaveAccessibleName(content.home.heroTitle || content.brand.shortName);
			await expect(title).toHaveText(content.home.heroTitle || content.brand.shortName);
			const primary = main.getByRole('link').first();
			await expect(primary).toBeVisible();
			for (const [width, height] of [
				[1920, 1080],
				[1440, 900],
				[1280, 720],
				[1024, 768],
				[900, 720],
				[832, 640],
				[768, 1024],
				[480, 800],
				[390, 844],
				[360, 740],
				[320, 640]
			]) {
				await page.setViewportSize({ width, height });
				await expect(primary).toBeInViewport({ ratio: 1 });
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					)
				).toBeLessThanOrEqual(0);
				await expect(page.locator('canvas')).toHaveCount(0);
				if (process.env.TRXD_HOME_SCREENSHOTS) {
					await page.screenshot({
						path: '.svelte-kit/trxd-home-' + colorScheme + '-' + width + '.png',
						fullPage: true
					});
				}
			}
			expect(requests).toEqual(['/api/info']);
			expect(await page.pageErrors()).toEqual([]);
		}
	);
}

test('the event clock switches from start to finish without reloading', async ({ page }) => {
	test.skip(content.features.hideCountdown, 'Countdown disabled by the event');
	const start = Date.UTC(2026, 3, 24, 19);
	await page.clock.install({ time: start - 60_000 });
	await page.clock.pauseAt(start - 2000);
	await page.route('**/api/info', (route) =>
		route.fulfill({
			json: {
				start_time: new Date(start).toISOString(),
				end_time: new Date(start + 48 * 3_600_000).toISOString()
			}
		})
	);
	await page.goto('/home');
	const timer = page.getByRole('timer');
	await expect(timer).toHaveText('Starts in 00:00:02');
	await page.clock.fastForward(2_000);
	await expect(timer).toHaveText('Ends in 2d 00:00:00');
	await page.clock.fastForward(48 * 3_600_000);
	await expect(timer).toHaveCount(0);
	await expect(page.getByText('Event ended', { exact: true })).toBeVisible();
});
