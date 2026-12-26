<script lang="ts">
	import * as Table from '$lib/components/ui/table';
	import SolvePages from './SolvePages.svelte';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import CategoryIcon from './challenges/CategoryIcon.svelte';
	import { Button } from '$lib/components/ui/button';
	import { ArrowDown, ArrowUp, Droplet, Trophy } from '@lucide/svelte';
	import SolveTime from './SolveTime.svelte';
	import { formatNumber } from '$lib/utils/formatting';
	import type { solveHistory } from '$lib/utils/profile';
	import { milliseconds } from '$lib/utils/score-history';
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
		history,
		members,
		loading = false,
		category = $bindable(''),
		solver = $bindable('')
	}: {
		solves?: SolveRow[];
		history?: ReturnType<typeof solveHistory>;
		members?: Member[];
		loading?: boolean;
		category?: string;
		solver?: string;
	} = $props();

	const categories = $derived.by(() => {
		const names = new Set<string>();
		for (const { category } of solves) if (category) names.add(category);
		return Array.from(names).sort();
	});
	const showSolver = $derived(Array.isArray(members));
	const columns = $derived([
		{ key: 'name', label: 'Challenge' },
		{ key: 'category', label: 'Category' },
		{ key: 'points', label: 'Points' },
		...(showSolver ? [{ key: 'solver', label: 'Solved by' } as const] : []),
		{ key: 'timestamp', label: 'Solved' }
	] as const);
	let sortKey = $state<SortKey>('timestamp');
	let ascending = $state(false);
	let selectedPage = $state(1);

	function resetPage() {
		selectedPage = 1;
	}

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
		return memberNames.get(String(id)) ?? (id ? `Player #${id}` : '-');
	}

	function toggleSort(key: SortKey) {
		ascending = sortKey === key ? !ascending : key !== 'timestamp';
		sortKey = key;
		resetPage();
	}

	function sortValue(solve: SolveRow) {
		switch (sortKey) {
			case 'points':
				return getPoints(solve);
			case 'solver':
				return solverName(solve.user_id);
			case 'timestamp':
				return milliseconds(solve.timestamp) || 0;
			default:
				return solve[sortKey] ?? '';
		}
	}

	// Walk the chart's timestamp groups newest first, keeping input order within ties.
	function newestFirst(rows: ReturnType<typeof solveHistory>) {
		const result = new Array<Solve>(rows.length);
		let next = 0;
		let end = rows.length;
		while (end > 0) {
			let start = end - 1;
			const time = rows[start].time;
			while (start > 0 && rows[start - 1].time === time) start--;
			for (let i = start; i < end; i++) result[next++] = rows[i].solve;
			end = start;
		}
		return result;
	}

	const ordered = $derived.by<SolveRow[]>(() => {
		// The chart omits undated solves. Keep the table's zero-time fallback for those.
		if (sortKey === 'timestamp' && history && history.length === solves.length) {
			return ascending ? history.map((row) => row.solve) : newestFirst(history);
		}
		const direction = ascending ? 1 : -1;
		return solves
			.map((solve) => ({ solve, value: sortValue(solve) }))
			.sort((a, b) => (a.value === b.value ? 0 : (a.value < b.value ? -1 : 1) * direction))
			.map(({ solve }) => solve);
	});
	const sortedSolves = $derived(
		category || solver
			? ordered.filter(
					(s) => (!category || s.category === category) && (!solver || String(s.user_id) === solver)
				)
			: ordered
	);
</script>

{#if !loading && !solves.length}
	<EmptyState icon={Trophy} title="No solves yet" />
{:else}
	<div class="px-3 pb-3 sm:px-6">
		<div class="flex flex-wrap items-center justify-between gap-2 px-1 py-4">
			<h2
				class="flex items-baseline gap-2 text-sm font-bold tracking-tight min-[360px]:text-base sm:text-lg"
			>
				Solve history
				{#if !loading}<span
						class="text-sm font-medium text-muted-foreground tabular-nums max-[360px]:sr-only"
						>{sortedSolves.length}</span
					>{/if}
			</h2>
			<div class="ml-auto flex items-center gap-1 md:hidden">
				<select
					class="h-9 rounded-md border bg-background px-1 text-[13px] min-[375px]:px-2 min-[375px]:text-sm"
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
			<div class="flex min-w-0 flex-wrap items-center gap-2 empty:hidden max-md:w-full">
				{#if categories.length}
					<select
						aria-label="Filter by category"
						bind:value={category}
						onchange={resetPage}
						class="h-9 max-w-full min-w-0 rounded-md border bg-background px-2 text-sm max-md:flex-[1_1_7.5rem] md:max-w-44"
					>
						<option value="">All categories</option>
						{#each categories as c}<option value={c}>{c}</option>{/each}
					</select>
				{/if}
				{#if showSolver && memberNames.size}
					<select
						aria-label="Filter by member"
						bind:value={solver}
						onchange={resetPage}
						class="h-9 max-w-full min-w-0 rounded-md border bg-background px-2 text-sm max-md:flex-[1_1_7.5rem] md:max-w-44"
					>
						<option value="">All members</option>
						{#each memberNames as [id, name]}<option value={id}>{name}</option>{/each}
					</select>
				{/if}
				{#if category || solver}
					<Button
						variant="ghost"
						size="sm"
						class="max-md:ml-auto"
						onclick={() => {
							category = '';
							solver = '';
							resetPage();
						}}>Clear filters</Button
					>
				{/if}
			</div>
		</div>

		<SolvePages solves={sortedSolves} bind:selectedPage profile>
			{#snippet children(visible)}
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
									class={right ? 'text-right' : column.key === 'solver' ? 'pl-7' : ''}
								>
									<button
										type="button"
										class="inline-flex h-full items-center gap-1 rounded-sm text-[10px] font-bold tracking-wider text-muted-foreground uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:hidden"
										onclick={() => toggleSort(column.key)}
									>
										{column.label}
										{#if column.key === sortKey}
											{#if ascending}<ArrowUp class="size-3" />{:else}<ArrowDown
													class="size-3"
												/>{/if}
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
						{:else if !sortedSolves.length}
							<Table.Row class="max-md:block">
								<Table.Cell
									colspan={columns.length}
									class="py-12 text-center text-muted-foreground max-md:block"
									>No matching solves</Table.Cell
								>
							</Table.Row>
						{:else}
							{#each visible as solve}
								<tr
									data-slot="table-row"
									class={Table.rowClass(
										'max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:py-2 md:h-14 max-md:[&>td]:p-1'
									)}
								>
									<td
										data-slot="table-cell"
										class={Table.cellClass('font-semibold wrap-anywhere whitespace-normal')}
									>
										{#if solve.first_blood}<span title="First blood"
												><Droplet
													aria-label="First blood"
													class="mr-1 inline size-3.5 fill-current text-rose-500"
												/></span
											>{/if}
										{#if solve.id}
											<a href="/challenges?id={solve.id}" class="hover:underline"
												>{solve.name || '-'}</a
											>
										{:else}
											{solve.name || '-'}
										{/if}
									</td>
									<td
										data-slot="table-cell"
										class={Table.cellClass('min-w-0 whitespace-normal max-md:row-start-2')}
									>
										<span
											class="inline-flex max-w-full items-center gap-2 text-[13px] wrap-anywhere text-muted-foreground"
										>
											{#if solve.category}<CategoryIcon category={solve.category} />{/if}
											{solve.category || '-'}
										</span>
									</td>
									<td
										data-slot="table-cell"
										class={Table.cellClass(
											'text-right font-mono text-sm font-semibold text-teal-700 tabular-nums max-md:col-start-2 max-md:row-start-1 dark:text-teal-400'
										)}
									>
										{getPoints(solve)}<span class="md:hidden">&nbsp;pts</span>
									</td>
									{#if showSolver}
										<td
											data-slot="table-cell"
											class={Table.cellClass(
												'wrap-anywhere whitespace-normal max-md:col-span-2 max-md:row-start-3 max-md:text-xs md:pl-7'
											)}
										>
											<span class="text-muted-foreground md:hidden">Solved by </span>
											{#if solve.user_id}
												<a href="/account/{solve.user_id}" class="hover:underline"
													>{solverName(solve.user_id)}</a
												>
											{:else}
												{solverName(solve.user_id)}
											{/if}
										</td>
									{/if}
									<td
										data-slot="table-cell"
										class={Table.cellClass(
											'text-right text-muted-foreground max-md:col-start-2 max-md:row-start-2 max-md:text-xs'
										)}
									>
										<SolveTime timestamp={solve.timestamp} />
									</td>
								</tr>
							{/each}
						{/if}
					</Table.Body>
				</Table.Root>
			{/snippet}
		</SolvePages>
	</div>
{/if}
