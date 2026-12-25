import type { Challenge, Solve } from '$lib/types';

export type SolvePlace = 1 | 2 | 3;

// Go timestamps can differ below the millisecond precision of Date.parse.
function solveTime(timestamp: string) {
	const parts = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d:\d\d)$/.exec(
		timestamp
	);
	if (!parts) return;
	const ms = Date.parse(parts[1] + parts[3]);
	if (!Number.isFinite(ms)) return;
	return BigInt(ms) * 1_000_000n + BigInt((parts[2] ?? '').padEnd(9, '0'));
}

export function solvePlace(
	challenge: Pick<Challenge, 'solved' | 'first_blood' | 'solves' | 'solves_list'>,
	teamId?: number | null,
	rows: Solve[] | undefined = challenge.solves_list
): SolvePlace | undefined {
	const { solved, first_blood, solves } = challenge;
	if (!solved) return;
	if (first_blood === true) return 1;
	if (!rows) return solves === 2 && first_blood === false ? 2 : undefined;
	if (!Number.isSafeInteger(teamId) || !teamId || teamId < 1 || !Array.isArray(rows)) return;
	if (solves !== undefined && (!Number.isSafeInteger(solves) || solves < 1 || solves > rows.length))
		return;

	// The API orders solves by time, but omits the submission ID used to break ties.
	// Check the fourth row too, as it can tie with third place.
	const leaders = rows.slice(0, 4);
	const index = leaders.findIndex((row) => row?.id === teamId);
	if (index < 0 || index >= 3 || (index === 0 && first_blood === false)) return;

	const ids = new Set<number>();
	let previous: bigint | undefined;
	for (const [i, row] of leaders.entries()) {
		if (!Number.isSafeInteger(row?.id) || row.id < 1 || ids.has(row.id)) return;
		ids.add(row.id);
		const time = solveTime(row.timestamp);
		if (time === undefined || (previous !== undefined && time < previous)) return;
		if (time === previous && (i === index || i === index + 1)) return;
		previous = time;
	}
	return (index + 1) as SolvePlace;
}
