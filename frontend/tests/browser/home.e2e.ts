import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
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
			if (await main.locator('[data-template="rome"]').count()) {
				const bays = main.locator('use[href^="#rome-arch-"]');
				await expect(bays).toHaveCount(16);
				expect(
					await bays.evaluateAll((items) =>
						items.every((bay) => bay.getBoundingClientRect().height > 0)
					)
				).toBe(true);
			}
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

test('mobile links remain usable when the drawer cannot load', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { user_mode: false } }));
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	await page.route('**/' + manifest['src/lib/components/ui/sheet/index.ts'].file, (route) =>
		route.abort()
	);
	await page.goto('/home');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });
	const button = nav.getByRole('button', { name: 'Open navigation' });
	await button.press('Enter');
	await expect(nav.getByRole('link', { name: 'Challenges' })).toBeVisible();
	await button.press('Escape');
	await expect(nav.getByRole('link', { name: 'Challenges' })).toHaveCount(0);
	expect(await page.pageErrors()).toEqual([]);
});

test('Escape cancels the first profile menu request on a slow connection', async ({ page }) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 5, role: 'Player', name: 'Alex', user_mode: true } })
	);
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const chunk = '**/' + manifest['src/lib/components/AccountMenu.svelte'].file;
	let resume!: () => void;
	const paused = new Promise<void>((resolve) => (resume = resolve));
	await page.route(chunk, async (route) => {
		await paused;
		await route.continue();
	});
	await page.goto('/home');
	const avatar = page.getByRole('button', { name: 'Alex', exact: true });
	const loaded = page.waitForResponse(chunk);
	await avatar.press('Enter');
	await expect(avatar).toHaveAttribute('aria-busy', 'true');
	await avatar.press('Escape');
	await expect(avatar).toHaveAttribute('aria-busy', 'false');
	resume();
	await loaded;
	await expect(avatar).toBeFocused();
	await expect(page.getByRole('menu')).toHaveCount(0);
	await avatar.press('Enter');
	await expect(page.getByRole('menuitem', { name: 'View profile' })).toBeFocused();
	expect(await page.pageErrors()).toEqual([]);
});

test('guest navigation opens on the first keypress and restores focus on close', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/api/info', (route) => route.fulfill({ json: { user_mode: false } }));
	await page.goto('/home');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });
	await expect(nav.getByRole('link', { name: 'Sign in' })).toBeVisible();
	const trigger = nav.getByRole('button', { name: 'Open navigation' });
	await trigger.press('Enter');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('link', { name: 'Challenges' })).toBeFocused();
	await expect(dialog.getByRole('link', { name: 'Teams' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(trigger).toBeFocused();
	await trigger.click();
	await expect(dialog.getByRole('link', { name: 'Scoreboard' })).toBeVisible();
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(trigger).toBeFocused();
	expect(await page.pageErrors()).toEqual([]);
});

test('phone navigation and desktop links keep the same player destinations after resizing', async ({
	page
}) => {
	await page.setViewportSize({ width: 767, height: 844 });
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 5, team_id: 17, role: 'Player', name: 'Luna', user_mode: false } })
	);
	await page.goto('/home');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });
	await expect(nav.getByRole('button', { name: 'Luna' })).toBeVisible();
	const links = 'a[href="/scoreboard"], a[href="/challenges"], a[href="/teams"], a[href="/users"]';
	const desktop = nav.locator(links);
	const expected = ['Challenges', 'Scoreboard', 'Teams'];
	for (let i = 0; i < 2; i++) {
		await expect(desktop).toHaveCount(0);
		const trigger = nav.getByRole('button', { name: 'Open navigation' });
		await trigger.press('Enter');
		const drawer = page.getByRole('dialog');
		await expect(drawer.locator(links)).toHaveText(expected);
		await page.keyboard.press('Escape');
		await expect(drawer).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await page.setViewportSize({ width: 768, height: 844 });
		await expect(desktop).toHaveText(expected);
		await expect(desktop.first()).toBeVisible();
		await page.setViewportSize({ width: 767, height: 844 });
	}
	await expect(desktop).toHaveCount(0);
	expect(await page.pageErrors()).toEqual([]);
});

test('the mobile profile button stays clickable after the drawer releases its pointer lock', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 5, role: 'Player', team_id: 12, name: 'Alex', user_mode: false } })
	);
	await page.goto('/home');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });
	const button = nav.getByRole('button', { name: 'Alex', exact: true });
	const artwork = button.locator('svg g[mask]');
	await expect(artwork).toHaveCSS('pointer-events', 'none');
	for (let i = 0; i < 2; i++) {
		await nav.getByRole('button', { name: 'Open navigation' }).click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await expect(artwork).toHaveCSS('pointer-events', 'none');
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(artwork).toHaveCSS('pointer-events', 'none');
	}
	await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none');
	const icon = await button.locator('svg').boundingBox();
	expect(icon).not.toBeNull();
	await page.mouse.click(icon!.x + icon!.width / 2, icon!.y + icon!.height / 2);
	await expect(page.getByRole('menuitem', { name: 'View profile' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(button).toBeFocused();
	expect(await page.pageErrors()).toEqual([]);
});

test('signed-in Home keeps the profile menu interactive without loading it on entry', async ({
	page
}) => {
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 5, role: 'Player', team_id: 12, name: 'Alex', user_mode: false } })
	);
	await page.goto('/home');
	const avatar = page.getByRole('button', { name: 'Alex', exact: true });
	await expect(avatar).toBeVisible();
	await avatar.press('ArrowDown');
	const profile = page.getByRole('menuitem', { name: 'View profile' });
	await expect(profile).toBeVisible();
	await expect(profile).toBeFocused();
	await expect(page.getByRole('menuitem', { name: 'View team' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Admin dashboard' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(avatar).toBeFocused();
	await avatar.click();
	await expect(profile).toBeVisible();
	expect(await page.pageErrors()).toEqual([]);
});
