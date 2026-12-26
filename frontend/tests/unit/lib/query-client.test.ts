import { QueryObserver } from '@tanstack/svelte-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '$lib/query-client';

describe('profile cache lifetime', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		queryClient.clear();
		vi.useRealTimers();
	});

	it.each([{ key: ['user', 42, false] }, { key: ['user', 17, true] }, { key: ['team', 17] }])(
		'retains $key while observed and for one minute after leaving',
		({ key }) => {
			const profile = { solves: [{ id: 1 }] };
			queryClient.setQueryData(key, profile);
			const observer = new QueryObserver(queryClient, {
				queryKey: key,
				queryFn: () => profile,
				staleTime: 10_000
			});
			const unsubscribe = observer.subscribe(vi.fn());
			try {
				vi.advanceTimersByTime(65_000);
				expect(queryClient.getQueryData(key)).toEqual(profile);
			} finally {
				unsubscribe();
			}

			vi.advanceTimersByTime(59_999);
			expect(queryClient.getQueryData(key)).toEqual(profile);
			vi.advanceTimersByTime(1);
			expect(queryClient.getQueryState(key)).toBeUndefined();
		}
	);

	it('keeps the five-minute lifetime for directories and other queries', () => {
		const keys = [['users', 1, 20, false, false], ['teams', 1, 20], ['challenges']];
		for (const key of keys) queryClient.setQueryData(key, []);
		vi.advanceTimersByTime(299_999);
		for (const key of keys) expect(queryClient.getQueryData(key)).toEqual([]);
		vi.advanceTimersByTime(1);
		for (const key of keys) expect(queryClient.getQueryState(key)).toBeUndefined();
	});
});
