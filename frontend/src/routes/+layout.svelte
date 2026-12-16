<script lang="ts">
	import '../App.css';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { ModeWatcher } from 'mode-watcher';
	import Layout from '$lib/components/Layout.svelte';
	import { siteContent } from '$lib/site-content';
	import { authState } from '$lib/stores/auth';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import LoadingSection from '$lib/components/LoadingSection.svelte';

	let { children } = $props();

	// The static shell is visible while SvelteKit awaits the initial page data.
	onMount(() => {
		document.getElementById('app-loading')?.remove();
	});

	const queryClient = new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				gcTime: 5 * 60 * 1000,
				retry: 1,
				refetchOnWindowFocus: false
			}
		}
	});
</script>

<svelte:head>
	<title>{$siteContent.brand.browserTitle}</title>
</svelte:head>

<QueryClientProvider client={queryClient}>
	<Tooltip.Provider delayDuration={400}>
		<Toaster position="bottom-right" class="!justify-center md:!justify-end" />
		<ModeWatcher disableHeadScriptInjection />

		{#if !authState.ready}
			<div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
				<LoadingSection label="Loading page" />
			</div>
		{:else}
			<Layout
				user={authState.user}
				userMode={authState.userMode ?? false}
				isLandingPage={page.url.pathname === '/'}
			>
				{@render children()}
			</Layout>
		{/if}
	</Tooltip.Provider>
</QueryClientProvider>
