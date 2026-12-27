import { expect, it } from 'vitest';
import { badgeDescription, formatScore, milliseconds } from '$lib/utils/score-format';

it('formats the same scores, badges and timestamps on standings and profiles', () => {
	expect(formatScore(1234567)).toBe('1,234,567');
	expect(badgeDescription('Web')).toBe('Completed all Web challenges');
	expect(milliseconds('2026-04-24T21:00:00.789123+02:00')).toBe(
		Date.UTC(2026, 3, 24, 19, 0, 0, 789)
	);
});
