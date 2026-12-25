<script lang="ts">
	import { Tabs } from 'bits-ui';
	import { Info, Trophy } from '@lucide/svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { untrack, type Snippet } from 'svelte';
	import type { Solve } from '$lib/types';
	import { challengeSolvesQuery } from '$lib/utils/challenge-solves';
	import { Button } from '$lib/components/ui/button';
	import { userError } from '$lib/utils/errors';
	import ChallengeSolvesTable from './ChallengeSolvesTable.svelte';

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

	const results = createQuery(() => ({
		...challengeSolvesQuery(challengeId, solveCount),
		enabled: value === 'solves'
	}));

	// Keep one cache entry per challenge so a failed refresh retains the last page.
	$effect(() => {
		if (value !== 'solves' || !results.isSuccess || results.fetchStatus !== 'idle') return;
		if (results.data.count !== solveCount) {
			void results.refetch();
		} else {
			const { rows } = results.data;
			const id = challengeId;
			untrack(() => onSolves?.(id, rows));
		}
	});

	const tabs = [
		{ id: 'details', label: 'Details', icon: Info },
		{ id: 'solves', label: 'Solves', icon: Trophy }
	];
</script>

{#snippet failure()}
	{#if results.error}
		<div class="max-h-[40dvh] space-y-3 overflow-y-auto py-4 text-center">
			<p role="alert" class="text-sm wrap-anywhere text-destructive">
				{userError(results.error, 'Failed to load solves')}
				{#if results.data?.rows.length}
					<span class="block text-muted-foreground">Showing the last loaded solves.</span>
				{/if}
			</p>
			<Button
				variant="outline"
				size="sm"
				disabled={results.isFetching}
				onclick={() => results.refetch()}>Try again</Button
			>
		</div>
	{/if}
{/snippet}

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
			{#if results.data && (!results.error || results.data.rows.length)}
				<div class="content-reveal" aria-busy={results.isFetching}>
					<ChallengeSolvesTable solves={results.data.rows} {failure} />
				</div>
			{:else if results.error}
				{@render failure()}
			{:else}
				<ChallengeSolvesTable loading />
			{/if}
		{/if}
	</Tabs.Content>
</Tabs.Root>
