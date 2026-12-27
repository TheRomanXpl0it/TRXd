import { getChallenge } from '$lib/challenges';
import { authState } from '$lib/stores/auth';
import { parseApiId } from '$lib/utils/limits';
import { isAuthor } from '$lib/utils/roles';
import { error } from '@sveltejs/kit';

export async function load({ params, fetch, parent }) {
	await parent();
	const id = parseApiId(params.id);
	if (!isAuthor(authState.user?.role) || id === null) error(404, 'Challenge not found');
	try {
		const challenge = await getChallenge(id, fetch);
		return { challenge };
	} catch (err: any) {
		const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
		const message =
			err?.message || (status === 404 ? 'Challenge not found' : 'Failed to load challenge');
		throw error(status, message);
	}
}
