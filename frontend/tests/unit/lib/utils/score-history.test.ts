import { describe, expect, it } from 'vitest';
import {
	buildHistory,
	historyReader,
	hour,
	milliseconds,
	snapshotAt,
	snapshotReader,
	scoreTicks,
	stepPath,
	timeTicks
} from '$lib/utils/score-history';

const start = Date.UTC(2026, 11, 12, 9);
const end = start + 8 * hour;
const data = [
	{
		team_id: 17,
		team_name: 'Lanterns',
		submissions: [
			{ timestamp: end, score: 400 },
			{ timestamp: start - 100, score: 25 },
			{ timestamp: 'invalid', score: 150 },
			{ timestamp: start + hour, score: 100, first_blood: true },
			{ timestamp: start + hour, score: 200 },
			{ timestamp: end + 100, score: 500 }
		]
	},
	{ team_id: 19, team_name: 'Chronos', submissions: [{ timestamp: start + 2 * hour, score: 400 }] },
	{ team_id: 21, team_name: 'Unranked', submissions: [] }
];

describe('score history', () => {
	it('supports ISO timestamps with fractional seconds, Unix times and dates', () => {
		const expected = start + 123;
		expect(milliseconds('2026-12-12T10:00:00.123456789+01:00')).toBe(expected);
		expect(milliseconds(new Date(expected))).toBe(expected);
		expect(milliseconds(start / 1000)).toBe(start);
		expect(milliseconds(start)).toBe(start);
		expect(milliseconds(null)).toBeNaN();
	});

	it('sorts the series by current score and earliest last solve within the event', () => {
		const history = buildHistory(data, start, end, end + hour);
		expect(history.end).toBe(end);
		expect(history.series.map((s) => s.name)).toEqual(['Chronos', 'Lanterns']);
		const { points } = history.series[1];
		expect(points.map((p) => p.score)).toEqual([100, 200, 400]);
		expect(points[0].firstBlood).toBe(true);
		expect(data[0].submissions[0].score).toBe(400);
	});

	it('uses the last simultaneous solve and never credits future scores', () => {
		const history = buildHistory(data, start, end, start + hour);
		expect(history.series).toHaveLength(1);
		const { points } = history.series[0];
		expect(snapshotAt(points, start + hour - 1)).toEqual({ score: 0, solves: 0, firstBloods: 0 });
		expect(snapshotAt(points, start + hour)).toEqual({ score: 200, solves: 2, firstBloods: 1 });
		expect(snapshotAt(points, end).score).toBe(200);
		expect(snapshotAt([], end).score).toBe(0);
	});

	it('starts each line at its first solve without colouring the empty baseline', () => {
		const { points } = buildHistory(data, start, end, end).series[1];
		const x = (time: number) => (time - start) / hour;
		const y = (score: number) => 400 - score;
		expect(stepPath(points, start, start + hour / 2, x, y)).toBe('');
		expect(stepPath(points, start, end, x, y)).toMatch(/^M1 400\.00H1\.00V300\.00/);
	});

	it('keeps the previous total when zooming between solves', () => {
		const { points } = buildHistory(data, start, end, end).series[1];
		const x = (time: number) => (time - start) / hour;
		const y = (score: number) => 400 - score;
		expect(stepPath(points, start + 2 * hour, end, x, y)).toBe('M2 200.00H8.00V0.00H8');
		expect(stepPath(points, start + 2 * hour, end - hour, x, y)).toBe('M2 200.00H7');
	});

	it('reuses unchanged points as the live window advances and freezes at the event end', () => {
		const read = historyReader(data, start, end);
		const initial = read(start + hour);
		const refresh = read(start + hour + 60_000);
		expect(refresh.end).toBe(start + hour + 60_000);
		expect(refresh.series).toBe(initial.series);
		const next = read(start + 2 * hour);
		expect(next.series).toHaveLength(2);
		expect(next.series[0].name).toBe('Chronos');
		expect(read(start + hour)).toEqual(initial);
		const final = read(end);
		expect(final.series[1].last.score).toBe(400);
		expect(read(end + hour)).toBe(final);
	});

	it('moves an inferred start past the minimum axis span without reparsing the first solve', () => {
		const read = historyReader([{ id: 2, submissions: [{ timestamp: start, score: 100 }] }]);
		const first = read(start);
		expect(first.start).toBe(start - 1000);
		const later = read(start + hour);
		expect(later.series).toBe(first.series);
		expect(later.start).toBe(start);
	});

	it('reuses unchanged snapshots and handles exact boundaries, ties and reverse seeks', () => {
		const { points } = buildHistory(data, start, end, end).series[1];
		const read = snapshotReader(points);
		const empty = read(start);
		expect(read(start + hour - 1)).toBe(empty);
		const both = read(start + hour);
		expect(both).toEqual({ score: 200, solves: 2, firstBloods: 1 });
		expect(read(end - 1)).toBe(both);
		expect(read(end)).toEqual({ score: 400, solves: 3, firstBloods: 1 });
		for (const time of [end - 1, start + hour, start + hour - 1, end, start]) {
			expect(read(time)).toEqual(snapshotAt(points, time));
		}
		expect(snapshotReader([])(end)).toEqual(empty);
	});

	it('supports older solve tuples and keeps a nonempty axis for one solve', () => {
		const {
			series,
			start: from,
			end: to
		} = buildHistory([{ id: 2, name: 'Sparks', solves: [[5, 100, start]] }], null, null, start);
		expect(series[0].last.score).toBe(100);
		expect(to - from).toBe(1000);
		const ticks = timeTicks(from, to, 1200);
		expect(ticks).toHaveLength(2);
		expect(ticks[0].label).not.toBe(ticks[1].label);
	});

	it('bounds the number of grid lines and uses whole points', () => {
		for (const peak of [1, 11, 99, 301, 4100, 130000, 2_147_483_647]) {
			const { series } = buildHistory(
				[{ id: 1, submissions: [{ timestamp: start, score: peak }] }],
				start,
				end,
				end
			);
			const ticks = scoreTicks(series);
			expect(ticks.length).toBeLessThanOrEqual(6);
			expect(ticks.at(-1)).toBeGreaterThanOrEqual(peak);
			expect(ticks.every(Number.isInteger)).toBe(true);
		}
	});

	it('keeps exact time endpoints and spaces clock labels across widths', () => {
		const from = start + 7 * 60_000;
		for (const width of [180, 640, 1120]) {
			const ticks = timeTicks(from, end, width);
			expect(ticks[0].position).toBe(0);
			expect(ticks.at(-1)?.position).toBe(1);
			for (let i = 1; i < ticks.length; i++) {
				expect((ticks[i].position - ticks[i - 1].position) * width).toBeGreaterThanOrEqual(69);
			}
		}
	});
});
