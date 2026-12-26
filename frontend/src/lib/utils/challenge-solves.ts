import { getSolves } from '$lib/challenges';
import type { Solve } from '$lib/types';

const time = (solve: Solve) => Date.parse(solve.timestamp) || 0;

function chronological(rows: Solve[]) {
	// Keep ordered responses intact. For unordered lists, preserve server order on ties.
	let previous = -Infinity;
	for (const solve of rows) {
		const current = time(solve);
		if (current < previous) {
			return rows
				.map((solve) => ({ solve, time: time(solve) }))
				.sort((a, b) => a.time - b.time)
				.map(({ solve }) => solve);
		}
		previous = current;
	}
	return rows;
}

export function challengeSolvesQuery(id: number, count?: number) {
	return {
		queryKey: ['challenge-solves', id],
		networkMode: 'offlineFirst' as const,
		retry: false,
		queryFn: async () => ({ count, rows: chronological(await getSolves(id)) })
	};
}
