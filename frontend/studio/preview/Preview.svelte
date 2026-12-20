<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import Layout from '$lib/components/Layout.svelte';
	import { authState } from '$lib/stores/auth';
	import Home from '../../src/routes/home/+page.svelte';
	import Landing from '../../src/routes/+page.svelte';
	import SignIn from '../../src/routes/signIn/+page.svelte';
	import Challenges from '../../src/routes/challenges/+page.svelte';
	import Scoreboard from '../../src/routes/scoreboard/+page.svelte';
	import { page } from './router';

	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity } }
	});
</script>

<QueryClientProvider {client}>
	<Tooltip.Provider delayDuration={400}>
		{#key $page.name}
			<Layout user={authState.user} userMode={false} isLandingPage={$page.name === 'landing'}>
				{#if $page.name === 'home'}
					<Home />
				{:else if $page.name === 'landing'}
					<Landing />
				{:else if $page.name === 'signIn'}
					<div inert><SignIn /></div>
				{:else if $page.name === 'challenges'}
					<Challenges />
				{:else}
					<Scoreboard />
				{/if}
			</Layout>
		{/key}
	</Tooltip.Provider>
</QueryClientProvider>
