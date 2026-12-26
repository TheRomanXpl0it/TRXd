<script lang="ts">
	import { ChartNoAxesColumn, CheckCheck, ChevronRight, Radar } from '@lucide/svelte';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
	import CategoryIcon from './challenges/CategoryIcon.svelte';
	import RadarChart from './RadarChart.svelte';
	import type { CategoryProgress } from '$lib/utils/profile';

	let {
		categories,
		loading,
		onSelect
	}: {
		categories: CategoryProgress[];
		loading: boolean;
		onSelect: (category: string) => void;
	} = $props();

	let highlight = $state('');
	const ranked = $derived(
		[...categories].sort((a, b) => b.percent - a.percent || b.solved - a.solved)
	);
	const complete = $derived(categories.filter((c) => c.total && c.solved >= c.total).length);
	const hasTotals = $derived(categories.length > 0 && categories.every((c) => c.total));
	const chart = $derived(hasTotals && categories.length <= 10);
	const completion = $derived.by(() => {
		const total = categories.reduce((sum, c) => sum + (c.total ?? 0), 0);
		const solved = categories.reduce((sum, c) => sum + c.solved, 0);
		return total ? Math.min(100, Math.round((100 * solved) / total)) : 0;
	});
</script>

<section
	aria-labelledby="breakdown"
	class="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm"
>
	<div class="flex min-h-14 items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
		<h2
			id="breakdown"
			class="flex items-center gap-2.5 text-base font-bold tracking-tight sm:text-lg"
		>
			<Radar class="size-[1.125rem] text-teal-700 dark:text-teal-400" /> Category Breakdown
		</h2>
		{#if hasTotals && !loading}
			<span
				class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums"
			>
				<CheckCheck
					class="hidden size-4 min-[390px]:block {complete
						? 'text-teal-700 dark:text-teal-400'
						: ''}"
				/>
				<span
					>{complete} / {categories.length}<span class="max-[430px]:sr-only"> complete</span></span
				>
			</span>
		{/if}
	</div>
	{#if loading || ranked.length}
		<div
			class="grid flex-1 items-center gap-2 p-2.5 sm:p-4 {loading || chart
				? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]'
				: ''}"
		>
			{#if loading}
				<div class="mx-auto flex aspect-[360/296] w-full max-w-[360px] items-center justify-center">
					<Skeleton class="aspect-square w-3/5 rounded-full" />
				</div>
				<div>
					{#each Array(6) as _, i}
						<div class="flex h-12 items-center gap-3 px-2">
							<Skeleton class="size-4" />
							<div class="flex-1 space-y-1.5">
								<Skeleton class="h-3 {i % 2 ? 'w-24' : 'w-16'}" />
								<Skeleton class="h-1.5 w-full" />
							</div>
						</div>
					{/each}
				</div>
			{:else}
				{#if chart && categories.length >= 3}
					<RadarChart {categories} bind:highlight />
				{:else if chart}
					<div
						class="mx-auto flex aspect-[360/296] w-full max-w-[360px] items-center justify-center"
					>
						<svg
							viewBox="0 0 220 220"
							class="w-3/5 text-teal-600 dark:text-teal-400"
							role="img"
							aria-label="{completion}% of challenges solved"
						>
							<circle
								cx="110"
								cy="110"
								r="104"
								fill="none"
								stroke-width="6"
								class="stroke-foreground/15"
								pathLength="100"
								stroke-dasharray=".22 1.03"
							/>
							<circle cx="110" cy="110" r="89" fill="none" stroke-width="12" class="stroke-muted" />
							<circle
								cx="110"
								cy="110"
								r="89"
								fill="none"
								stroke="currentColor"
								stroke-width="12"
								stroke-linecap={completion ? 'round' : 'butt'}
								pathLength="100"
								stroke-dasharray="{completion} 100"
								transform="rotate(-90 110 110)"
							/>
							<text
								x="110"
								y="115"
								text-anchor="middle"
								class="fill-foreground font-mono text-4xl font-bold">{completion}%</text
							>
							<text
								x="110"
								y="140"
								text-anchor="middle"
								class="fill-muted-foreground text-sm font-medium">Solved</text
							>
						</svg>
					</div>
				{/if}
				<div class="grid min-w-0 {!chart && ranked.length > 6 ? 'sm:grid-cols-2 sm:gap-x-5' : ''}">
					{#each ranked as c (c.category)}
						<button
							type="button"
							disabled={!c.solved}
							aria-label={`${c.category}: ${c.solved}${c.total ? ' of ' + c.total : ''} solved${c.total ? ' (' + c.percent + '%)' : ''}`}
							onclick={() => onSelect(c.category)}
							onpointerenter={() => (highlight = c.category)}
							onpointerleave={() => (highlight = '')}
							onfocus={() => (highlight = c.category)}
							onblur={() => (highlight = '')}
							class="group flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {highlight ===
							c.category
								? 'bg-muted/70'
								: ''}"
						>
							<CategoryIcon category={c.category} />
							<span class="min-w-0 flex-1 space-y-1.5">
								<span class="flex items-baseline justify-between gap-2 text-sm font-semibold">
									<span class="min-w-0 leading-snug wrap-anywhere">{c.category}</span>
									<span
										class="flex shrink-0 items-center gap-2.5 font-mono text-xs font-medium text-muted-foreground tabular-nums"
									>
										<span
											><b class="text-foreground">{c.solved}</b>{c.total
												? ' / ' + c.total
												: c.solved === 1
													? ' solve'
													: ' solves'}</span
										>
										{#if c.total}
											<span
												class="w-9 text-right {c.percent === 100
													? 'text-teal-700 dark:text-teal-400'
													: ''}">{c.percent}%</span
											>
										{/if}
									</span>
								</span>
								{#if c.total}
									<span
										class="meter block h-1.5 overflow-hidden rounded-sm bg-zinc-200 dark:bg-zinc-700"
										style:--segments={Math.min(c.total, 20)}
									>
										<span
											class="block h-full bg-teal-600 dark:bg-teal-400"
											style:width={`${Math.min(1, c.solved / c.total) * 100}%`}
										></span>
									</span>
								{/if}
							</span>
							<ChevronRight
								class="size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground group-disabled:invisible"
							/>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<div
			class="flex min-h-44 flex-1 flex-col items-center justify-center gap-3 p-5 text-center text-sm text-muted-foreground"
		>
			<ChartNoAxesColumn class="size-8 text-muted-foreground/70" />
			<p>No category solve data available</p>
		</div>
	{/if}
</section>

<style>
	.meter {
		mask: linear-gradient(90deg, black calc(100% - 2px), transparent 0) 0 0 /
			calc(100% / var(--segments)) 100%;
	}
</style>
