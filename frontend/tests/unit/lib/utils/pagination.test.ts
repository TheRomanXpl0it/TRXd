import { describe, expect, it } from 'vitest';
import { pageFromUrl } from '$lib/utils/pagination';

describe('pageFromUrl', () => {
	it.each(['', '0', '-1', '1.5', 'none', '9007199254740992'])(
		'defaults %s to the first page',
		(value) => {
			expect(pageFromUrl(new URL(`https://example.org/users?page=${value}`))).toBe(1);
		}
	);

	it('accepts a positive page number alongside other parameters', () => {
		expect(pageFromUrl(new URL('https://example.org/teams?x=1&page=3'))).toBe(3);
	});
});
