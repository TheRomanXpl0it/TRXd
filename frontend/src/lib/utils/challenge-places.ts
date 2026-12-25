import type { QueryClient } from '@tanstack/svelte-query';
import { SvelteMap } from 'svelte/reactivity';
import type { Challenge, Solve } from '$lib/types';
import { challengeSolvesQuery } from '$lib/utils/challenge-solves';
import { solvePlace, type SolvePlace } from '$lib/utils/solve-place';

export function challengePlaces(
	client: QueryClient,
	teamId: number | null | undefined,
	startTime: string | null
) {
	const key = `challenge-places:${teamId}:${startTime ?? ''}`;
	const places = new SvelteMap<number, SolvePlace>();
	let latest = new Map<number, Challenge>();
	let stored: string | null = null;
	if (teamId) {
		try {
			stored = localStorage.getItem(key);
			for (const [id, place] of Object.entries(JSON.parse(stored ?? '{}'))) {
				if (place === 2 || place === 3) places.set(Number(id), place);
			}
		} catch {
			// A damaged or unavailable cache must not block challenges.
		}
	}

	function persist() {
		if (!teamId) return;
		const earned = [...places].filter(([, place]) => place !== 1);
		const value = earned.length ? JSON.stringify(Object.fromEntries(earned)) : null;
		if (value === stored) return;
		try {
			if (value) localStorage.setItem(key, value);
			else localStorage.removeItem(key);
			stored = value;
		} catch {
			// The current board still works with storage disabled.
		}
	}

	function onSolves(id: number, rows: Solve[]) {
		const challenge = latest.get(id);
		if (!challenge?.solved) return;
		const place = solvePlace(challenge, teamId, rows);
		if (place) places.set(id, place);
		else places.delete(id);
		persist();
	}

	function update(challenges: Challenge[]) {
		const previous = latest;
		latest = new Map(challenges.map((challenge) => [challenge.id, challenge]));
		for (const id of places.keys()) {
			if (!latest.get(id)?.solved) places.delete(id);
		}
		for (const challenge of challenges) {
			if (!challenge.solved) continue;
			const { id, solves = 0 } = challenge;
			const before = previous.get(id);
			const place = solvePlace(challenge, teamId);
			if (place) {
				places.set(id, place);
				continue;
			}
			// A saved placing cannot override a revoked first blood or a shorter list.
			if (
				places.get(id) === 1 ||
				challenge.solves_list ||
				solves < 3 ||
				solves < (before?.solves ?? 0)
			) {
				places.delete(id);
			}
			// Only a transition from unsolved can trigger a lookup. Existing solves
			// get their places from the list, this device or a visit to the Solves tab.
			if (!teamId || !before || before.solved || (before.solves ?? 0) >= 3) continue;
			if (challenge.solves_list || solves < 2) continue;
			void client
				.fetchQuery({ ...challengeSolvesQuery(id, solves), staleTime: 0 })
				.then(({ rows }) => onSolves(id, rows))
				.catch(() => {
					// The solve still stands. The Solves tab can retry the lookup.
				});
		}
		persist();
	}

	return { places, update, onSolves };
}
