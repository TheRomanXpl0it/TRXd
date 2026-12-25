<script lang="ts">
	import { untrack } from 'svelte';
	import { ChartLine, ChevronDown, Pause, Play, SkipForward } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { formatScore, hour, snapshotReader, type History } from '$lib/utils/score-history';
	import Graph from './Graph.svelte';

	let {
		history,
		entity,
		showLegend,
		loading,
		error,
		retry
	}: {
		history: History;
		entity: 'team' | 'player' | 'participant';
		showLegend: boolean;
		loading: boolean;
		error?: string;
		retry: () => void;
	} = $props();
	const id = $props.id();

	let selected = $state<string | null>(null);
	let preview = $state<number | null>(null);
	let position = $state<number | null>(null);
	let playing = $state(false);
	let range = $state(0);
	const end = $derived(history.end);
	const start = $derived(range ? Math.max(history.start, end - range * hour) : history.start);
	const time = $derived(Math.min(end, Math.max(start, position ?? preview ?? end)));
	// Each row tracks its own solves independently of the moving cursor.
	const series = $derived(
		history.series.map((item) => {
			const read = snapshotReader(item.points);
			const current = $derived(read(time));
			return {
				...item,
				get current() {
					return current;
				}
			};
		})
	);
	const focus = $derived(
		showLegend && series.some((item) => item.id === selected) ? selected : null
	);
	const selectedIndex = $derived(series.findIndex((item) => item.id === focus));
	const inspecting = $derived(position !== null || preview !== null);
	const clock = new Intl.DateTimeFormat(undefined, {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	});
	const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
	const multiDay = $derived(new Date(start).toDateString() !== new Date(end).toDateString());
	const second = $derived(Math.floor(time / 1000) * 1000);
	const clockLabel = $derived(clock.format(second));
	const label = $derived((multiDay ? date.format(second) + ' ' : '') + clockLabel);
	const ranges = $derived([1, 6, 0].filter((hours) => hours * hour < end - history.start));
	const playLabel = $derived(playing ? 'Pause' : position === null ? 'Replay' : 'Play');

	function changeRange(hours: number) {
		range = hours;
		seek(end);
	}

	function seek(value: number) {
		playing = false;
		preview = null;
		position = value >= end ? null : value;
	}

	function replay() {
		preview = null;
		if (position == null) position = start;
		playing = !playing;
	}

	$effect(() => {
		if (!showLegend || !series.some((item) => item.id === selected)) selected = null;
		if (!series.length) playing = false;
	});

	$effect(() => {
		if (!playing) return;
		const from = untrack(() => position) ?? start;
		const speed = (end - start) / 18_000;
		const began = performance.now();
		let frame: number;
		function advance(now: number) {
			const next = from + (now - began) * speed;
			if (next >= end) {
				seek(end);
				return;
			}
			position = Math.round(next);
			frame = requestAnimationFrame(advance);
		}
		frame = requestAnimationFrame(advance);
		return () => cancelAnimationFrame(frame);
	});
</script>

<section
	aria-label="Score progression"
	aria-busy={loading}
	class="flex h-[clamp(27rem,55svh,31rem)] min-w-0 flex-col overflow-hidden rounded-xl border bg-card [color-scheme:light] shadow-sm sm:h-[clamp(30rem,57svh,37rem)] lg:h-[clamp(25rem,48svh,34rem)] lg:flex-row dark:[color-scheme:dark]"
>
	{#if error && !series.length}
		<div class="m-auto w-full max-w-lg p-4">
			<ErrorMessage title="Score history unavailable" message={error} onRetry={retry} />
		</div>
	{:else}
		<div class="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-5 lg:px-6">
			<div class="flex h-8 shrink-0 items-center gap-1 sm:gap-3">
				{#if selectedIndex !== -1}
					{@const item = series[selectedIndex]}
					{@const current = item.current}
					<div class="mr-auto min-w-0">
						<h2 class="truncate text-sm font-bold tracking-tight sm:text-base" title={item.name}>
							{item.name}
						</h2>
						<div
							class="flex items-center gap-1.5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums sm:text-xs"
						>
							{current.solves} solve{current.solves === 1 ? '' : 's'}
							<span class="size-1.5 rotate-45 rounded-[1px]" style:background={item.color}></span>
							{current.firstBloods} first blood{current.firstBloods === 1 ? '' : 's'}
						</div>
					</div>
				{:else}
					<h2
						class="mr-auto flex min-w-0 items-center gap-2 text-sm font-bold tracking-tight sm:text-lg"
					>
						<ChartLine class="hidden size-5 text-teal-600 min-[375px]:block dark:text-teal-400" />
						Score history
					</h2>
				{/if}
				{#if ranges.length > 1}
					<div
						class="relative min-[500px]:hidden {position !== null || focus
							? 'max-[410px]:hidden'
							: ''}"
					>
						<select
							aria-label="Time range"
							class="h-8 appearance-none rounded-md border bg-background/50 pr-5 pl-2 text-xs font-medium"
							disabled={!series.length}
							value={range}
							onchange={(event) => changeRange(Number(event.currentTarget.value))}
						>
							{#each ranges as hours}<option value={hours}>{hours ? hours + 'h' : 'All'}</option
								>{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-2.5 right-1.5 size-3 text-muted-foreground"
						/>
					</div>
					<div
						role="group"
						aria-label="Time range"
						class="hidden items-center rounded-lg border bg-background/60 p-0.5 min-[500px]:flex"
					>
						{#each ranges as hours}
							<button
								type="button"
								class="h-6 rounded-md px-3 text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
								aria-pressed={range === hours}
								disabled={!series.length}
								onclick={() => changeRange(hours)}>{hours ? hours + 'h' : 'All'}</button
							>
						{/each}
					</div>
				{/if}
				{#if position !== null}
					<Button
						variant="ghost"
						size="icon-sm"
						title="Return to latest scores"
						aria-label="Return to latest scores"
						onclick={() => seek(end)}
					>
						<SkipForward />
					</Button>
				{/if}
				<Button
					variant="outline"
					size="sm"
					aria-label={playLabel}
					title={playLabel}
					class="min-w-8 text-xs min-[360px]:w-21"
					disabled={!series.length}
					onclick={replay}
				>
					{#if playing}<Pause class="size-3 fill-current" />{:else}<Play
							class="size-3 fill-current"
						/>{/if}
					<span class="max-[360px]:hidden">{playLabel}</span>
				</Button>
			</div>

			<div class="min-h-0 flex-1">
				{#if loading}
					<div
						role="status"
						aria-label="Loading score history"
						class="flex h-full flex-col justify-between pt-2 pb-1"
					>
						{#each Array(5) as _}
							<div class="flex items-center gap-3">
								<Skeleton class="h-2.5 w-8" />
								<div class="flex-1 border-t border-dashed"></div>
							</div>
						{/each}
						<div class="ml-12 flex justify-between">
							{#each Array(3) as _}<Skeleton class="h-2.5 w-10" />{/each}
						</div>
					</div>
				{:else if series.length}
					<Graph
						{series}
						{time}
						{start}
						{end}
						{focus}
						{showLegend}
						{inspecting}
						{label}
						replaying={position !== null}
						onseek={seek}
						onpreview={(value) => (preview = position === null ? value : null)}
					/>
				{:else}
					<div
						class="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
					>
						<ChartLine class="size-8 opacity-60" />
						No score history yet
					</div>
				{/if}
			</div>
		</div>

		{#if showLegend}
			<aside
				class="flex h-43.5 min-w-0 shrink-0 flex-col border-t bg-muted/25 p-1.5 sm:h-40.5 sm:p-2 lg:h-full lg:w-[32%] lg:max-w-sm lg:border-t-0 lg:border-l lg:p-4"
			>
				<h3
					class="hidden h-10 shrink-0 items-center justify-between px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase lg:flex"
				>
					<span
						>{series.length || ''}
						{entity}{series.length === 1 ? '' : 's'} shown</span
					>
					<span class="tabular-nums">{inspecting ? clockLabel : 'Points'}</span>
				</h3>

				<div
					class="grid min-h-0 flex-1 auto-rows-[minmax(2rem,1fr)] overflow-y-auto [scrollbar-width:thin] sm:auto-rows-[minmax(2.25rem,1fr)] lg:grid-cols-1 {!loading &&
					series.length <= 3
						? 'grid-cols-1 lg:auto-rows-[4rem]'
						: 'grid-cols-2 sm:grid-cols-3 lg:auto-rows-[minmax(1.625rem,1fr)]'}"
				>
					{#if loading}
						{#each Array(10) as _, i}
							<div class="flex min-w-0 items-center gap-2 px-2">
								<Skeleton class="size-2 shrink-0 rounded-full" />
								<Skeleton class="h-3 {i % 2 ? 'w-24' : 'w-16'}" />
								<Skeleton class="ml-auto h-3 w-8 shrink-0" />
							</div>
						{/each}
					{:else}
						<span class="sr-only" id="{id}-time"
							>points at {label}. Select to highlight solves and first bloods.</span
						>
						{#each series as item, i (item.id)}
							{@const current = item.current}
							{@const formatted = formatScore(current.score)}
							<button
								type="button"
								aria-label={item.name}
								aria-describedby="{id}-score-{i} {id}-time"
								title="{item.name}: {formatted} pts"
								aria-pressed={focus === item.id}
								class="flex min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-muted sm:gap-2 sm:px-2 lg:gap-3 lg:text-sm"
								onclick={() => (selected = selected === item.id ? null : item.id)}
							>
								<span class="size-2 shrink-0 rounded-full lg:size-2.5" style:background={item.color}
								></span>
								<span class="min-w-0">
									<span class="block truncate font-medium">{item.name}</span>
									{#if series.length <= 4}
										<span
											class="truncate text-xs text-muted-foreground tabular-nums {series.length <= 3
												? 'block'
												: 'hidden lg:block'}"
										>
											{current.solves} solve{current.solves === 1 ? '' : 's'}
											· {current.firstBloods} first blood{current.firstBloods === 1 ? '' : 's'}
										</span>
									{/if}
								</span>
								<span
									id="{id}-score-{i}"
									class="ml-auto font-mono text-[11px] font-semibold tabular-nums lg:text-sm"
								>
									{formatted}
								</span>
							</button>
						{/each}
					{/if}
				</div>
			</aside>
		{/if}
	{/if}
</section>
