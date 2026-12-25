import { getSolves } from '$lib/challenges';

export function challengeSolvesQuery(id: number, count?: number) {
	return {
		queryKey: ['challenge-solves', id],
		networkMode: 'offlineFirst' as const,
		retry: false,
		queryFn: async () => {
			const rows = (await getSolves(id))
				.map((solve) => ({ solve, time: Date.parse(solve.timestamp) || 0 }))
				.sort((a, b) => a.time - b.time)
				.map(({ solve }) => solve);
			return { count, rows };
		}
	};
}
