<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Table from '$lib/components/ui/table/index.js';
	import SolvePages from '$lib/components/SolvePages.svelte';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import { Droplet, Trophy } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import type { Solve } from '$lib/types';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import { formatDate } from '$lib/utils/formatting';

	let {
		solves = [],
		loading = false,
		failure
	}: { solves?: Solve[]; loading?: boolean; failure?: Snippet } = $props();
</script>

<SolvePages {solves} {failure}>
	{#snippet children(visible, offset)}
		{#if !loading && solves.length === 0}
			<EmptyState
				icon={Trophy}
				title="No solves yet"
				description="Be the first to solve this challenge!"
			/>
		{:else}
			<div class="@container/solves w-full">
				<Table.Root class="w-full @max-md/solves:block">
					<Table.Header class="bg-transparent @max-md/solves:sr-only [&_tr]:border-b-0">
						<Table.Row class="hover:bg-transparent">
							<Table.Head
								class="w-[10%] text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
								>#</Table.Head
							>
							<Table.Head
								class="w-[50%] text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
								>{authState.userMode ? 'Player' : 'Team'}</Table.Head
							>
							<Table.Head
								class="w-[40%] text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
								>Date</Table.Head
							>
						</Table.Row>
					</Table.Header>

					<Table.Body class="@max-md/solves:block" aria-busy={loading}>
						{#if loading}
							<LoadingRows
								label="Loading solves"
								layout="challenge-solves"
								height="h-9"
								columns={['id', 'text', 'number']}
							/>
						{:else}
							{#each visible as s, i}
								<tr
									data-slot="table-row"
									class={Table.rowClass(
										'transition-colors @max-md/solves:grid @max-md/solves:grid-cols-[2.5rem_minmax(0,1fr)] @md/solves:border-b-0'
									)}
								>
									<td
										data-slot="table-cell"
										class={Table.cellClass(
											'font-medium @max-md/solves:row-span-2 @max-md/solves:px-1'
										)}
									>
										{#if offset + i === 0}
											<Droplet class="h-4 w-4 text-red-500" aria-hidden="true" />
											<span class="sr-only">First solve</span>
										{:else}
											<span class="font-mono text-xs text-muted-foreground">{offset + i + 1}</span>
										{/if}
									</td>
									<td
										data-slot="table-cell"
										class={Table.cellClass(
											'py-2 wrap-anywhere whitespace-normal @max-md/solves:pb-0'
										)}
									>
										<a
											href={authState.userMode ? '/account/' + s.id : '/team/' + s.id}
											class="cursor-pointer font-medium hover:underline"
										>
											{s.name}
										</a>
									</td>
									<td
										data-slot="table-cell"
										class={Table.cellClass(
											'py-2 text-right font-mono text-xs text-muted-foreground @max-md/solves:pt-1 @max-md/solves:text-left @max-md/solves:whitespace-normal'
										)}
									>
										{formatDate(s.timestamp)}
									</td>
								</tr>
							{/each}
						{/if}
					</Table.Body>
				</Table.Root>
			</div>
		{/if}
	{/snippet}
</SolvePages>
