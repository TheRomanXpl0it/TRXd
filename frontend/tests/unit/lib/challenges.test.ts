import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => vi.fn());

vi.mock('$lib/api', () => ({ api }));

import {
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

	it('keeps API category and item order, including numeric category names', () => {
		const rows = [
			{ id: 8, category: 'Web', sort_order: 2 },
			{ id: 9, category: '2', sort_order: 1 },
			{ id: 1, category: 'Web', sort_order: 1 },
			{ id: 2, category: 'Crypto', sort_order: 1 }
		];
		const groups = groupByCategory(rows);
		expect(groups.map(([category]) => category)).toEqual(['Web', '2', 'Crypto']);
		expect(groups[0][1].map((row) => row.id)).toEqual([8, 1]);
		expect(groupByCategory(rows, true)[0][1].map((row) => row.id)).toEqual([1, 8]);
	});

	it('moves in both directions without changing other categories or duplicating positions', () => {
		const items = [1, 2, 3].map((id) => ({ id, category: 'Web', sort_order: id }));
		const other = { id: 4, category: 'Logic', sort_order: 1 };
		const rows = [items[0], other, items[1], items[2]];
		const down = moveChallenge(rows, items, 1, 3)!;
		expect(down.order).toBe(3);
		expect(down.updated.map((item) => item.id)).toEqual([2, 4, 3, 1]);
		expect(down.updated[1]).toBe(other);
		const ordered = groupByCategory(down.updated, true)[0][1];
		expect(ordered.map((item) => item.sort_order)).toEqual([1, 2, 3]);
		expect(moveChallenge(down.updated, ordered, 1, 2)?.updated).toEqual(rows);
		expect(moveChallenge(rows, items, 1, other.id)).toBeNull();
		expect(rows.map((item) => item.id)).toEqual([1, 4, 2, 3]);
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
