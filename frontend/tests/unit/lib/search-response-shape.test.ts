import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authState } from '$lib/stores/auth';
import { getTeamByEmail, getTeamByName, getTeams } from '$lib/team';
import { getUserByEmail, getUserByName, getUserData, getUsers } from '$lib/user';

const apiMock = vi.hoisted(() => vi.fn());

vi.mock('$lib/api', () => ({
	api: apiMock
}));

describe('search response parsing', () => {
	beforeEach(() => {
		apiMock.mockReset();
		authState.userMode = false;
	});

	it('accepts a direct user object from /users/search', async () => {
		apiMock.mockResolvedValue({
			id: 1,
			name: 'admin',
			email: 'admin@example.com',
			role: 'Admin'
		});

		await expect(getUserByEmail('admin@example.com')).resolves.toEqual([
			expect.objectContaining({
				id: 1,
				email: 'admin@example.com'
			})
		]);
	});

	it('accepts the array returned by /users/search and preserves every user', async () => {
		apiMock.mockResolvedValue([
			{ id: 2, name: 'alice', email: 'alice@example.com', role: 'Player' },
			{ id: 3, name: 'alicia', email: 'alicia@example.com', role: 'Author' }
		]);

		await expect(getUserByName('ali')).resolves.toEqual([
			expect.objectContaining({ id: 2, name: 'alice' }),
			expect.objectContaining({ id: 3, name: 'alicia' })
		]);
	});

	it('still accepts a wrapped user array response', async () => {
		apiMock.mockResolvedValue({
			users: [{ id: 2, name: 'alice', email: 'alice@example.com', role: 'User' }]
		});

		await expect(getUserByName('alice')).resolves.toEqual([
			expect.objectContaining({
				id: 2,
				name: 'alice'
			})
		]);
	});

	it('keeps an empty user search result empty', async () => {
		apiMock.mockResolvedValue([]);

		await expect(getUserByName('missing-user')).resolves.toEqual([]);
	});

	it('normalizes an empty team list to an empty page', async () => {
		apiMock.mockResolvedValue({ teams: null, total: 0 });
		await expect(getTeams()).resolves.toMatchObject({ data: [], pagination: { total: 0 } });
	});

	it('preserves the first match when multiple team members match an email query', async () => {
		const team = { id: 3, name: 'Byte Club', email: 'river@example.org' };
		const other = { id: 9, name: 'Paper Lantern Society' };
		apiMock.mockResolvedValue([team, other, { ...team, email: 'luna@example.org' }]);
		await expect(getTeamByEmail('example.org')).resolves.toEqual([team, other]);
	});

	it('accepts a direct team object from /teams/search', async () => {
		apiMock.mockResolvedValue({
			id: 3,
			name: 'team-admin',
			email: 'team@example.com',
			role: 'Admin'
		});

		await expect(getTeamByEmail('team@example.com')).resolves.toEqual([
			expect.objectContaining({
				id: 3,
				email: 'team@example.com'
			})
		]);
	});

	it('accepts the array returned by /teams/search and preserves every team', async () => {
		apiMock.mockResolvedValue([
			{ id: 4, name: 'team-rocket', role: 'User' },
			{ id: 5, name: 'team-raccoon', role: 'User' }
		]);

		await expect(getTeamByName('team')).resolves.toEqual([
			expect.objectContaining({ id: 4, name: 'team-rocket' }),
			expect.objectContaining({ id: 5, name: 'team-raccoon' })
		]);
	});

	it('still accepts a wrapped team array response', async () => {
		apiMock.mockResolvedValue({
			teams: [{ id: 4, name: 'team-rocket', role: 'User' }]
		});

		await expect(getTeamByName('team-rocket')).resolves.toEqual([
			expect.objectContaining({
				id: 4,
				name: 'team-rocket'
			})
		]);
	});

	it('keeps an empty team search result empty in team control mode', async () => {
		authState.userMode = true;
		apiMock.mockResolvedValue([]);

		await expect(getUserByName('missing-team')).resolves.toEqual([]);
	});

	it('keeps omitted roles absent in team-mode directory results', async () => {
		const player = { id: 8, name: 'Taylor', score: 42, country: 'ITA' };
		apiMock.mockResolvedValueOnce({ total: 21, users: [player] });
		const page = await getUsers(2);
		expect(apiMock).toHaveBeenCalledWith('/users?offset=20&limit=20');
		expect(page.data).toStrictEqual([player]);
		expect(page.pagination).toMatchObject({ page: 2, total: 21 });
	});

	it('keeps solo pagination and profile IDs alongside the user ID returned by search', async () => {
		authState.userMode = true;
		const player = { id: 8, name: 'Taylor' };
		const account = { ...player, user_id: 13, role: 'Author' };
		apiMock
			.mockResolvedValueOnce({ total: 21, teams: [player] })
			.mockResolvedValueOnce(account)
			.mockResolvedValueOnce([account]);
		await expect(getUsers(2)).resolves.toMatchObject({
			data: [{ ...player, role: 'User' }],
			pagination: { page: 2, total: 21 }
		});
		expect(apiMock).toHaveBeenLastCalledWith('/teams?offset=20&limit=20');
		await expect(getUserData(player.id)).resolves.toEqual(account);
		await expect(getUserByEmail('taylor@example.org')).resolves.toEqual([account]);
	});
});
