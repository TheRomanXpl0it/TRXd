import type { QueryClient } from '@tanstack/svelte-query';
import { loadUser } from '$lib/stores/auth';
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
	if (refreshed.some((result) => result.status === 'rejected')) {
		showWarning('Changes saved. Reload the page to refresh your account details.');
	} else {
		showSuccess(isTeam ? 'Team updated successfully.' : 'Profile updated successfully.');
	}
}
