<script lang="ts">
	import { Tabs } from 'bits-ui';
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
	<Tabs.List aria-label="Challenge views" class="mb-5 flex gap-5 border-b">
		{#each tabs as tab}
			<Tabs.Trigger
				value={tab.id}
				class="-mb-px inline-flex h-10 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=active]:border-teal-500 data-[state=active]:text-foreground"
			>
				<tab.icon class="size-4" />
				{tab.label}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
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
