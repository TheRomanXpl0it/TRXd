<script lang="ts">
	import { Tabs } from 'bits-ui';
	import SectionTabList from '$lib/components/SectionTabList.svelte';
	import { Info, Trophy } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { getSolves } from '$lib/challenges';
	import { Button } from '$lib/components/ui/button';
	import ChallengeSolvesTable from './ChallengeSolvesTable.svelte';

	let {
		challengeId,
		solveCount,
		value = $bindable('details'),
		children
	}: {
		challengeId: number;
		solveCount?: number;
		value?: string;
		children: Snippet;
	} = $props();

	// Fetch lazily and invalidate the list when a challenge refresh reports new solves.
	let results = $derived.by(() => {
		solveCount;
		return getSolves(challengeId);
	});
	const tabs = [
		{ id: 'details', label: 'Details', icon: Info },
		{ id: 'solves', label: 'Solves', icon: Trophy }
	];
</script>

<Tabs.Root bind:value class="min-w-0">
	<div class="mb-5 flex justify-center border-b border-border/60 pb-3">
		<SectionTabList label="Challenge views" {tabs} />
	</div>
	<Tabs.Content value="details" class="min-w-0 space-y-5">
		{@render children()}
	</Tabs.Content>
	<Tabs.Content value="solves" class="min-w-0 rounded-xl border p-2 sm:p-4">
		{#if value === 'solves'}
			{#await results}
				<ChallengeSolvesTable loading />
			{:then solves}
				<div class="content-reveal">
					<ChallengeSolvesTable {solves} />
				</div>
			{:catch error}
				<div class="space-y-3 py-8 text-center">
					<p role="alert" class="text-sm text-destructive">
						{error?.message || 'Failed to load solves'}
					</p>
					<Button variant="outline" size="sm" onclick={() => (results = getSolves(challengeId))}
						>Try again</Button
					>
				</div>
			{/await}
		{/if}
	</Tabs.Content>
</Tabs.Root>
