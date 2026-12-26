import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { preloadProfile } from '$lib/components/settings/profile-query';

const { authState, prefetchQuery } = vi.hoisted(() => ({
	authState: { ready: true, userMode: false, user: { id: 5, team_id: 17 as number | null } },
	prefetchQuery: vi.fn()
}));
vi.mock('$lib/stores/auth', () => ({ authState }));
vi.mock('$lib/query-client', () => ({ queryClient: { prefetchQuery } }));

describe('settings startup', () => {
	const profile = new URL('/settings/profile', location.href);
	const team = new URL('/settings/team', location.href);
	const previous = location.href;

	beforeEach(() => {
		prefetchQuery.mockClear();
		authState.ready = true;
		authState.userMode = false;
		authState.user.team_id = 17;
		history.replaceState(null, '', profile);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		history.replaceState(null, '', previous);
	});

	it('leaves hover, incomplete account checks and offline visits to the form', () => {
		expect(preloadProfile(team, true)).toEqual({});
		authState.ready = false;
		expect(preloadProfile(profile, false)).toEqual({});
		authState.ready = true;
		vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
		expect(preloadProfile(profile, false)).toEqual({});
		expect(prefetchQuery).not.toHaveBeenCalled();
	});

	it('reuses the account query key, including the personal team ID in solo mode', () => {
		expect(preloadProfile(profile, false)).toEqual({ prefetchedProfile: 5 });
		expect(prefetchQuery).toHaveBeenLastCalledWith(
			expect.objectContaining({ queryKey: ['user', 5, false] })
		);
		authState.userMode = true;
		expect(preloadProfile(profile, false)).toEqual({ prefetchedProfile: 17 });
		expect(prefetchQuery).toHaveBeenLastCalledWith(
			expect.objectContaining({ queryKey: ['user', 17, true] })
		);
	});

	it('only requests teams that can open the form', () => {
		history.replaceState(null, '', team);
		authState.userMode = true;
		expect(preloadProfile(team, true)).toEqual({});
		authState.userMode = false;
		authState.user.team_id = null;
		expect(preloadProfile(team, true)).toEqual({});
		authState.user.team_id = 17;
		expect(preloadProfile(team, true)).toEqual({ prefetchedProfile: 17 });
		expect(prefetchQuery).toHaveBeenCalledOnce();
		expect(prefetchQuery).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['team', 17] }));
	});
});
