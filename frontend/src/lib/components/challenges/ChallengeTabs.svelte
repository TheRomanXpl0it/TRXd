<script lang="ts">
	import { Tabs } from 'bits-ui';
	import { Info, Trophy } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { Solve } from '$lib/types';
	import ChallengeSolves from './ChallengeSolves.svelte';

	let {
		challengeId,
		solveCount,
		onSolves,
		value = $bindable('details'),
		children
	}: {
		challengeId: number;
		solveCount?: number;
		onSolves?: (id: number, rows: Solve[]) => void;
		value?: string;
		children: Snippet;
	} = $props();

	// Once opened, keep the query attached until the dialog closes. A long
	// visit to Details must not evict the last successful list during an outage.
	let viewed = $state(false);
	$effect.pre(() => {
		if (value === 'solves') viewed = true;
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
		{#if viewed}
			<ChallengeSolves active={value === 'solves'} {challengeId} {solveCount} {onSolves} />
		{/if}
	</Tabs.Content>
</Tabs.Root>
