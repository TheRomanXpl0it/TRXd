import type { QueryClient } from '@tanstack/svelte-query';
import type { Challenge, PaginatedResponse } from '$lib/types';

type ChallengeCache = Challenge[] | PaginatedResponse<Challenge> | null | undefined;

// Scores and category badges are computed from the current challenges and player solves.
export function invalidateResults(client: QueryClient) {
	for (const key of [
		'challenges',
		'challenge-solves',
		'user',
		'users',
		'team',
		'teams',
		'scoreboard',
		'scoreboard-graph'
	]) {
		void client.invalidateQueries({ queryKey: [key] });
	}
}

export function instanceDeadline(timeout?: number | null, receivedAt = Date.now()) {
	return timeout && timeout > 0 ? receivedAt + timeout * 1000 : undefined;
}

export function updateChallengeCache(
	cache: ChallengeCache,
	challengeId: number | string,
	patch: Partial<Challenge>
): ChallengeCache {
	const mergeChallenge = (challenge: Challenge) =>
		String(challenge.id) === String(challengeId) ? { ...challenge, ...patch } : challenge;

	if (Array.isArray(cache)) {
		return cache.map(mergeChallenge);
	}

	if (cache && Array.isArray(cache.data)) {
		return {
			...cache,
			data: cache.data.map(mergeChallenge)
		};
	}

	return cache;
}
