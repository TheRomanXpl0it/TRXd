import { SvelteSet } from 'svelte/reactivity';

export function challengeBookmarks(userId: number | undefined, startTime: string | null) {
	const key = `saved-challenges:${userId}:${startTime ?? ''}`;
	const ids = new SvelteSet<number>();
	if (userId != null) {
		try {
			const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
			if (Array.isArray(stored)) {
				for (const id of stored) if (Number.isSafeInteger(id)) ids.add(id);
			}
		} catch {
			// A damaged or unavailable preference must not block the board.
		}
	}

	function toggle(id: number) {
		if (ids.has(id)) ids.delete(id);
		else ids.add(id);
		if (userId == null) return;
		try {
			if (ids.size) localStorage.setItem(key, JSON.stringify([...ids]));
			else localStorage.removeItem(key);
		} catch {
			// Bookmarks still work on this page with storage disabled.
		}
	}

	return { ids, toggle };
}
