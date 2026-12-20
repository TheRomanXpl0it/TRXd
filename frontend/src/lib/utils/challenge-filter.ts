import type { Challenge } from '$lib/types';

export type ChallengeScope = 'all' | 'unsolved' | 'solved' | 'saved';

export function searchableTags(challenge: Challenge, privileged: boolean) {
	const tags = challenge.tags ?? [];
	return privileged && challenge.author_tags?.length ? [...tags, ...challenge.author_tags] : tags;
}

export function challengeFilter(
	search: string,
	selectedTags: string[],
	privileged: boolean,
	scope: ChallengeScope,
	saved: ReadonlySet<number>
) {
	const query = search.trim().toLowerCase();
	return (challenge: Challenge) => {
		if (scope === 'solved' && !challenge.solved) return false;
		if (scope === 'unsolved' && challenge.solved) return false;
		if (scope === 'saved' && !saved.has(challenge.id)) return false;
		if (!query && !selectedTags.length) return true;
		const tags = searchableTags(challenge, privileged);
		if (selectedTags.length && !tags.some((tag) => selectedTags.includes(tag))) return false;
		return (
			!query ||
			challenge.name.toLowerCase().includes(query) ||
			(challenge.category ?? '').toLowerCase().includes(query) ||
			tags.some((tag) => tag.toLowerCase().includes(query))
		);
	};
}
