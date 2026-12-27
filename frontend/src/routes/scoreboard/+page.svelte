<script lang="ts">
	import { page } from '$app/stores';
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { PanelRightClose, PanelRightOpen, RefreshCw } from '@lucide/svelte';
	import ScoreHistory from '$lib/components/scoreboard/ScoreHistory.svelte';
	import Standings from '$lib/components/scoreboard/Standings.svelte';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import { Button } from '$lib/components/ui/button';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { getScoreboard, getGraphData } from '$lib/scoreboard';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { authState } from '$lib/stores/auth';
	import { pageFromUrl } from '$lib/utils/pagination';
	import { formatScore, historyCache, historyReader, milliseconds } from '$lib/utils/score-history';

	const perPage = 20;
	const currentPage = $derived(pageFromUrl($page.url, perPage));
	let legendHidden = $state(false);
	let now = $state(Date.now());
	// Public rankings can arrive before the event mode and schedule.
	const info = $derived(authState.ready === false ? null : authState);
	const userMode = $derived(info?.userMode ?? null);
	const start = $derived(milliseconds(info?.startTime));
	const end = $derived(milliseconds(info?.endTime));
	const upcoming = $derived(start > now);
	const ended = $derived(end <= now);
	const live = $derived(!upcoming && !ended && (Number.isFinite(start) || Number.isFinite(end)));
	const refreshInterval = $derived(live ? 30_000 : false);
	const historyInterval = 60_000;
	let historyVisible = $state(true);

	function observeHistory(node: HTMLElement) {
		if (typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(([entry]) => {
			historyVisible = entry.isIntersecting;
		});
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	const rankings = createQuery(() => ({
		queryKey: ['scoreboard', currentPage, perPage],
		queryFn: () => getScoreboard(currentPage, perPage),
		refetchInterval: refreshInterval,
		placeholderData: keepPreviousData
	}));

	const graph = createQuery(() => ({
		queryKey: ['scoreboard-graph'],
		queryFn: getGraphData,
		enabled: historyVisible,
		staleTime: historyInterval,
		refetchInterval: live ? historyInterval : false
	}));

	// The graph only includes a configured subset, so it cannot determine the leader.
	const leaders = createQuery(() => ({
		queryKey: ['scoreboard', 1, 1],
		queryFn: () => getScoreboard(1, 1),
		enabled: currentPage > 2,
		refetchInterval: refreshInterval
	}));

	const rows = $derived((rankings.data?.data ?? []).filter((row) => row.score >= 0));
	const count = $derived(rankings.data?.pagination?.total ?? rows.length);
	const displayedPage = $derived(rankings.data?.pagination?.page ?? currentPage);
	const leader = $derived(
		displayedPage > 2 ? leaders.data?.data[0]?.score : (rankings.data?.leader ?? rows[0]?.score)
	);
	// TanStack preserves each unchanged team even when another team's scores change.
	const parsedRows = historyCache();
	const graphData = $derived(graph.data);
	const readHistory = $derived(
		historyReader(graphData ?? [], info?.startTime, info?.endTime, parsedRows)
	);
	const history = $derived(readHistory(graph.dataUpdatedAt || Date.now()));
	const refreshing = $derived(rankings.isFetching || graph.isFetching || leaders.isFetching);
	const hasLegend = $derived(graph.isPending || history.series.length > 0);
	const showLegend = $derived(hasLegend && !legendHidden);
	const legendLabel = $derived(showLegend ? 'Hide legend' : 'Show legend');
	const updated = $derived(rankings.dataUpdatedAt ? new Date(rankings.dataUpdatedAt) : null);
	const entity = $derived(userMode === null ? 'participant' : userMode ? 'player' : 'team');

	function refresh() {
		// A scheduled tick can coincide with the start or end of the event.
		void rankings.refetch({ cancelRefetch: false });
		void graph.refetch({ cancelRefetch: false });
		if (currentPage > 2) void leaders.refetch({ cancelRefetch: false });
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
			// The initial schedule may have arrived after the page mounted.
			Math.min(Math.max(0, next - Date.now()), 2_147_483_647)
		);
		return () => clearTimeout(timer);
	});
</script>

<PageTitle value={`Scoreboard - ${$siteContent.brand.browserTitle}`} />

<div class="relative space-y-4 sm:space-y-5">
	<header class="flex items-center justify-between gap-2">
		<div class="flex min-w-0 items-center gap-2 sm:gap-4">
			<h1
				class="text-[1.7rem] leading-tight font-extrabold tracking-tight min-[390px]:text-3xl sm:text-4xl"
			>
				Scoreboard
			</h1>
			{#if !$siteContent.features.trainingMode && live && !rankings.error}
				<span
					class="hidden items-center gap-1.5 rounded-full bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-500/20 ring-inset min-[360px]:inline-flex dark:text-teal-300"
				>
					<span class="size-1.5 rounded-full bg-teal-500 dark:bg-teal-400"></span>Live
				</span>
			{:else if !$siteContent.features.trainingMode && (upcoming || ended)}
				<span class="hidden text-xs font-medium text-muted-foreground min-[375px]:block sm:text-sm"
					>{upcoming ? 'Upcoming' : 'Final'}</span
				>
			{/if}
		</div>
		<div class="flex items-center gap-1.5 sm:gap-2">
			<div
				class="mr-2 hidden h-5 w-28 items-center justify-end gap-3 text-sm whitespace-nowrap text-muted-foreground tabular-nums sm:flex lg:w-68"
			>
				{#if rankings.isPending}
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
				aria-expanded={showLegend}
				aria-label={legendLabel}
				title={legendLabel}
				disabled={!hasLegend}
				onclick={() => (legendHidden = !legendHidden)}
			>
				{#if showLegend}
					<PanelRightClose class="rotate-90" />
				{:else}
					<PanelRightOpen class="rotate-90" />
				{/if}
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
	<div use:observeHistory>
		<ScoreHistory
			{history}
			unscheduled={!Number.isFinite(start) && !Number.isFinite(end)}
			visible={historyVisible}
			{showLegend}
			{entity}
			loading={graph.isPending}
			error={graph.error?.message}
			retry={() => graph.refetch()}
		/>
	</div>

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
			{userMode}
			ownId={info?.user?.team_id}
			loading={rankings.isPending}
			refreshing={rankings.isFetching}
		/>
		<TablePagination
			{count}
			{perPage}
			{currentPage}
			tableId="scoreboard-table"
			waiting={rankings.isPlaceholderData}
		/>
	{/if}
</div>
