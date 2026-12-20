import { describe, expect, it } from 'vitest';
import { formatTimeSince } from '$lib/utils/formatting';
import type { Solve, Team, User } from '$lib/types';
import {
	categoryProgress,
	memberContributions,
	playerSolves,
	profileId,
	solveHistory
} from '$lib/utils/profile';

const player: User = { id: 5, name: 'Luna', role: 'User', team_id: 17 };
const teammate: User = { ...player, id: 6, name: 'Nico' };
const web: Solve = {
	id: 1,
	name: 'Paper Planes',
	category: 'Web',
	user_id: 5,
	points: 100,
	timestamp: '2026-03-20T14:20:00.123456789Z'
};
const misc: Solve = {
	id: 2,
	name: 'Spare Change',
	category: 'Misc',
	user_id: 6,
	points: 50,
	timestamp: '2026-03-20T14:15:00Z'
};
const team: Team = { id: 17, name: 'Daybreak', solves: [web, misc] };

describe('profile data', () => {
	it('formats short solve ages without confusing minutes and months', () => {
		const from = Date.parse(misc.timestamp);
		expect(formatTimeSince('not a date', from)).toBe('-');
		expect(formatTimeSince(misc.timestamp, from - 1)).toBe('0s');
		expect(formatTimeSince(misc.timestamp, from + 61000)).toBe('1m 1s');
		expect(formatTimeSince(misc.timestamp, from + 3900000)).toBe('1h 5m');
		expect(formatTimeSince(misc.timestamp, from + 31 * 86400000)).toBe('31d');
	});
	it('accepts only positive, safe profile identifiers', () => {
		expect(profileId(' 007 ')).toBe(7);
		expect(profileId(4)).toBe(4);
		for (const value of [0, -1, null, undefined, ' ', '1e2', '1.2', '9007199254740993']) {
			expect(profileId(value)).toBeNull();
		}
	});

	it('uses the same personal solves for the overview and history in each event mode', () => {
		expect(playerSolves({ ...player, solves: [misc] }, team, false)).toEqual([web]);
		expect(playerSolves({ ...player, solves: [misc] }, null, true)).toEqual([misc]);
		expect(playerSolves(null, team, false)).toEqual([]);
		expect(
			playerSolves(player, { ...team, solves: [{ ...web, user_id: undefined }] }, false)
		).toEqual([]);
		expect(playerSolves({ ...player, solves: [web, misc] }, null, false)).toEqual([web]);
	});

	it('keeps unsolved categories and does not invent targets for missing totals', () => {
		expect(
			categoryProgress(
				[web, misc],
				[
					{ category: 'Crypto', count: 4 },
					{ category: 'Web', count: 3 }
				]
			)
		).toEqual([
			{ category: 'Crypto', total: 4, solved: 0, percent: 0 },
			{ category: 'Web', total: 3, solved: 1, percent: 33 },
			{ category: 'Misc', total: null, solved: 1, percent: 0 }
		]);
		expect(categoryProgress([web, web], [{ category: 'Web', count: 1 }])[0].percent).toBe(100);
		expect(categoryProgress([], [{ category: 'Empty', count: 0 }])).toEqual([]);
	});

	it('orders members by credited solves, distinguishing no solves from missing attribution', () => {
		const members = [teammate, player];
		expect(memberContributions(members, [web])).toEqual([
			{ member: player, solved: 1 },
			{ member: teammate, solved: 0 }
		]);
		expect(
			memberContributions(members, [{ ...web, user_id: undefined }]).map((x) => x.solved)
		).toEqual([null, null]);
		expect(memberContributions(members, [web, misc]).map((x) => x.member)).toEqual(members);
		expect(
			memberContributions(members, [web, { ...misc, user_id: undefined }]).map((x) => x.solved)
		).toEqual([1, null]);
		expect(members[0]).toBe(teammate);
	});

	it('keeps simultaneous solves and sorts valid timestamps without reordering cached data', () => {
		const rows = [web, misc, { ...web, id: 3 }, { ...misc, timestamp: 'invalid' }];
		const history = solveHistory(rows);
		expect(history.map((row) => row.solve.id)).toEqual([2, 1, 3]);
		expect(history.at(-1)?.time).toBe(Date.parse('2026-03-20T14:20:00.123Z'));
		expect(rows[0]).toBe(web);
		expect(solveHistory([])).toEqual([]);
	});
});
