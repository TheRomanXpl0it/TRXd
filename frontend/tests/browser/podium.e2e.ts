import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const card = { id: 8, name: 'Paper Planes', category: 'Web', tags: [], points: 100 };
const player = {
	id: 41,
	role: 'Player',
	name: 'Luna',
	team_id: 17,
	user_mode: false,
	start_time: '2025-01-01T00:00:00Z'
};

function solves(ids: number[]) {
	return ids.map((id, i) => ({
		id,
		name: `Entry ${id}`,
		timestamp: new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString()
	}));
}

async function submit(page: Page, flag: string) {
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Enter flag').fill(flag);
	await dialog.getByRole('button', { name: 'Submit flag' }).click();
	await expect(dialog.getByText('Challenge solved!')).toBeVisible();
	await page.keyboard.press('Escape');
}

test.afterEach(async ({ page }) => {
	expect(await page.pageErrors()).toEqual([]);
});

for (const solo of [false, true]) {
	test(`a new third solve in ${solo ? 'solo' : 'team'} mode shares the Solves tab request`, async ({
		page
	}) => {
		const flag = randomUUID();
		let solved = false;
		let requests = 0;
		await page.route('**/api/**', (route) => {
			const endpoint = new URL(route.request().url()).pathname;
			if (endpoint === '/api/info') return route.fulfill({ json: { ...player, user_mode: solo } });
			if (endpoint === '/api/challenges')
				return route.fulfill({
					json: [{ ...card, solved, first_blood: false, solves: solved ? 3 : 2 }]
				});
			if (endpoint === '/api/submissions') {
				expect(route.request().method()).toBe('POST');
				expect(route.request().postDataJSON()).toEqual({ flag, chall_id: card.id });
				solved = true;
				return route.fulfill({ json: { status: 'Correct', first_blood: false } });
			}
			if (endpoint === '/api/challenges/8/solves') {
				requests++;
				return route.fulfill({ json: solves([player.id, 9, player.team_id]).reverse() });
			}
			throw new Error('Unexpected request to ' + endpoint);
		});

		await page.goto('/challenges');
		const button = page.getByRole('button', { name: /View details for Paper Planes/ });
		await button.click();
		expect(requests).toBe(0);
		await submit(page, flag);
		await expect(button).toHaveAttribute('data-place', '3');
		await expect(button).toHaveAccessibleDescription(/Third blood earned/);
		expect(requests).toBe(1);
		await button.click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('tab', { name: 'Solves' }).click();
		await expect(dialog.locator('tbody tr').last()).toContainText('Entry 17');
		await page.reload();
		await expect(button).toHaveAttribute('data-place', '3');
		expect(requests).toBe(1);
	});
}

test('a second solve needs no extra request and a revoked solve clears the saved place', async ({
	page
}) => {
	const flag = randomUUID();
	let solved = false;
	let count = 1;
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		if (endpoint === '/api/info') return route.fulfill({ json: player });
		if (endpoint === '/api/challenges')
			return route.fulfill({ json: [{ ...card, solved, first_blood: false, solves: count }] });
		if (endpoint === '/api/submissions') {
			expect(route.request().postDataJSON()).toEqual({ flag, chall_id: card.id });
			solved = true;
			count = 2;
			return route.fulfill({ json: { status: 'Correct', first_blood: false } });
		}
		throw new Error('Unexpected request to ' + endpoint);
	});
	await page.goto('/challenges');
	const button = page.getByRole('button', { name: /View details for Paper Planes/ });
	await button.click();
	await submit(page, flag);
	await expect(button).toHaveAttribute('data-place', '2');
	await expect(button).toHaveAccessibleDescription(/Second blood earned/);
	count = 7;
	await page.reload();
	await expect(button).toContainText('7 solves');
	await expect(button).toHaveAttribute('data-place', '2');
	solved = false;
	await page.getByRole('button', { name: 'Refresh challenges' }).click();
	await expect(button).toHaveAccessibleName('View details for Paper Planes');
	solved = true;
	await page.reload();
	await expect(button).toHaveAccessibleName('View details for Paper Planes, solved');
	await expect(button).not.toHaveAttribute('data-place');
});

test('existing solves are checked on demand and remembered only for this event and team', async ({
	page
}) => {
	let viewer = { ...player };
	let requests = 0;
	await page.route('**/api/**', (route) => {
		const endpoint = new URL(route.request().url()).pathname;
		if (endpoint === '/api/info') return route.fulfill({ json: viewer });
		if (endpoint === '/api/challenges')
			return route.fulfill({
				json: [{ ...card, solved: true, first_blood: false, solves: 4 }]
			});
		if (endpoint === '/api/challenges/8/solves') {
			requests++;
			return route.fulfill({ json: solves([5, player.team_id, 9, 21]) });
		}
		throw new Error('Unexpected request to ' + endpoint);
	});
	await page.goto('/challenges');
	const button = page.getByRole('button', { name: /View details for Paper Planes/ });
	await button.click();
	expect(requests).toBe(0);
	await page.getByRole('tab', { name: 'Solves' }).click();
	await expect(page.getByRole('dialog').getByRole('link', { name: 'Entry 17' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(button).toHaveAttribute('data-place', '2');
	for (viewer of [
		{ ...player, team_id: 5 },
		{ ...player, start_time: '2025-02-01T00:00:00Z' }
	]) {
		await page.reload();
		await expect(button).toBeVisible();
		await expect(button).not.toHaveAttribute('data-place');
	}
	viewer = player;
	await page.reload();
	await expect(button).toHaveAttribute('data-place', '2');
	expect(requests).toBe(1);
});
