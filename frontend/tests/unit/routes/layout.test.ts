import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@sveltejs/kit';

const { authState, loadUser } = vi.hoisted(() => ({
	authState: { user: null as any, userMode: false },
	loadUser: vi.fn()
}));

vi.mock('$lib/stores/auth', () => ({
	authState,
	loadUser
}));

import { load } from '../../../src/routes/+layout';
import { reroute } from '../../../src/hooks';
import { siteContent } from '$lib/site-content';
import { get } from 'svelte/store';

describe('Root Layout Auth Guard', () => {
	it('preloads only the active entry page and keeps the optional landing page available', async () => {
		const original = get(siteContent);
		const root = { url: new URL('http://localhost/'), fetch };
		try {
			siteContent.set({ ...original, features: { ...original.features, noLandingPage: true } });
			expect(reroute(root)).toBe('/home');
			expect(reroute({ url: new URL('http://localhost/scoreboard'), fetch })).toBeUndefined();
			await expect(load(root)).rejects.toSatisfy(
				(err) => isRedirect(err) && err.location === '/home'
			);
			siteContent.set({ ...original, features: { ...original.features, noLandingPage: false } });
			expect(reroute(root)).toBeUndefined();
			const landing = await load(root);
			expect(landing.background).toBeTypeOf('function');
			await expect(landing.publicInfo).resolves.toBeNull();
		} finally {
			siteContent.set(original);
		}
	});

	it('shares the animation between the board and standings and skips it on Home', async () => {
		authState.user = { id: 8 };
		const scoreboard = await load({ url: new URL('http://localhost/scoreboard') });
		const challenges = await load({ url: new URL('http://localhost/challenges') });
		const home = await load({ url: new URL('http://localhost/home') });
		expect(scoreboard.background).toBeTypeOf('function');
		expect(challenges.background).toBe(scoreboard.background);
		expect(home.background).toBeUndefined();
	});

	beforeEach(() => {
		vi.clearAllMocks();
		authState.user = null;
		vi.mocked(loadUser).mockResolvedValue(undefined);
	});

	it.each(['/home', '/scoreboard'])(
		'renders %s while the account lookup is pending',
		async (route) => {
			let reject!: (err: Error) => void;
			loadUser.mockReturnValueOnce(new Promise((_, fail) => (reject = fail)));
			const result = await load({ url: new URL(route, 'http://localhost') });
			expect(loadUser).toHaveBeenCalledWith(false);
			reject(new Error('Error fetching user'));
			await expect(result.publicInfo).resolves.toBe('Error fetching user');
		}
	);

	it('allows logged out users to access forgot password', async () => {
		await expect(load({ url: new URL('http://localhost/forgot') } as any)).resolves.toEqual({});
		expect(loadUser).toHaveBeenCalledWith(false);
	});

	it('redirects logged out users away from protected routes', async () => {
		await expect(load({ url: new URL('http://localhost/challenges') } as any)).rejects.toSatisfy(
			(err) => isRedirect(err) && err.location === '/signIn'
		);
	});

	it('allows /admin to pass through so admin layout can render 404 directly without throwing', async () => {
		authState.user = null;
		await expect(load({ url: new URL('http://localhost/admin') } as any)).resolves.toEqual({});
	});

	it('allows guest routes for unauthenticated visitors', async () => {
		authState.user = null;
		await expect(load({ url: new URL('http://localhost/signIn') } as any)).resolves.toEqual({});
	});

	it('allows public access to specific team and account profiles for unauthenticated visitors', async () => {
		authState.user = null;
		await expect(load({ url: new URL('http://localhost/team/42') } as any)).resolves.toEqual({});
		await expect(load({ url: new URL('http://localhost/account/7') } as any)).resolves.toEqual({});
	});

	it.each([
		'/team',
		'/account',
		'/settings/profile',
		'/challenges?id=42',
		'/challenges?challenge=8'
	])('preserves the protected destination %s through sign in', async (destination) => {
		await expect(load({ url: new URL(destination, 'http://localhost') })).rejects.toSatisfy(
			(err) =>
				isRedirect(err) && err.location === '/signIn?redirect=' + encodeURIComponent(destination)
		);
	});

	it('shows a retry on connection failure without redirecting to sign in', async () => {
		loadUser.mockRejectedValueOnce(new Error('Offline'));
		const url = new URL('http://localhost/challenges?id=42');
		await expect(load({ url })).resolves.toEqual({ infoError: 'Offline' });
		authState.user = { id: 8 };
		await expect(load({ url })).resolves.toEqual({ background: expect.any(Function) });
	});

	it('redirects logged-in users away from guest-only routes', async () => {
		authState.user = { role: 'User' };
		await expect(load({ url: new URL('http://localhost/signIn') } as any)).rejects.toSatisfy(
			(err) => isRedirect(err) && err.location === '/challenges'
		);
	});
});
