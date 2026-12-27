import { expect, test } from '@playwright/test';

for (const action of ['Start', 'Renew']) {
	test(`${action} Instance refreshes stale team access without repeating the request`, async ({
		page
	}) => {
		const renew = action === 'Renew';
		const challenge = {
			id: 5,
			name: 'Paper Planes',
			category: 'Web',
			instance_type: 'Container',
			instance: true,
			renewable: true,
			...(renew && { instance_host: 'box.example.org', instance_port: 31337, timeout: 600 })
		};
		let reads = 0;
		let writes = 0;
		await page.route('**/api/info', (route) => {
			reads++;
			return route.fulfill({
				json: {
					id: 41,
					name: 'Luna',
					role: 'Author',
					user_mode: !renew,
					team_id: writes ? null : 17
				}
			});
		});
		await page.route('**/api/challenges', (route) => route.fulfill({ json: [challenge] }));
		await page.route('**/api/instances', (route) => {
			expect(route.request().method()).toBe(renew ? 'PATCH' : 'POST');
			expect(route.request().postDataJSON()).toEqual({ chall_id: challenge.id });
			writes++;
			return route.fulfill({ status: 403, json: { error: 'Forbidden' } });
		});
		await page.goto('/challenges?id=5');
		const dialog = page.getByRole('dialog');
		const control = dialog.getByRole('button', { name: action + ' Instance' });
		await control.click();
		if (renew) {
			await expect(dialog.getByRole('link', { name: 'Join or create a team' })).toHaveAttribute(
				'href',
				'/team?redirect=%2Fchallenges%3Fid%3D5'
			);
		} else {
			await expect(dialog.getByText(/missing its solo entry/)).toBeVisible();
		}
		await expect(control).toHaveCount(0);
		await expect(dialog.getByRole('button', { name: 'Check flag' })).toBeVisible();
		expect(writes).toBe(1);
		expect(reads).toBe(2);
		expect(await page.pageErrors()).toEqual([]);
	});
}
