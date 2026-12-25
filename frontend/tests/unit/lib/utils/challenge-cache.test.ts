import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { invalidateResults, updateChallengeCache } from '$lib/utils/challenge-cache';

it('marks cached results stale across profiles and pages without touching unrelated data', () => {
	const client = new QueryClient();
	const results = [
		['challenges'],
		['challenge-solves', 12],
		['user', 42, false],
		['users', 2, 20],
		['team', 17],
		['teams', 3, 10],
		['scoreboard', 1, 50],
		['scoreboard-graph']
	];
	for (const key of [...results, ['categories']]) client.setQueryData(key, []);
	invalidateResults(client);
	for (const key of results) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
	expect(client.getQueryState(['categories'])?.isInvalidated).toBe(false);
	client.clear();
});

describe('updateChallengeCache', () => {
	it('updates a challenge inside a raw challenge array', () => {
		const cache = [
			{ id: 1, name: 'one', timeout: 0, instance_host: null },
			{ id: 2, name: 'two', timeout: 0, instance_host: null }
		] as any;

		expect(updateChallengeCache(cache, 2, { timeout: 120, instance_host: 'box.test' })).toEqual([
			{ id: 1, name: 'one', timeout: 0, instance_host: null },
			{ id: 2, name: 'two', timeout: 120, instance_host: 'box.test' }
		]);
	});

	it('updates a challenge inside a paginated cache shape', () => {
		const cache = {
			success: true,
			data: [
				{ id: 1, name: 'one', timeout: 0, instance_port: null },
				{ id: 2, name: 'two', timeout: 0, instance_port: null }
			]
		} as any;

		expect(updateChallengeCache(cache, 1, { timeout: 45, instance_port: 31337 })).toEqual({
			success: true,
			data: [
				{ id: 1, name: 'one', timeout: 45, instance_port: 31337 },
				{ id: 2, name: 'two', timeout: 0, instance_port: null }
			]
		});
	});
});
