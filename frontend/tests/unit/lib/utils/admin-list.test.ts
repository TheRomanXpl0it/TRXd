import { describe, expect, it, vi } from 'vitest';
import { AdminListState } from '$lib/utils/admin-list.svelte';

describe('Admin lists', () => {
	it('ignores a stale response and preserves the latest page', async () => {
		let resolve!: (value: { rows: number[]; total: number }) => void;
		const fetch = vi
			.fn<() => Promise<{ rows: number[]; total: number }>>()
			.mockReturnValueOnce(new Promise((done) => (resolve = done)))
			.mockResolvedValueOnce({ rows: [2], total: 2 });
		const list = new AdminListState(fetch, 1);
		const older = list.load();
		await list.load(2);
		resolve({ rows: [1], total: 1 });
		await older;
		expect(list.page).toBe(2);
		expect(list.total).toBe(2);
		expect(list.rows).toEqual([2]);
		expect(list.loading).toBe(false);
	});

	it('keeps visible rows and retries the failed page', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce({ rows: [1], total: 2 })
			.mockRejectedValueOnce(new Error('Unavailable'))
			.mockResolvedValueOnce({ rows: [2], total: 2 });
		const list = new AdminListState(fetch, 1);
		await list.load();
		await list.load(2);
		expect(list.error).toEqual('Unavailable');
		expect(list.rows).toEqual([1]);
		expect(list.page).toBe(1);
		await list.retry();
		expect(fetch).toHaveBeenLastCalledWith(2, 1);
		expect(list.page).toBe(2);
		expect(list.error).toBe('');
		expect(list.rows).toEqual([2]);
	});

	it('keeps a removed row out of view when the refresh fails', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce({ rows: [1, 2] })
			.mockRejectedValueOnce(new Error('Unavailable'));
		const list = new AdminListState(fetch);
		await list.load();
		await list.refreshAfterRemoval(1);
		expect(list.rows).toEqual([2]);
		expect(list.total).toBe(1);
		expect(list.error).toEqual('Unavailable');
	});

	it('reloads the last remaining page when a deletion empties the current one', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValueOnce({ rows: [51], total: 51 })
			.mockResolvedValueOnce({ rows: [], total: 50 })
			.mockResolvedValueOnce({ rows: [50], total: 50 });
		const list = new AdminListState(fetch, 50);
		await list.load(2);
		await list.load();
		expect(fetch.mock.calls).toEqual([
			[2, 50],
			[2, 50],
			[1, 50]
		]);
		expect(list.rows).toEqual([50]);
		expect(list.page).toBe(1);
		expect(list.loading).toBe(false);
	});
});
