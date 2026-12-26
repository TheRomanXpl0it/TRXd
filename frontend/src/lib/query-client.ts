import { QueryClient } from '@tanstack/svelte-query';

// The SPA uses this client for both route prefetching and mounted queries.
export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			gcTime: 5 * 60 * 1000,
			retry: (count, error) => {
				if (count > 0 || !navigator.onLine) return false;
				const status = 'status' in error ? Number(error.status) : 0;
				return !status || status === 408 || status >= 500;
			},
			refetchOnReconnect: 'always',
			refetchOnWindowFocus: false
		}
	}
});

// Profile details can include entire solve histories. Keep directory pages on the default lifetime.
queryClient.setQueryDefaults(['user'], { gcTime: 60_000 });
queryClient.setQueryDefaults(['team'], { gcTime: 60_000 });
