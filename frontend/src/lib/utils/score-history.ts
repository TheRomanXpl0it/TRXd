import type { ScoreHistory, Timestamp } from '$lib/scoreboard';

export interface ScorePoint {
	time: number;
	score: number;
	firstBlood: boolean;
	firstBloods: number;
}

export interface Series {
	id: string;
	name: string;
	points: ScorePoint[];
	last: ScorePoint;
	color: string;
}

export const hour = 3_600_000;
const scores = new Intl.NumberFormat('en-GB');
export const formatScore = scores.format;

export function milliseconds(value?: Timestamp | null) {
	if (value == null) return NaN;
	if (typeof value === 'number') return Math.abs(value) < 1e11 ? value * 1000 : value;
	if (value instanceof Date) return value.getTime();
	if (typeof value !== 'string') return NaN;
	// Go can emit nanosecond precision. Browsers only need milliseconds.
	return Date.parse(value.replace(/\.(\d{3})\d+/, '.$1'));
}

const palette = [
	'light-dark(#a16a00, #ffc625)',
	'light-dark(#52647d, #a5b8d2)',
	'light-dark(#b35015, #ee8b39)',
	'light-dark(#1d59d2, #428aff)',
	'light-dark(#cb2735, #ff525b)',
	'light-dark(#00805c, #16cd91)',
	'light-dark(#7442c7, #a072ff)',
	'light-dark(#00788d, #0dcce1)',
	'light-dark(#bb287c, #ff77bc)',
	'light-dark(#57790c, #a3da4c)'
];

function collectSeries(data: ScoreHistory[], eventStart: number, end: number) {
	let first = Infinity;
	let next = Infinity;
	const series: Series[] = [];

	for (const entry of Array.isArray(data) ? data : []) {
		const points: ScorePoint[] = [];
		function add(timestamp: Timestamp, value: number, firstBlood = false) {
			const time = milliseconds(timestamp);
			const score = Number(value);
			if (!Number.isFinite(time) || time < eventStart || !Number.isFinite(score)) return;
			if (time > end) {
				next = Math.min(next, time);
				return;
			}
			points.push({ time, score, firstBlood, firstBloods: 0 });
		}

		if (Array.isArray(entry?.submissions)) {
			for (const solve of entry.submissions)
				add(solve?.timestamp, solve?.score, solve?.first_blood);
		} else if (Array.isArray(entry?.solves)) {
			for (const solve of entry.solves) add(solve?.[2], solve?.[1]);
		}

		points.sort((a, b) => a.time - b.time);
		const last = points.at(-1);
		if (!last || last.score <= 0) continue;
		let bloods = 0;
		for (const point of points) {
			if (point.firstBlood) bloods++;
			point.firstBloods = bloods;
		}
		const name = entry.team_name || entry.name;
		const id = String(entry.team_id ?? entry.id ?? name);
		first = Math.min(first, points[0].time);
		series.push({ id, name: name || id, points, last, color: '' });
	}

	// Preserve the server's order when the score and last solve are identical.
	series.sort((a, b) => b.last.score - a.last.score || a.last.time - b.last.time);
	series.forEach((item, index) => {
		item.color = palette[index % palette.length];
	});
	return { series, first, next };
}

export interface History {
	series: Series[];
	start: number;
	end: number;
}

// Query refreshes can advance the clock without changing any submissions.
// Reuse the parsed points until a previously future solve enters the window.
export function historyReader(
	data: ScoreHistory[],
	startTime?: Timestamp | null,
	endTime?: Timestamp | null
) {
	const eventStart = milliseconds(startTime);
	const eventEnd = milliseconds(endTime);
	let source: ReturnType<typeof collectSeries> | undefined;
	let previous: History | undefined;
	return (now: number): History => {
		const end = Number.isFinite(eventEnd) ? Math.min(eventEnd, now) : now;
		if (previous?.end === end) return previous;
		if (!source || !previous || end < previous.end || end >= source.next) {
			source = collectSeries(data, eventStart, end);
		}
		const start = Math.min(Number.isFinite(eventStart) ? eventStart : source.first, end - 1000);
		previous = { series: source.series, start, end };
		return previous;
	};
}

export function buildHistory(
	data: ScoreHistory[],
	startTime?: Timestamp | null,
	endTime?: Timestamp | null,
	now = Date.now()
) {
	return historyReader(data, startTime, endTime)(now);
}

// Find the last recorded score at or before the cursor, including simultaneous solves.
export function snapshotAt(points: ScorePoint[], time: number) {
	let lo = 0;
	let hi = points.length;
	while (lo < hi) {
		const mid = Math.floor((lo + hi) / 2);
		if (points[mid].time <= time) lo = mid + 1;
		else hi = mid;
	}
	const last = points[lo - 1];
	return { score: last?.score ?? 0, solves: lo, firstBloods: last?.firstBloods ?? 0 };
}

// Scores change only at solves. Keep the same snapshot between those boundaries,
// including when scrubbing backwards, so unchanged rows need no DOM updates.
export function snapshotReader(points: ScorePoint[]) {
	let current = snapshotAt([], 0);
	return (time: number) => {
		const i = current.solves;
		if ((i && time < points[i - 1].time) || (i < points.length && time >= points[i].time)) {
			current = snapshotAt(points, time);
		}
		return current;
	};
}

export type CurrentSeries = Series & { readonly current: ReturnType<typeof snapshotAt> };

export function scoreTicks(series: Series[]) {
	let peak = 1;
	for (const item of series) {
		for (const point of item.points) peak = Math.max(peak, point.score);
	}
	const scale = 10 ** Math.floor(Math.log10(peak / 5));
	const step = Math.ceil(
		[1, 2, 2.5, 5, 10].map((n) => n * scale).find((n) => n * 5 >= peak) ?? peak
	);
	return Array.from({ length: Math.ceil(peak / step) + 1 }, (_, index) => index * step);
}

export function timeTicks(start: number, end: number, width: number) {
	const span = end - start;
	const multiDay = new Date(start).toDateString() !== new Date(end).toDateString();
	const spacing = multiDay ? 116 : 70;
	const desired = (span * spacing) / Math.max(width, 1);
	// Align the inner labels to clock boundaries and leave room for both endpoints.
	const minute = 60_000;
	const steps = [
		...[1, 2, 5, 10, 15, 30].map((n) => n * 1000),
		...[1, 2, 5, 10, 15, 30].map((n) => n * minute),
		...[1, 2, 3, 4, 6, 8, 12, 24].map((n) => n * hour)
	];
	const day = 24 * hour;
	const step = steps.find((duration) => duration >= desired) ?? Math.ceil(desired / day) * day;
	const format = new Intl.DateTimeFormat(undefined, {
		...(multiDay && { month: 'short', day: 'numeric' }),
		hour: '2-digit',
		minute: '2-digit',
		second: step < minute || span < minute ? '2-digit' : undefined,
		hourCycle: 'h23'
	});
	const ticks = [{ position: 0, label: format.format(start) }];
	const offset = new Date(start).getTimezoneOffset() * minute;
	const first = Math.ceil((start - offset) / step) * step + offset;
	for (let time = first; time < end; time += step) {
		const position = (time - start) / span;
		if (Math.min(position, 1 - position) * width < spacing) continue;
		ticks.push({ position, label: format.format(time) });
	}
	ticks.push({ position: 1, label: format.format(end) });
	return ticks;
}

export function stepPath(
	points: ScorePoint[],
	start: number,
	end: number,
	x: (time: number) => number,
	y: (score: number) => number
) {
	// Carry the previous score into a zoomed window instead of starting from zero.
	const initial = snapshotAt(points, start);
	// Start at the first solve instead of painting a stack of coloured zero baselines.
	if (!initial.solves && (!points.length || points[0].time > end)) return '';
	const from = initial.solves ? start : points[0].time;
	let d = `M${x(from)} ${y(initial.score).toFixed(2)}`;
	for (let i = initial.solves; i < points.length; i++) {
		const point = points[i];
		if (point.time > end) break;
		d += `H${x(point.time).toFixed(2)}V${y(point.score).toFixed(2)}`;
	}
	return d + `H${x(end)}`;
}
