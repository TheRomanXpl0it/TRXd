import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PENDING_SIGNUP_KEY, readPendingSignup, savePendingSignup } from '$lib/registration';
import { accountLinks } from '$lib/utils/account-links';

vi.mock('$app/navigation', () => ({ replaceState: vi.fn() }));

const email = 'player@example.org';

describe('registration destinations', () => {
	beforeEach(() => {
		sessionStorage.clear();
	});

	it('keeps only the invitation in this tab and expires it with the verification request', () => {
		const token = crypto.randomUUID();
		const invite = '/join?token=' + token;
		savePendingSignup(email, invite + '&other=unused');
		const pending = readPendingSignup();
		expect(pending?.redirect).toBe(invite);
		expect(JSON.stringify(localStorage)).not.toContain(token);
		sessionStorage.setItem(
			PENDING_SIGNUP_KEY,
			JSON.stringify({ ...pending, expiresAt: Date.now() })
		);
		expect(readPendingSignup()).toBeNull();
		expect(sessionStorage.getItem(PENDING_SIGNUP_KEY)).toBeNull();
	});

	it.each(['//other.example', '/\\other.example', '/\n/other.example', '/..//other.example'])(
		'does not use an unsafe destination %j',
		(target) => {
			const url = new URL('/verify', window.location.origin);
			url.searchParams.set('redirect', target);
			expect(accountLinks(url).redirect).toBeNull();
			expect(accountLinks(url).signIn).toBe('/signIn');
			savePendingSignup(email, target);
			expect(readPendingSignup()?.redirect).toBeUndefined();
		}
	);

	it('preserves both supported challenge link formats', () => {
		for (const url of ['/challenges?id=42', '/challenges?challenge=42']) {
			savePendingSignup(email, url);
			expect(readPendingSignup()?.redirect).toBe(url);
		}
	});

	it('prefers an explicit guest link and validates stored destinations again when read', () => {
		const url = new URL('/verify?redirect=%2Fteam', window.location.origin);
		expect(accountLinks(url, '/challenges?id=42').redirect).toBe('/team');
		const pending = savePendingSignup(email, '/challenges?id=42');
		sessionStorage.setItem(
			PENDING_SIGNUP_KEY,
			JSON.stringify({ ...pending, redirect: '/signOut' })
		);
		expect(readPendingSignup()?.redirect).toBeUndefined();
	});
});
