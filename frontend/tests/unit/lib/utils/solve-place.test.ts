import { describe, expect, it } from 'vitest';
import { solvePlace } from '$lib/utils/solve-place';

const rows = [17, 8, 41, 5].map((id, i) => ({
	id,
	name: `Team ${id}`,
	timestamp: `2026-03-20T14:20:00.12345${i}Z`
}));
const solved = { solved: true, solves: rows.length };

describe('solvePlace', () => {
	it('requires an earned solve and prioritizes the official first blood', () => {
		expect(solvePlace({ first_blood: true }, 17, rows)).toBeUndefined();
		expect(solvePlace({ ...solved, solved: false }, 8, rows)).toBeUndefined();
		expect(solvePlace({ ...solved, first_blood: true })).toBe(1);
		expect(solvePlace({ ...solved, first_blood: true }, 8, rows)).toBe(1);
		expect(solvePlace({ ...solved, first_blood: false }, 17, rows)).toBeUndefined();
	});

	it('only infers second place from exactly two solves and explicit non-first status', () => {
		expect(solvePlace({ ...solved, solves: 2, first_blood: false })).toBe(2);
		expect(solvePlace({ ...solved, solves: 2 })).toBeUndefined();
		expect(solvePlace({ ...solved, solves: 3, first_blood: false })).toBeUndefined();
	});

	it('uses team IDs in server order and distinguishes solves within one millisecond', () => {
		const challenge = { ...solved, solves_list: rows };
		expect(solvePlace(challenge, 17)).toBe(1);
		expect(solvePlace(challenge, 8)).toBe(2);
		expect(solvePlace(challenge, 41)).toBe(3);
		expect(solvePlace(challenge, 5)).toBeUndefined();
		expect(solvePlace(challenge, 99)).toBeUndefined();
	});

	it('accepts a newer complete list and rejects stale or inconsistent results', () => {
		const stale = rows.slice(0, 3);
		expect(solvePlace({ ...solved, solves_list: stale }, 8)).toBeUndefined();
		expect(solvePlace({ ...solved, solves: 3, solves_list: stale }, 41, rows)).toBe(3);
		expect(solvePlace({ ...solved, solves: 0 }, 8, rows)).toBeUndefined();
		expect(solvePlace(solved, 8, rows.slice().reverse())).toBeUndefined();
		expect(solvePlace(solved, 8, [rows[0], rows[1], rows[1], rows[3]])).toBeUndefined();
	});

	it('withholds ambiguous places on either side of a tie, including third and fourth', () => {
		const tie = [...rows];
		tie[2] = { ...rows[2], timestamp: '2026-03-20T15:20:00.1234510+01:00' };
		expect(solvePlace(solved, 17, tie)).toBe(1);
		expect(solvePlace(solved, 8, tie)).toBeUndefined();
		expect(solvePlace(solved, 41, tie)).toBeUndefined();
		tie[2] = { ...rows[2], timestamp: rows[3].timestamp };
		expect(solvePlace(solved, 41, tie)).toBeUndefined();
	});

	it('requires a valid team, solve IDs and timestamps for list-based places', () => {
		for (const id of [null, undefined, 0, -1, 1.5, NaN]) {
			expect(solvePlace(solved, id, rows)).toBeUndefined();
		}
		for (const invalid of [{ id: 0 }, { timestamp: '' }, { timestamp: 'invalid' }]) {
			const list = rows.map((row, i) => (i === 1 ? { ...row, ...invalid } : row));
			expect(solvePlace(solved, 41, list)).toBeUndefined();
		}
	});
});
