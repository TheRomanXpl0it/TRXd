import type { Badge, Solve, Team, User } from '$lib/types';
import { milliseconds } from './score-history';

export function badgeDescription(category: Badge) {
	return `Completed all ${category} challenges`;
}

export function profileId(value: unknown): number | null {
	const key = String(value ?? '').trim();
	const id = Number(key);
	return /^\d+$/.test(key) && Number.isSafeInteger(id) && id > 0 ? id : null;
}

// A team response can contain solves by any player. Never attribute all of them to one user.
export function playerSolves(player: User | null, team: Team | null, individual: boolean) {
	if (!player) return [];
	if (individual) return player.solves ?? [];
	const byPlayer = (solve: Solve) => String(solve.user_id) === String(player.id);
	if (team?.solves && (!team.solves.length || team.solves.some((s) => s.user_id != null))) {
		return team.solves.filter(byPlayer);
	}
	return (player.solves ?? []).filter((s) => s.user_id == null || byPlayer(s));
}

export interface CategoryProgress {
	category: string;
	solved: number;
	total: number | null;
	percent: number;
}

export function categoryProgress(solves: Solve[], totals?: Team['total_category_challenges']) {
	const counts = new Map<string, number>();
	const limits = new Map<string, number>();
	for (const { category, count } of totals ?? []) {
		if (category && count > 0) limits.set(category, count);
	}
	for (const { category } of solves) {
		if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
	}

	// Preserve the supplied axis order. A solve can still be shown without a published total.
	return Array.from(new Set([...limits.keys(), ...counts.keys()]), (category): CategoryProgress => {
		const solved = counts.get(category) ?? 0;
		const total = limits.get(category) ?? null;
		return {
			category,
			solved,
			total,
			percent: total ? Math.min(100, Math.round((100 * solved) / total)) : 0
		};
	});
}

export function memberContributions(members: User[], solves: Solve[]) {
	const counts = new Map<string, number>();
	for (const solve of solves) {
		if (solve.user_id == null) continue;
		const id = String(solve.user_id);
		counts.set(id, (counts.get(id) ?? 0) + 1);
	}
	const fullyAttributed = solves.every((solve) => solve.user_id != null);
	return members
		.map((member) => ({
			member,
			solved: counts.get(String(member.id)) ?? (fullyAttributed ? 0 : null)
		}))
		.sort((a, b) => (b.solved ?? 0) - (a.solved ?? 0));
}

export function solveHistory(solves: Solve[]) {
	return solves
		.map((solve) => ({ solve, time: milliseconds(solve.timestamp) }))
		.filter(({ time }) => Number.isFinite(time))
		.sort((a, b) => a.time - b.time);
}

// The chart uses a 100 by 100 viewBox. Keep the full sorted history for interaction.
export function solveChart(history: ReturnType<typeof solveHistory>) {
	const count = history.length;
	const first = history[0]?.time ?? 0;
	const span = count ? history[count - 1].time - first : 0;
	const xAt = (i: number) => (span ? 4 + (92 * (history[i].time - first)) / span : 50);
	const yAt = (i: number) => 93 - (84 * (i + 1)) / count;

	// On dense traces, combine steps within a tenth of a percent of the plot width.
	// Each vertical segment reaches the last solve in its column.
	const dense = count > 1000;
	const column = (i: number) => (dense ? Math.round(xAt(i) * 10) / 10 : xAt(i));
	let line = 'M0 93 ';
	let i = 0;
	while (i < count) {
		const x = column(i++);
		while (i < count && column(i) === x) i++;
		const y = yAt(i - 1);
		line += `H${x}V${dense ? Math.round(y * 100) / 100 : y}`;
	}

	function upperBound(x: number) {
		let lo = 0;
		let hi = count;
		while (lo < hi) {
			const mid = Math.floor((lo + hi) / 2);
			if (xAt(mid) <= x) lo = mid + 1;
			else hi = mid;
		}
		return lo;
	}

	function nearest(x: number) {
		if (!span) return count - 1;
		const right = upperBound(x);
		if (right === count) return count - 1;
		const next = xAt(right);
		if (right && x - xAt(right - 1) < next - x) return right - 1;
		// Prefer the later solve on a midpoint or when several solves share a time.
		return upperBound(next) - 1;
	}

	function point(index: number) {
		const entry = history[index];
		if (!entry) return undefined;
		return { ...entry, x: xAt(index), y: yAt(index) };
	}

	return { line: count ? line + 'H100' : '', nearest, point };
}
