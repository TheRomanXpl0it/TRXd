<script lang="ts">
	import { page } from '$app/stores';
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { Minimize2, Maximize2, RefreshCw } from '@lucide/svelte';
	import ScoreHistory from '$lib/components/scoreboard/ScoreHistory.svelte';
	import Standings from '$lib/components/scoreboard/Standings.svelte';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import { Button } from '$lib/components/ui/button';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { getScoreboard, getGraphData } from '$lib/scoreboard';
	import { siteContent } from '$lib/site-content';
	import { authState } from '$lib/stores/auth';
	import { pageFromUrl } from '$lib/utils/pagination';
	import { buildHistory, formatScore, milliseconds } from '$lib/utils/score-history';

	const perPage = 20;
	const currentPage = $derived(pageFromUrl($page.url));
	let compact = $state(false);
	let now = $state(Date.now());
	const start = $derived(milliseconds(authState.startTime));
	const end = $derived(milliseconds(authState.endTime));
	const upcoming = $derived(start > now);
	const ended = $derived(end <= now);
	const live = $derived(!upcoming && !ended && (Number.isFinite(start) || Number.isFinite(end)));
	const refreshInterval = $derived(live ? 30_000 : false);

	const rankings = createQuery(() => ({
		queryKey: ['scoreboard', currentPage, perPage],
		queryFn: () => getScoreboard(currentPage, perPage),
		refetchInterval: refreshInterval,
		placeholderData: keepPreviousData
	}));

	const graph = createQuery(() => ({
		queryKey: ['scoreboard-graph'],
		queryFn: getGraphData,
		refetchInterval: refreshInterval
	}));

	// Reuse page one for official gaps. The graph only includes a configured subset.
	const leaders = createQuery(() => ({
		queryKey: ['scoreboard', 1, perPage],
		queryFn: () => getScoreboard(1, perPage),
		enabled: currentPage > 1,
		refetchInterval: refreshInterval
	}));

	const rows = $derived((rankings.data?.data ?? []).filter((row) => row.score >= 0));
	const count = $derived(rankings.data?.pagination?.total ?? rows.length);
	const displayedPage = $derived(rankings.data?.pagination?.page ?? currentPage);
	const leader = $derived(displayedPage === 1 ? rows[0]?.score : leaders.data?.data[0]?.score);
	const history = $derived(
		buildHistory(
			graph.data ?? [],
			authState.startTime,
			authState.endTime,
			graph.dataUpdatedAt || Date.now()
		)
	);
	const refreshing = $derived(rankings.isFetching || graph.isFetching || leaders.isFetching);
	const updated = $derived(rankings.dataUpdatedAt ? new Date(rankings.dataUpdatedAt) : null);
	const entity = $derived(authState.userMode ? 'player' : 'team');

	function refresh() {
		void rankings.refetch();
		void graph.refetch();
		if (currentPage > 1) void leaders.refetch();
	}

	// Start and stop polling at the event boundaries, even in a tab left open all day.
	$effect(() => {
		const next = upcoming ? start : end;
		if (!Number.isFinite(next) || next <= now) return;
		const timer = setTimeout(
			() => {
				now = Date.now();
				if (now >= next) refresh();
			},
			Math.min(next - now, 2_147_483_647)
		);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<title>Scoreboard - {$siteContent.brand.browserTitle}</title>
</svelte:head>

<div class="relative space-y-4 sm:space-y-6 sm:py-3">
	<header class="flex items-center justify-between gap-2">
		<div class="flex min-w-0 items-center gap-2 sm:gap-4">
			<h1
				class="text-[1.7rem] leading-tight font-extrabold tracking-tight min-[390px]:text-3xl sm:text-4xl"
			>
				Scoreboard
			</h1>
			{#if live && !rankings.error}
				<span
					class="hidden items-center gap-1.5 rounded-full bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-500/20 ring-inset min-[360px]:inline-flex dark:text-teal-300"
				>
					<span class="size-1.5 rounded-full bg-teal-500 dark:bg-teal-400"></span>Live
				</span>
			{:else if upcoming || ended}
				<span class="hidden text-xs font-medium text-muted-foreground min-[375px]:block sm:text-sm"
					>{upcoming ? 'Upcoming' : 'Final'}</span
				>
			{/if}
		</div>
		<div class="flex items-center gap-1.5 sm:gap-2">
			<div
				class="mr-2 hidden h-5 w-28 items-center justify-end gap-3 text-sm whitespace-nowrap text-muted-foreground tabular-nums sm:flex lg:w-68"
			>
				{#if rankings.isLoading}
					<Skeleton class="h-3 w-16" />
					<Skeleton class="hidden h-3 w-28 lg:block" />
				{:else if !rankings.error || rows.length}
					<span>{formatScore(count)} {entity}{count === 1 ? '' : 's'}</span>
					{#if updated}
						<span class="hidden border-l pl-3 lg:block">
							Updated <time datetime={updated.toISOString()}
								>{updated.toLocaleTimeString('en-GB')}</time
							>
						</span>
					{/if}
				{/if}
			</div>
			<Button
				variant="outline"
				size="icon"
				aria-label="Refresh scores"
				title="Refresh scores"
				disabled={refreshing}
				onclick={refresh}
			>
				<RefreshCw class={refreshing ? 'motion-safe:animate-spin' : ''} />
			</Button>
			<Button
				variant="outline"
				size="icon"
				aria-pressed={compact}
				aria-label={compact ? 'Full View' : 'Compact View (Hide Legend)'}
				title={compact ? 'Show full chart' : 'Compact chart'}
				onclick={() => (compact = !compact)}
			>
				{#if compact}<Maximize2 />{:else}<Minimize2 />{/if}
			</Button>
		</div>
	</header>

	{#if graph.error && history.series.length}
		<ErrorMessage
			title="Score history unavailable"
			message={graph.error.message}
			onRetry={() => graph.refetch()}
		/>
	{/if}
	<ScoreHistory
		{history}
		{compact}
		userMode={authState.userMode}
		loading={graph.isLoading}
		error={graph.error?.message}
		retry={() => graph.refetch()}
	/>

	{#if rankings.error}
		<ErrorMessage
			title="Error loading scoreboard"
			message={rankings.error.message}
			onRetry={() => rankings.refetch()}
		/>
	{/if}
	{#if !rankings.error || rows.length}
		<Standings
			{rows}
			{leader}
			offset={(displayedPage - 1) * perPage}
			userMode={authState.userMode}
			ownId={authState.user?.team_id}
			loading={rankings.isLoading}
			refreshing={rankings.isFetching}
		/>
		<TablePagination {count} {perPage} {currentPage} tableId="scoreboard-table" />
	{/if}
</div>
