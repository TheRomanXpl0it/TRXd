import type { QueryClient } from '@tanstack/svelte-query';
import { loadUser } from '$lib/stores/auth';
import { userError } from '$lib/utils/errors';
import { showSuccess, showWarning } from '$lib/utils/toast';

export async function refreshProfile(client: QueryClient, isTeam: boolean) {
	const refreshed = await Promise.allSettled([
		loadUser(true),
		client.invalidateQueries({ queryKey: [isTeam ? 'team' : 'user'] }, { throwOnError: true })
	]);
	const related = isTeam ? ['teams'] : ['users', 'team'];
	for (const key of [...related, 'scoreboard', 'scoreboard-graph']) {
		void client.invalidateQueries({ queryKey: [key] });
	}
	const failure = refreshed.find((result) => result.status === 'rejected');
	if (failure) {
		showWarning(
			`Changes saved, but your account could not be refreshed. ${userError(failure.reason, 'Please reload the page.')}`
		);
	} else {
		showSuccess(isTeam ? 'Team updated successfully.' : 'Profile updated successfully.');
	}
}
