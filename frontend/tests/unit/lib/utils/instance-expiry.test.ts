import { describe, expect, it } from 'vitest';
import { expiryLabel, nextExpiryTick } from '$lib/utils/instance-expiry';

describe('instance countdowns', () => {
	it('does not wake for expired, invalid or missing timestamps', () => {
		expect(expiryLabel(undefined, 0)).toBe('Never');
		expect(expiryLabel(NaN, 0)).toBe('Unknown');
		expect(expiryLabel(0, 0)).toBe('Expired');
		expect(nextExpiryTick([], 0)).toBe(Infinity);
		expect(nextExpiryTick([0, NaN, -1000], 0)).toBe(Infinity);
	});

	it.each([
		[1, 'in 1s', 1, 'Expired'],
		[59000, 'in 59s', 1, 'in 58s'],
		[59001, 'in 1m', 1, 'in 59s'],
		[89000, 'in 1m', 30, 'in 59s'],
		[90000, 'in 2m', 1, 'in 1m'],
		[119501, 'in 2m', 31, 'in 1m'],
		[3599000, 'in 60m', 30, 'in 59m'],
		[3600000, 'in 1h', 1, 'in 60m'],
		[5399000, 'in 1h', 1800, 'in 60m'],
		[7200000, 'in 2h', 1801, 'in 1h']
	] as const)('expires in %i ms', (deadline, label, tick, changed) => {
		expect(expiryLabel(deadline, 0)).toBe(label);
		expect(nextExpiryTick([deadline], 0)).toBe(tick);
		expect(expiryLabel(deadline, (tick - 1) * 1000)).toBe(label);
		expect(expiryLabel(deadline, tick * 1000)).toBe(changed);
	});

	it('always schedules the earliest change across the current page', () => {
		const start = Date.UTC(2026, 3, 10);
		const ends = [0, 120, 87, 7200].map((s) => start + s * 1000);
		expect(nextExpiryTick(ends, start)).toBe(28);
		expect(nextExpiryTick(ends, start + 28000)).toBe(1);
		expect(nextExpiryTick(ends, start + 120000)).toBe(1681);
	});
});
