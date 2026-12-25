import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('closing a challenge during Markdown loading releases old dialogs', async ({ page }) => {
	const manifest = JSON.parse(
		readFileSync('.svelte-kit/output/client/.vite/manifest.json', 'utf8')
	);
	const renderer = manifest['src/lib/utils/markdown.ts'].file;
	let release!: () => void;
	const pending = new Promise<void>((done) => (release = done));
	await page.route('**/' + renderer, async (route) => {
		await pending;
		await route.continue();
	});
	await page.route('**/api/info', (route) =>
		route.fulfill({ json: { id: 8, role: 'Player', team_id: 17, user_mode: false } })
	);
	await page.route('**/api/challenges', (route) =>
		route.fulfill({
			json: [
				{
					id: 42,
					name: 'Paper Planes',
					category: 'Web',
					points: 100,
					tags: [],
					description: '**Flight instructions**'
				}
			]
		})
	);
	const open = page.getByRole('button', { name: 'View details for Paper Planes' });
	const dialog = page.getByRole('dialog');
	try {
		await page.goto('/challenges');
		await open.click();
		await expect(dialog.getByRole('status', { name: 'Loading description' })).toBeVisible();
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'detached' });
	} finally {
		release();
	}
	for (let i = 0; i < 5; i++) {
		await open.click();
		await expect(dialog.locator('strong')).toHaveText('Flight instructions');
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'detached' });
	}
	// Allow pending focus and transition cleanup to finish. The most recent
	// keyboard event can still reference its target until the next event.
	await expect
		.poll(async () => {
			const cdp = await page.context().newCDPSession(page);
			try {
				await cdp.send('HeapProfiler.collectGarbage');
				await cdp.send('DOM.enable');
				const { detachedNodes } = await cdp.send('DOM.getDetachedDomNodes');
				return detachedNodes.filter(({ treeNode }) =>
					treeNode.attributes?.includes('dialog-content')
				).length;
			} finally {
				await cdp.detach();
			}
		})
		.toBeLessThanOrEqual(1);
	expect(await page.pageErrors()).toEqual([]);
});
