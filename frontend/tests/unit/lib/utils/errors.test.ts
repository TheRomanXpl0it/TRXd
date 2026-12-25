import { describe, expect, it } from 'vitest';
import { httpErrorMessage, isNetworkError, userError } from '$lib/utils/errors';

describe('user-facing errors', () => {
	it.each(['Forbidden', '403', '403: Forbidden', 'HTTP 403', '', undefined])(
		'explains a bare permission failure (%s)',
		(message) => {
			expect(httpErrorMessage(403, message)).toContain('do not have permission');
			expect(httpErrorMessage(403, message, '/submissions')).toContain('cannot submit a flag');
		}
	);

	it('uses specific validation details including field names and ignores irrelevant fields', () => {
		expect(httpErrorMessage(422, { errors: { name: ['Already taken'] } })).toBe(
			'name: Already taken'
		);
		expect(httpErrorMessage(403, { error: 'Forbidden', detail: 'The event has ended.' })).toBe(
			'The event has ended.'
		);
		expect(httpErrorMessage(400, { error: { message: 'Invalid country' }, debug: 'stack' })).toBe(
			'Invalid country'
		);
		expect(httpErrorMessage(429)).toContain('Wait a moment');
	});

	it('preserves application messages containing fetch or network', () => {
		for (const text of [
			'Error fetching user',
			'Network category is hidden',
			'Cannot connect this team'
		]) {
			expect(isNetworkError(text)).toBe(false);
			expect(userError(new TypeError(text), 'Retry')).toBe(text);
		}
		expect(userError({ status: 403, message: '403' }, 'Retry')).toContain('permission');
		expect(userError(null, 'Retry')).toBe('Retry');
	});
});
