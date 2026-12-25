<script lang="ts">
	import { page } from '$app/stores';
	import { siteContent } from '$lib/site-content';
	import { errorTitle, isNetworkError } from '$lib/utils/errors';
	import NotFound from '$lib/components/NotFound.svelte';

	const status = $derived($page.status ?? 404);
	const message = $derived($page.error?.message ?? '');
	const isConnectionError = $derived(isNetworkError(message));
</script>

<svelte:head>
	<title
		>{isConnectionError ? 'Connection error' : errorTitle(status)} | {$siteContent.brand
			.browserTitle}</title
	>
</svelte:head>

<NotFound {status} {message} {isConnectionError} />
