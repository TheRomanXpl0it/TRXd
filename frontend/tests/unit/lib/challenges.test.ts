import { beforeEach, describe, expect, it, vi } from 'vitest';
import { challengeSolvesQuery } from '$lib/utils/challenge-solves';

const api = vi.hoisted(() => vi.fn());

vi.mock('$lib/api', () => ({ api }));

import {
	createChallenge,
	deleteChallenge,
	getChallenge,
	getChallenges,
	getSolves,
	groupByCategory,
	moveChallenge,
	updateChallenge,
	updateChallengeOrder
} from '$lib/challenges';

describe('frontend challenge requests', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		api.mockResolvedValue(undefined);
	});

	it('posts only the fields accepted on create and handles a plain OK response', async () => {
		api.mockResolvedValueOnce('OK');
		await expect(createChallenge('Paper Planes', 'Web', 500)).resolves.toBeUndefined();
		expect(api).toHaveBeenCalledWith('/challenges', {
			headers: { 'content-type': 'application/json' },
			method: 'POST',
			body: JSON.stringify({ name: 'Paper Planes', category: 'Web', max_points: 500 })
		});
	});

	it('encodes deployment variables as a nested object in the update request', async () => {
		const envs = { PORT: '8080', MODE: 'preview', EMPTY: '' };
		await updateChallenge({ chall_id: 42, envs, max_cpu: '0' });
		expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ chall_id: 42, envs, max_cpu: '0' });
	});

	it('uses API order for automatic sorting and global positions for fixed order', () => {
		const rows = [
			{ id: 8, category: 'Web', sort_order: 4 },
			{ id: 9, category: '2', sort_order: 1 },
			{ id: 1, category: 'Web', sort_order: 2 },
			{ id: 2, category: 'Crypto', sort_order: 3 }
		];
		const groups = groupByCategory(rows);
		expect(groups.map(([category]) => category)).toEqual(['Web', '2', 'Crypto']);
		expect(groups[0][1].map((row) => row.id)).toEqual([8, 1]);
		const fixed = groupByCategory(rows, true);
		expect(fixed.map(([category]) => category)).toEqual(['2', 'Web', 'Crypto']);
		expect(fixed[1][1].map((row) => row.id)).toEqual([1, 8]);
		expect(rows.map((item) => item.id)).toEqual([8, 9, 1, 2]);
	});

	it('shifts interleaved categories and uses the updated global rank for the next move', () => {
		const rows = [
			{ id: 3, category: 'Web', sort_order: 4 },
			{ id: 4, category: 'Logic', sort_order: 2 },
			{ id: 1, category: 'Web', sort_order: 1 },
			{ id: 2, category: 'Web', sort_order: 3 },
			{ id: 5, category: 'Logic', sort_order: 5 }
		];
		const web = groupByCategory(rows, true)[0][1];
		const down = moveChallenge(rows, web, 1, 3)!;
		expect(down.order).toBe(4);
		expect(down.updated.map((item) => item.id)).toEqual([4, 2, 3, 1, 5]);
		expect(down.updated.map((item) => item.sort_order)).toEqual([1, 2, 3, 4, 5]);
		expect(down.updated[4]).toBe(rows[4]);
		const groups = groupByCategory(down.updated, true);
		expect(groups.map(([category]) => category)).toEqual(['Logic', 'Web']);
		const up = moveChallenge(down.updated, groups[1][1], 1, 2)!;
		expect(up.order).toBe(2);
		expect(up.updated.map((item) => item.id)).toEqual([4, 1, 2, 3, 5]);
		expect(up.updated.map((item) => item.sort_order)).toEqual([1, 2, 3, 4, 5]);
		expect(moveChallenge(rows, web, 1, 4)).toBeNull();
		expect(rows.map((item) => item.sort_order)).toEqual([4, 2, 1, 3, 5]);
	});

	it('keeps unranked player entries in API order without guessing global positions', () => {
		const rows = [
			{ id: 8, category: 'Web' },
			{ id: 2, category: 'Web' }
		];
		expect(groupByCategory(rows, true)).toEqual([['Web', rows]]);
		expect(moveChallenge(rows, rows, 8, 2)).toBeNull();
	});

	it('sends a numeric challenge ID when deleting a challenge', async () => {
		await deleteChallenge(42);

		expect(api).toHaveBeenCalledWith('/challenges', {
			headers: { 'content-type': 'application/json' },
			method: 'DELETE',
			body: JSON.stringify({ chall_id: 42 })
		});
		expect(JSON.parse(api.mock.calls[0][1].body).chall_id).toBeTypeOf('number');
	});

	it('preserves author tags and the requested ID from the admin detail endpoint', async () => {
		const routeFetch = vi.fn<typeof fetch>();
		api.mockResolvedValue({ name: 'Web Challenge', tags: ['web'], author_tags: ['review'] });

		expect(await getChallenge('42', routeFetch)).toEqual({
			id: 42,
			name: 'Web Challenge',
			tags: ['web'],
			author_tags: ['review']
		});
		expect(api).toHaveBeenCalledWith('/challenges/42', {}, routeFetch);
	});

	it('keeps author tags optional in the challenge list for players', async () => {
		api.mockResolvedValue([{ id: 42, tags: ['web'] }]);

		expect(await getChallenges()).toEqual([{ id: 42, tags: ['web'] }]);
		expect(api).toHaveBeenCalledWith('/challenges');
	});

	it('anchors instance timeouts to the response time so cached data cannot extend them', async () => {
		const receivedAt = Date.now();
		const clock = vi.spyOn(Date, 'now').mockReturnValue(receivedAt);
		try {
			api.mockResolvedValue([
				{ id: 8, timeout: 15 },
				{ id: 3, timeout: 0 }
			]);
			const rows = await getChallenges();
			clock.mockReturnValue(receivedAt + 10_000);
			expect(rows[0].instanceExpiresAt! - Date.now()).toBe(5_000);
			expect(rows[1].instanceExpiresAt).toBeUndefined();
		} finally {
			clock.mockRestore();
		}
	});

	it('keeps already ordered solves and uses a stable order for corrections', async () => {
		const rows = [
			'invalid',
			'2026-12-01T10:00:00.0019Z',
			'2026-12-01T10:00:00.0011Z',
			'2026-12-01T12:00:00Z'
		].map((timestamp, id) => ({ id, timestamp, name: String(id) }));
		api.mockResolvedValueOnce(rows);
		const query = challengeSolvesQuery(42, rows.length);
		expect((await query.queryFn()).rows).toBe(rows);
		const unordered = Object.freeze([rows[3], rows[1], rows[0], rows[2]]);
		api.mockResolvedValueOnce(unordered);
		expect(await query.queryFn()).toEqual({ count: rows.length, rows });
	});

	it('loads solves through the player-accessible solves endpoint', async () => {
		const solves = [{ id: 7, name: 'Team', timestamp: '2026-10-25T10:00:00Z' }];
		api.mockResolvedValue(solves);

		expect(await getSolves(42)).toEqual(solves);
		expect(api).toHaveBeenCalledWith('/challenges/42/solves');
	});

	it.each([undefined, [], ['review']])(
		'sends optional author tags without changing public tags: %j',
		async (authorTags) => {
			await updateChallenge({ chall_id: 42, tags: ['web'], author_tags: authorTags });

			const body = JSON.parse(api.mock.calls[0][1].body);
			expect(api.mock.calls[0][0]).toBe('/challenges');
			expect(api.mock.calls[0][1].method).toBe('PATCH');
			expect(body.tags).toEqual(['web']);
			if (authorTags === undefined) expect(body).not.toHaveProperty('author_tags');
			else expect(body.author_tags).toEqual(authorTags);
		}
	);

	it('sends challenge ID and new order to /challenges/order', async () => {
		await updateChallengeOrder(12, 3);

		expect(api).toHaveBeenCalledWith('/challenges/order', {
			headers: { 'content-type': 'application/json' },
			method: 'PATCH',
			body: JSON.stringify({ chall_id: 12, new_order: 3 })
		});
	});
});
