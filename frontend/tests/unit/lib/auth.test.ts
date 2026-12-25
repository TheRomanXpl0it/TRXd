import { beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({
	api: vi.fn()
}));

vi.mock('$lib/api', () => ({
	api
}));

import { completeVerifiedRegistration, getInfo, logout, register } from '../../../src/lib/auth';
import { authState, clearUser, loadUser } from '$lib/stores/auth';

describe('account information', () => {
	it.each([getInfo, logout])(
		'bounds a stalled %s request and clears its timer on success',
		async (request) => {
			vi.useFakeTimers();
			try {
				api.mockImplementationOnce(
					(_, { signal }) =>
						new Promise((_, reject) => {
							signal.addEventListener('abort', () => reject(signal.reason));
						})
				);
				const stalled = expect(request()).rejects.toMatchObject({ name: 'TimeoutError' });
				await vi.advanceTimersByTimeAsync(10_000);
				await stalled;
				api.mockResolvedValueOnce(undefined);
				await request();
				expect(api).toHaveBeenLastCalledWith(
					request === logout ? '/logout' : '/info',
					expect.objectContaining({ method: request === logout ? 'POST' : 'GET' })
				);
				expect(vi.getTimerCount()).toBe(0);
			} finally {
				vi.useRealTimers();
			}
		}
	);

	it('retries failed initialization and keeps the active user during a failed refresh', async () => {
		clearUser();
		const user = { id: 42, user_mode: false, name: 'Participant' };
		api
			.mockRejectedValueOnce(new Error('Offline'))
			.mockResolvedValueOnce(user)
			.mockRejectedValueOnce(new Error('Unavailable'))
			.mockResolvedValueOnce({ user_mode: true });
		await expect(loadUser(false)).rejects.toThrow('Offline');
		expect(authState.ready).toBe(false);
		await loadUser(false);
		await expect(loadUser()).rejects.toThrow('Unavailable');
		expect(authState.user).toEqual(user);
		expect(authState.userMode).toBe(false);
		await loadUser();
		expect(authState.user).toBeNull();
		expect(authState.ready).toBe(true);
		clearUser();
	});
});

describe('frontend registration requests', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(api).mockResolvedValue(undefined);
	});

	it('forwards signup names unchanged to the backend', async () => {
		await register('tester@example.com', 'password123', '\u00a0Cafe\u0301\u00a0');

		expect(api).toHaveBeenCalledWith('/register', {
			headers: { 'content-type': 'application/json' },
			method: 'POST',
			body: JSON.stringify({
				email: 'tester@example.com',
				password: 'password123',
				name: '\u00a0Cafe\u0301\u00a0'
			})
		});
	});

	it('forwards verification signup names unchanged to the backend', async () => {
		await completeVerifiedRegistration('test-token', '\u00a0Noe\u0308l\u00a0', 'password123');

		expect(api).toHaveBeenCalledWith('/register', {
			headers: { 'content-type': 'application/json' },
			method: 'POST',
			body: JSON.stringify({
				token: 'test-token',
				name: '\u00a0Noe\u0308l\u00a0',
				password: 'password123'
			})
		});
	});
});
