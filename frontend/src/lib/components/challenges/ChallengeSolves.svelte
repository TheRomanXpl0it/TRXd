<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { untrack } from 'svelte';
	import type { Solve } from '$lib/types';
	import { challengeSolvesQuery } from '$lib/utils/challenge-solves';
	import { Button } from '$lib/components/ui/button';
	import { userError } from '$lib/utils/errors';
	import ChallengeSolvesTable from './ChallengeSolvesTable.svelte';

	let {
		active,
		challengeId,
		solveCount,
		onSolves
	}: {
		active: boolean;
		challengeId: number;
		solveCount?: number;
		onSolves?: (id: number, rows: Solve[]) => void;
	} = $props();

	const results = createQuery(() => ({
		...challengeSolvesQuery(challengeId, solveCount),
		enabled: active
	}));

	// Keep one cache entry per challenge so a failed refresh retains the last page.
	$effect(() => {
		if (!active || !results.isSuccess || results.fetchStatus !== 'idle') return;
		if (results.data.count !== solveCount) {
			void results.refetch();
		} else {
			const { rows } = results.data;
			const id = challengeId;
			untrack(() => onSolves?.(id, rows));
		}
	});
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

{#if active}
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
