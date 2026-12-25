import { getChallenge } from '$lib/challenges';
import { authState } from '$lib/stores/auth';
import { isAuthor } from '$lib/utils/roles';
import { error } from '@sveltejs/kit';

export async function load({ params, fetch, parent }) {
	await parent();
	if (!isAuthor(authState.user?.role)) error(404, 'Challenge not found');
	try {
		const challenge = await getChallenge(params.id, fetch);
		return { challenge };
	} catch (err: any) {
		const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
		const message =
			err?.message || (status === 404 ? 'Challenge not found' : 'Failed to load challenge');
		throw error(status, message);
	}
}
