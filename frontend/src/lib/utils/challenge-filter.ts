import type { Challenge } from '$lib/types';

export function searchableTags(challenge: Challenge, privileged: boolean) {
	const tags = challenge.tags ?? [];
	return privileged && challenge.author_tags?.length ? [...tags, ...challenge.author_tags] : tags;
}

export function challengeFilter(
	search: string,
	selectedTags: string[],
	showHidden: boolean,
	privileged: boolean
) {
	const query = search.trim().toLowerCase();
	return (challenge: Challenge) => {
		if (privileged && !showHidden && challenge.hidden) return false;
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
