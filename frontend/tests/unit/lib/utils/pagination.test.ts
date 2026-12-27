import { describe, expect, it } from 'vitest';
import { pageFromUrl } from '$lib/utils/pagination';

describe('pageFromUrl', () => {
	it.each(['', '0', '-1', '1.5', 'none', '9007199254740992'])(
		'defaults %s to the first page',
		(value) => {
			expect(pageFromUrl(new URL(`https://example.org/users?page=${value}`), 20)).toBe(1);
		}
	);

	it('accepts a positive page number alongside other parameters', () => {
		expect(pageFromUrl(new URL('https://example.org/teams?x=1&page=3'), 20)).toBe(3);
	});

	it('bounds the API offset using the actual page size', () => {
		const url = new URL('https://example.org/scoreboard?page=107374183');
		expect(pageFromUrl(url, 20)).toBe(107374183);
		expect(pageFromUrl(url, 50)).toBe(1);
		url.searchParams.set('page', '107374184');
		expect(pageFromUrl(url, 20)).toBe(1);
	});
});
