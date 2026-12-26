import { browser } from '$app/environment';
import { queryClient } from '$lib/query-client';
import { authState } from '$lib/stores/auth';
import { getTeam } from '$lib/team';
import { getUserData } from '$lib/user';
import { profileId } from '$lib/utils/profile-id';

export function settingsId(team: boolean) {
	const { user, userMode } = authState;
	return profileId(team || userMode ? user?.team_id : user?.id);
}

export function profileQuery(team: boolean, id: number | null) {
	const { userMode } = authState;
	return {
		queryKey: team ? ['team', id] : ['user', id, userMode],
		queryFn: () => (team ? getTeam(id!) : getUserData(id!, userMode)),
		enabled: id !== null,
		staleTime: 10_000
	};
}

// The parent has resolved /info. Only start a direct visit's own query,
// never a link hover or an unavailable team page. Rendering stays independent.
export function preloadProfile(url: URL, team: boolean) {
	if (!browser || !navigator.onLine || location.pathname !== url.pathname) return {};
	if (!authState.ready || !authState.user || (team && authState.userMode)) return {};
	const id = settingsId(team);
	if (!id) return {};
	void queryClient.prefetchQuery(profileQuery(team, id));
	return { prefetchedProfile: id };
}
