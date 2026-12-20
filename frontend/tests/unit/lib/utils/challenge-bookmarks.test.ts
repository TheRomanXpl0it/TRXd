import { afterEach, describe, expect, it, vi } from 'vitest';
import { challengeBookmarks } from '$lib/utils/challenge-bookmarks';

const event = '2026-03-14T09:00:00Z';

describe('challenge bookmarks', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it('restores saved IDs for the same player and event only', () => {
		const saved = challengeBookmarks(7, event);
		saved.toggle(3);
		saved.toggle(12);
		expect([...challengeBookmarks(7, event).ids]).toEqual([3, 12]);
		expect(challengeBookmarks(8, event).ids.size).toBe(0);
		expect(challengeBookmarks(7, '2027-03-14T09:00:00Z').ids.size).toBe(0);
		saved.toggle(3);
		expect([...challengeBookmarks(7, event).ids]).toEqual([12]);
		saved.toggle(12);
		expect(challengeBookmarks(7, event).ids.size).toBe(0);
	});

	it('ignores malformed data and keeps a working selection when storage is disabled', () => {
		const get = vi.spyOn(localStorage, 'getItem');
		get.mockReturnValueOnce('bad json');
		expect(challengeBookmarks(7, event).ids.size).toBe(0);
		get.mockReturnValueOnce('[3,3,null,"4",false,1.3]');
		expect([...challengeBookmarks(7, event).ids]).toEqual([3]);
		const unavailable = () => {
			throw new Error('Storage disabled');
		};
		get.mockImplementation(unavailable);
		vi.spyOn(localStorage, 'setItem').mockImplementation(unavailable);
		vi.spyOn(localStorage, 'removeItem').mockImplementation(unavailable);
		const session = challengeBookmarks(7, event);
		session.toggle(3);
		expect(session.ids.has(3)).toBe(true);
		session.toggle(3);
		expect(session.ids.has(3)).toBe(false);
	});
});
