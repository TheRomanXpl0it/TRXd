import type { QueryClient } from '@tanstack/svelte-query';
import { getInstances } from '$lib/instances';

export const adminInstancesKey = ['admin-instances'] as const;

// The dashboard and the instance list use the same unpaginated endpoint.
export function loadAdminInstances(client: QueryClient, refresh = false) {
	return client.fetchQuery({
		queryKey: adminInstancesKey,
		queryFn: async () => (await getInstances()) ?? [],
		staleTime: refresh ? 0 : 30_000,
		gcTime: 60_000,
		retry: false
	});
}
