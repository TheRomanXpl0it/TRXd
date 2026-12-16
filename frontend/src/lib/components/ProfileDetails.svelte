<script lang="ts">
	import { Tabs } from 'bits-ui';
	import SectionTabList from '$lib/components/SectionTabList.svelte';
	import { LayoutGrid, List } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { Team, User } from '$lib/types';
	import { authState } from '$lib/stores/auth';
	import * as Card from '$lib/components/ui/card';
	import RadarChart from './RadarChart.svelte';
	import CategoryBreakdown from './CategoryBreakdown.svelte';

	let {
		profile,
		label,
		members,
		children
	}: {
		profile: Team | User;
		label: string;
		members?: Snippet;
		children: Snippet;
	} = $props();

	const tabs = [
		{ id: 'overview', label: 'Overview', icon: LayoutGrid },
		{ id: 'solves', label: 'Solves', icon: List }
	];
	const notStarted = $derived(
		authState.ready && authState.startTime && new Date(authState.startTime).getTime() > Date.now()
	);
	let active = $state('overview');
</script>

<Tabs.Root bind:value={active} class="min-w-0 space-y-6">
	<div class="flex justify-center">
		<SectionTabList {label} {tabs} />
	</div>
	<Tabs.Content value="overview">
		{#if active === 'overview'}
			<div class="grid gap-4 lg:grid-cols-7">
				<Card.Root
					class="flex flex-col items-center justify-center border-0 shadow-sm {notStarted
						? 'lg:col-span-7'
						: 'lg:col-span-3'}"
				>
					<Card.Content class="w-full px-3 sm:px-6">
						<RadarChart
							solves={profile.solves}
							totalChallenges={profile.total_category_challenges}
						/>
					</Card.Content>
				</Card.Root>
				{#if !notStarted}
					<div class="flex flex-col gap-4 lg:col-span-4">
						<CategoryBreakdown
							solves={profile.solves}
							totalCategoryChallenges={profile.total_category_challenges}
						/>
					</div>
				{/if}
				{@render members?.()}
			</div>
		{/if}
	</Tabs.Content>
	<Tabs.Content value="solves">
		{#if active === 'solves'}
			<Card.Root class="content-reveal overflow-hidden border-0 py-0 shadow-sm">
				<Card.Content class="p-0">
					{@render children()}
				</Card.Content>
			</Card.Root>
		{/if}
	</Tabs.Content>
</Tabs.Root>
