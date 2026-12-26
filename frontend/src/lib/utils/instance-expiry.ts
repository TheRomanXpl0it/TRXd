function secondsLeft(expires: number, now: number) {
	return Math.ceil((expires - now) / 1000);
}

export function expiryLabel(expires: number | undefined, now: number) {
	if (expires === undefined) return 'Never';
	const seconds = secondsLeft(expires, now);
	if (!Number.isFinite(seconds)) return 'Unknown';
	if (seconds <= 0) return 'Expired';
	if (seconds < 60) return `in ${seconds}s`;
	if (seconds < 3600) return `in ${Math.round(seconds / 60)}m`;
	return `in ${Math.round(seconds / 3600)}h`;
}

// Skip whole one-second ticks that would leave every label unchanged.
export function nextExpiryTick(deadlines: Iterable<number>, now: number) {
	let next = Infinity;
	for (const deadline of deadlines) {
		const seconds = secondsLeft(deadline, now);
		if (!Number.isFinite(seconds) || seconds <= 0) continue;
		if (seconds < 60) return 1;
		const unit = seconds < 3600 ? 60 : 3600;
		// 2m starts at 90s. The 1m and 1h labels stop at the unit boundary.
		const lower = Math.max(unit, Math.round(seconds / unit) * unit - unit / 2);
		next = Math.min(next, seconds - lower + 1);
	}
	return next;
}
