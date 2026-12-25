<script lang="ts">
	import '../App.css';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { ModeWatcher } from 'mode-watcher';
	import Layout from '$lib/components/Layout.svelte';
	import { siteContent } from '$lib/site-content';
	import { applyTheme } from '$lib/branding';
	import { authState } from '$lib/stores/auth';
	import { onlineManager, QueryClientProvider } from '@tanstack/svelte-query';
	import { queryClient } from '$lib/query-client';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';

	let { children, data } = $props();
	$effect.pre(() => applyTheme($siteContent.theme));

	let retrying = $state(false);
	let offline = $state(false);

	async function updateConnection() {
		offline = !navigator.onLine;
		onlineManager.setOnline(!offline);
		// TanStack handles active reads. Only retry initialization if it actually failed.
		if (!offline && !authState.ready && (data.infoError || (await data.publicInfo))) {
			await retryInfo();
		}
	}

	async function retryInfo() {
		if (retrying) return;
		retrying = true;
		try {
			await invalidateAll();
		} finally {
			retrying = false;
		}
	}

	// The static shell is visible while SvelteKit awaits the initial page data.
	onMount(() => {
		document.getElementById('app-loading')?.remove();
		if (!navigator.onLine) void updateConnection();
	});
</script>

<svelte:window onoffline={updateConnection} ononline={updateConnection} />

<svelte:head>
	<title>{$siteContent.brand.browserTitle}</title>
	<link rel="icon" href={$siteContent.brand.favicon} />
</svelte:head>

<QueryClientProvider client={queryClient}>
	<Tooltip.Provider delayDuration={400}>
		<Toaster position="bottom-right" class="!justify-center md:!justify-end" />
		<ModeWatcher disableHeadScriptInjection />

		{#if offline}
			<div
				role="status"
				class="relative z-50 bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-950 dark:bg-amber-950 dark:text-amber-100"
			>
				You're offline. Updates will resume when you reconnect.
			</div>
		{/if}

		{#if data.infoError && !retrying}
			<main class="mx-auto max-w-2xl px-4 py-10">
				<ErrorMessage
					title="Unable to load event information"
					message={data.infoError}
					onRetry={retryInfo}
				/>
			</main>
		{:else if !data.publicInfo && (!authState.ready || retrying)}
			<div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
				<LoadingSection label="Loading page" />
			</div>
		{:else}
			{#if data.publicInfo && !authState.ready && !retrying}
				{#await data.publicInfo then error}
					{#if error}
						<div class="mx-auto max-w-2xl px-4 py-3">
							<ErrorMessage
								title="Unable to load event information"
								message={error}
								onRetry={retryInfo}
							/>
						</div>
					{/if}
				{/await}
			{/if}
			<Layout
				user={authState.user}
				userMode={authState.userMode ?? false}
				accountPending={!authState.ready}
				isLandingPage={page.url.pathname === '/'}
			>
				{@render children()}
			</Layout>
		{/if}
	</Tooltip.Provider>
</QueryClientProvider>
