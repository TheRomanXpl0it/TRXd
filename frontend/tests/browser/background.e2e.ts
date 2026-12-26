import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.clock.install();
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		switch (endpoint) {
			case '/api/info':
				return route.fulfill({
					json: { id: 8, name: 'Luna', role: 'Player', team_id: 17, user_mode: false }
				});
			case '/api/challenges':
			case '/api/scoreboard/graph':
				return route.fulfill({ json: [] });
			case '/api/scoreboard':
				return route.fulfill({ json: { teams: [], total: 0 } });
			default:
				throw new Error('Unexpected request to ' + endpoint);
		}
	});
});

const canvas = (page: Page) => page.locator('canvas#pixel-bg');
const frame = (page: Page) => canvas(page).evaluate((el: HTMLCanvasElement) => el.toDataURL());

async function checkCanvas(page: Page) {
	const background = canvas(page);
	await expect(background).toBeVisible();
	await expect(background).toHaveAttribute('aria-hidden', 'true');
	await expect(background).toHaveCSS('pointer-events', 'none');
	await expect(background).toHaveCSS('filter', 'none');
	await expect
		.poll(() =>
			background.evaluate((el: HTMLCanvasElement) => {
				const { width, height } = el;
				if (!width || !height || width >= innerWidth || height >= innerHeight) return false;
				const pixels = el.getContext('2d')!.getImageData(0, 0, width, height).data;
				return pixels.some((channel, i) => i % 4 === 3 && channel > 0);
			})
		)
		.toBe(true);
}

async function checkMotion(page: Page, moving: boolean) {
	const before = await frame(page);
	await page.clock.runFor(750);
	expect((await frame(page)) !== before, 'Did the background advance?').toBe(moving);
}

// Chromium delivers media changes on its rendering clock, independently of
// Playwright's simulated interval clock. Wait for the change before advancing it.
async function setReducedMotion(page: Page, reduced: boolean) {
	const update = await page.evaluateHandle((reduced) => {
		const media = matchMedia('(prefers-reduced-motion: reduce)');
		const ready = new Promise<void>((resolve) => {
			if (media.matches === reduced) resolve();
			else media.addEventListener('change', () => resolve(), { once: true });
		});
		return { ready };
	}, reduced);
	await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
	await update.evaluate(({ ready }) => ready);
	await update.dispose();
}

test('a still background redraws on navigation and phone resize without a full-screen filter', async ({
	page
}) => {
	await page.goto('/challenges');
	await checkCanvas(page);
	await checkMotion(page, false);
	const challenges = await frame(page);
	const originalCanvas = await canvas(page).elementHandle();
	const opacity = () => canvas(page).evaluate((el) => Number(getComputedStyle(el).opacity));
	const originalOpacity = await opacity();
	await page.getByRole('navigation').getByRole('link', { name: 'Scoreboard' }).click();
	await expect(page).toHaveURL(/\/scoreboard$/);
	expect(await canvas(page).evaluate((node, mounted) => node === mounted, originalCanvas)).toBe(
		true
	);
	await originalCanvas?.dispose();
	await checkCanvas(page);
	await expect.poll(opacity).toBeLessThan(originalOpacity);
	await expect.poll(async () => (await frame(page)) !== challenges).toBe(true);
	await checkMotion(page, false);

	const width = () => canvas(page).evaluate((el: HTMLCanvasElement) => el.width);
	const desktop = await width();
	await page.setViewportSize({ width: 360, height: 740 });
	await expect.poll(width).toBeLessThan(desktop);
	await checkCanvas(page);
	await checkMotion(page, false);
	await setReducedMotion(page, false);
	await checkMotion(page, true);
});

test('a phone resize keeps the pattern seed sequence in a production build', async ({ page }) => {
	await page.setViewportSize({ width: 384, height: 768 });
	await page.goto('/challenges');
	await checkCanvas(page);
	const draws = await page.evaluateHandle(() => {
		const random = Math.random;
		let calls = 0;
		Math.random = () => {
			calls++;
			return random();
		};
		return () => calls;
	});

	// A shorter viewport crops the old cells. The scratch grid still takes
	// one draw for each remaining cell, even after production minification.
	await page.setViewportSize({ width: 384, height: 752 });
	await expect.poll(() => canvas(page).evaluate((el: HTMLCanvasElement) => el.height)).toBe(47 * 8);
	expect(await draws.evaluate((read) => read())).toBeGreaterThanOrEqual(24 * 47);
	await draws.dispose();
});

test('Game of Life pauses in a hidden tab and respects changes to reduced motion', async ({
	page
}) => {
	async function setHidden(hidden: boolean) {
		await page.evaluate((hidden) => {
			Object.defineProperties(document, {
				hidden: { configurable: true, value: hidden },
				visibilityState: { configurable: true, value: hidden ? 'hidden' : 'visible' }
			});
			document.dispatchEvent(new Event('visibilitychange'));
		}, hidden);
	}

	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/challenges');
	await checkCanvas(page);
	await checkMotion(page, true);
	await setHidden(true);
	await checkMotion(page, false);
	await setHidden(false);
	await checkMotion(page, true);
	await setReducedMotion(page, true);
	await checkMotion(page, false);
});
