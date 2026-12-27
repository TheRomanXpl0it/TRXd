import type { Timestamp } from '$lib/scoreboard';
import type { Badge } from '$lib/types';

const scores = new Intl.NumberFormat('en-GB');
export const formatScore = scores.format;
const highPrecision = /\.\d{4,}/;

export function milliseconds(value?: Timestamp | null) {
	if (value == null) return NaN;
	if (typeof value === 'number') return Math.abs(value) < 1e11 ? value * 1000 : value;
	if (value instanceof Date) return value.getTime();
	if (typeof value !== 'string') return NaN;
	// Most timestamps are ready to parse. Truncate only longer Go fractions,
	// keeping the timezone suffix and leaving date validation to the browser.
	const fraction = highPrecision.exec(value);
	if (!fraction) return Date.parse(value);
	const { index } = fraction;
	return Date.parse(value.slice(0, index + 4) + value.slice(index + fraction[0].length));
}

export function badgeDescription(category: Badge) {
	return `Completed all ${category} challenges`;
}
