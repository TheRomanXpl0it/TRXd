import { preloadProfile } from '$lib/components/settings/profile-query';

export async function load({ url, parent }) {
	await parent();
	return preloadProfile(url, false);
}
