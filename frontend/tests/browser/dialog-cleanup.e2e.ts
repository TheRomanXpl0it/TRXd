import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.beforeEach(async ({ page }) => {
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
					solves: 1,
					tags: [],
					description: '**Flight instructions**'
				}
			]
		})
	);
});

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
	const open = page.getByRole('button', { name: 'View details for Paper Planes' });
	const dialog = page.getByRole('dialog');
	try {
		await page.goto('/challenges');
		await open.click();
		const status = dialog.getByRole('status', { name: 'Loading description' });
		await expect(status).toBeVisible();
		await expect(status.locator('[data-slot="skeleton"][aria-hidden="true"]')).toHaveCount(2);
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
	await expectDialogsReleased(page);
});

test('closing a challenge before deferred listeners attach releases the dialog', async ({
	page
}) => {
	await page.route('**/api/challenges/42/solves', (route) =>
		route.fulfill({ json: [{ id: 7, name: 'Pilots', timestamp: '2026-01-01T00:00:00Z' }] })
	);
	await page.goto('/challenges?id=42');
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('tab', { name: 'Solves' }).click();
	await expect(dialog.getByRole('link', { name: 'Pilots' })).toBeVisible();
	await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	await dialog.waitFor({ state: 'detached' });

	const card = page.getByRole('button', { name: 'View details for Paper Planes' });
	for (let i = 0; i < 5; i++) {
		// React to DOM mutations in the same task. Waiting for Playwright's
		// actionability checks would give the listener timer time to run.
		await card.evaluate(async (button) => {
			function whenAdded(selector: string) {
				return new Promise<HTMLElement>((resolve) => {
					const observer = new MutationObserver(() => {
						const element = document.querySelector<HTMLElement>(selector);
						if (!element) return;
						observer.disconnect();
						resolve(element);
					});
					observer.observe(document.body, { childList: true, subtree: true });
				});
			}
			const solves = whenAdded('[role="dialog"] [aria-label="View 1 solve"]');
			(button as HTMLElement).click();
			const link = await solves;
			const row = whenAdded('[role="dialog"] tbody tr a');
			link.click();
			await row;
			document.querySelector<HTMLElement>('[role="dialog"] [aria-label="Close"]')!.click();
		});
		await dialog.waitFor({ state: 'detached' });
	}
	// Release the last real click target, then leave via client navigation.
	// Reloading the document would discard any leaked listeners with it.
	await page.route('**/api/teams?**', (route) =>
		route.fulfill({ json: { total: 1, teams: [{ id: 7, name: 'Pilots', score: 100 }] } })
	);
	await page
		.getByRole('navigation', { name: 'Main navigation' })
		.getByRole('link', { name: 'Teams', exact: true })
		.click();
	await expect(page.locator('#directory-table')).toContainText('Pilots');
	expect(
		await page.evaluate(
			() =>
				(globalThis as typeof globalThis & { bitsDismissableLayers: Map<unknown, unknown> })
					.bitsDismissableLayers.size
		)
	).toBe(0);
	await expectDialogsReleased(page, 0);
});

async function expectDialogsReleased(page: Page, allowed = 1) {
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
		.toBeLessThanOrEqual(allowed);
	expect(await page.pageErrors()).toEqual([]);
}
