<script lang="ts">
	import * as Table from '$lib/components/ui/table';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import StatusBadge from '$lib/components/ui/status-badge.svelte';
	import { Button } from '$lib/components/ui/button';
	import { ArrowDown, ArrowUp, ChartLine, Trophy } from '@lucide/svelte';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { formatDate, formatTimeSince, formatNumber } from '$lib/utils/formatting';
	import type { Solve } from '$lib/types';

	type SolveRow = Partial<Solve> & { value?: number; score?: number };
	type Member = {
		id?: number;
		user_id?: number;
		name?: string;
		username?: string;
		displayName?: string;
	};
	type SortKey = 'name' | 'category' | 'points' | 'timestamp' | 'solver';

	let {
		solves = [],
		members,
		loading = false
	}: { solves?: SolveRow[]; members?: Member[]; loading?: boolean } = $props();

	const showSolver = $derived(Array.isArray(members));
	const columns = $derived([
		{ key: 'name', label: 'Challenge' },
		{ key: 'category', label: 'Category' },
		{ key: 'points', label: 'Points' },
		...(showSolver ? [{ key: 'solver', label: 'Solved by' } as const] : []),
		{ key: 'timestamp', label: 'Ago' }
	] as const);
	let sortKey = $state<SortKey>('timestamp');
	let ascending = $state(false);

	const getPoints = (s: SolveRow) => formatNumber(s.points ?? s.value ?? s.score);
	const memberNames = $derived.by(() => {
		const names = new Map<string, string>();
		for (const member of members ?? []) {
			const id = member.id ?? member.user_id;
			if (id != null)
				names.set(String(id), member.name ?? member.username ?? member.displayName ?? 'Unknown');
		}
		return names;
	});

	function solverName(id?: number) {
		return memberNames.get(String(id)) ?? '-';
	}

	function toggleSort(key: SortKey) {
		ascending = sortKey === key ? !ascending : key !== 'timestamp';
		sortKey = key;
	}

	function sortValue(solve: SolveRow) {
		switch (sortKey) {
			case 'points':
				return getPoints(solve);
			case 'solver':
				return solverName(solve.user_id);
			case 'timestamp':
				return new Date(solve.timestamp ?? 0).getTime() || 0;
			default:
				return solve[sortKey] ?? '';
		}
	}

	const sortedSolves = $derived.by(() => {
		const source = Array.isArray(solves) ? [...solves] : [];
		return source.sort((a, b) => {
			const first = sortValue(a);
			const second = sortValue(b);
			if (first === second) return 0;
			return (first < second ? -1 : 1) * (ascending ? 1 : -1);
		});
	});
</script>

{#if !loading && !sortedSolves.length}
	<EmptyState icon={Trophy} title="No solves yet" description="Solve challenges to see them here" />
{:else}
	<div class="px-3 pb-3 sm:px-6">
		<div class="flex flex-wrap items-center justify-between gap-2 px-1 py-4">
			<h3 class="flex items-center gap-2 text-xl font-semibold">
				<ChartLine class="size-5 text-muted-foreground" />
				Solves
			</h3>
			<div class="flex items-center gap-1 md:hidden">
				<select
					class="h-9 rounded-md border bg-background px-2 text-sm"
					aria-label="Sort solves by"
					value={sortKey}
					onchange={(event) => toggleSort(event.currentTarget.value as SortKey)}
				>
					{#each columns as column}
						<option value={column.key}>{column.key === 'timestamp' ? 'Time' : column.label}</option>
					{/each}
				</select>
				<Button
					variant="outline"
					size="icon"
					aria-label={ascending ? 'Sort descending' : 'Sort ascending'}
					onclick={() => toggleSort(sortKey)}
				>
					{#if ascending}<ArrowUp />{:else}<ArrowDown />{/if}
				</Button>
			</div>
		</div>

		<Table.Root aria-label="Solves" class="max-md:block">
			<Table.Header class="max-md:sr-only">
				<Table.Row class="hover:bg-transparent">
					{#each columns as column}
						{@const right = column.key === 'timestamp' || column.key === 'points'}
						<Table.Head
							aria-sort={column.key === sortKey
								? ascending
									? 'ascending'
									: 'descending'
								: undefined}
							class={right ? 'text-right' : ''}
						>
							<button
								type="button"
								class="inline-flex h-full items-center gap-1 rounded-sm text-[10px] font-bold tracking-wider text-muted-foreground uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:hidden"
								onclick={() => toggleSort(column.key)}
							>
								{column.label}
								{#if column.key === sortKey}
									{#if ascending}<ArrowUp class="size-3" />{:else}<ArrowDown class="size-3" />{/if}
								{/if}
							</button>
							<span class="md:hidden">{column.label}</span>
						</Table.Head>
					{/each}
				</Table.Row>
			</Table.Header>
			<Table.Body class="max-md:block" aria-busy={loading}>
				{#if loading}
					<LoadingRows
						label="Loading team solves"
						layout="solves"
						columns={['text', 'badge', 'number', 'number']}
					/>
				{:else}
					{#each sortedSolves as solve}
						<Table.Row
							class="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:py-2 max-md:[&>td]:p-1"
						>
							<Table.Cell class="font-medium wrap-anywhere whitespace-normal">
								{#if solve.id}
									<a href="/challenges?id={solve.id}" class="hover:underline">{solve.name || '-'}</a
									>
								{:else}
									{solve.name || '-'}
								{/if}
							</Table.Cell>
							<Table.Cell class="min-w-0 whitespace-normal max-md:row-start-2">
								<StatusBadge variant="category" class="max-w-full wrap-anywhere"
									>{solve.category || '-'}</StatusBadge
								>
							</Table.Cell>
							<Table.Cell
								class="text-right font-mono text-sm font-medium tabular-nums max-md:col-start-2 max-md:row-start-1"
							>
								{getPoints(solve)}<span class="md:hidden">&nbsp;pts</span>
							</Table.Cell>
							{#if showSolver}
								<Table.Cell
									class="wrap-anywhere whitespace-normal max-md:col-span-2 max-md:row-start-3 max-md:text-xs"
								>
									<span class="text-muted-foreground md:hidden">Solved by </span>
									{#if solve.user_id}
										<a href="/account/{solve.user_id}" class="hover:underline"
											>{solverName(solve.user_id)}</a
										>
									{:else}
										{solverName(solve.user_id)}
									{/if}
								</Table.Cell>
							{/if}
							<Table.Cell
								class="text-right max-md:col-start-2 max-md:row-start-2 max-md:text-xs max-md:text-muted-foreground"
							>
								<Tooltip.Root>
									<Tooltip.Trigger class="cursor-help">
										{formatTimeSince(solve.timestamp)}
									</Tooltip.Trigger>
									<Tooltip.Content><p>{formatDate(solve.timestamp)}</p></Tooltip.Content>
								</Tooltip.Root>
							</Table.Cell>
						</Table.Row>
					{/each}
				{/if}
			</Table.Body>
		</Table.Root>
	</div>
{/if}
