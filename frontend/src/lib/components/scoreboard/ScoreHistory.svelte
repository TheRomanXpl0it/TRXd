<script lang="ts">
	import { ChartLine, ChevronDown, Pause, Play, SkipForward } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import { formatScore, hour, snapshotReader, type History } from '$lib/utils/score-history';
	import Graph from './Graph.svelte';

	let {
		history,
		unscheduled = false,
		visible,
		entity,
		showLegend,
		loading,
		error,
		retry
	}: {
		history: History;
		unscheduled?: boolean;
		visible: boolean;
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
	let playback = $state.raw<{ began: number; from: number } | null>(null);
	const playing = $derived(playback !== null);
	// On an unscheduled board, a long idle tail can flatten the entire race.
	// Fit only the display window. All, 1h and 6h still use the real clock.
	const fittedEnd = $derived.by(() => {
		if (!unscheduled || !history.series.length) return history.end;
		let last = history.start;
		for (const item of history.series) last = Math.max(last, item.last.time);
		const active = last - history.start;
		const idle = history.end - last;
		if (active < 1000 || idle < Math.max(hour, 2 * active)) return history.end;
		return last + Math.round(active * 0.04);
	});
	const canFit = $derived(fittedEnd < history.end);
	let chosen = $state<number | null>(null);
	const range = $derived(chosen === null || chosen === -1 ? (canFit ? -1 : 0) : chosen);
	const end = $derived(range === -1 ? fittedEnd : history.end);
	const start = $derived(range > 0 ? Math.max(history.start, end - range * hour) : history.start);
	const time = $derived(Math.min(end, Math.max(start, position ?? preview ?? end)));
	// Each row tracks its own solves independently of the moving cursor.
	const lines = $derived(history.series);
	const series = $derived(
		lines.map((item) => {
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
	const ranges = $derived(
		[1, 6, ...(canFit ? [-1] : []), 0].filter((hours) => hours * hour < history.end - history.start)
	);
	const rangeLabel = (hours: number) => (hours === -1 ? 'Fit' : hours ? hours + 'h' : 'All');
	const playLabel = $derived(playing ? 'Pause' : position === null ? 'Replay' : 'Play');

	function changeRange(hours: number) {
		chosen = hours;
		seek(history.end);
	}

	function seek(value: number) {
		playback = null;
		preview = null;
		position = value >= end ? null : value;
	}

	function replay() {
		preview = null;
		if (position == null) position = start;
		playback = playing ? null : { began: performance.now(), from: position };
	}

	$effect(() => {
		if (!showLegend || !series.some((item) => item.id === selected)) selected = null;
		if (!series.length) playback = null;
	});

	$effect(() => {
		if (!playback || !visible) return;
		// Keep the original clock while out of view, without rendering hidden frames.
		const { began, from } = playback;
		const speed = (end - start) / 18_000;
		let frame: number;
		function advance(now: number) {
			const next = from + Math.max(0, now - began) * speed;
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
	class="history flex min-w-0 flex-col [color-scheme:light] dark:[color-scheme:dark]"
>
	{#if error && !series.length}
		<div class="m-auto w-full max-w-lg p-4">
			<ErrorMessage title="Score history unavailable" message={error} onRetry={retry} />
		</div>
	{:else}
		<div class="flex min-h-0 min-w-0 flex-1 flex-col gap-3 sm:gap-4">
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
					<h2 class="mr-auto min-w-0 text-sm font-bold tracking-tight sm:text-lg">Score history</h2>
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
							{#each ranges as hours}<option value={hours}>{rangeLabel(hours)}</option>{/each}
						</select>
						<ChevronDown
							class="pointer-events-none absolute top-2.5 right-1.5 size-3 text-muted-foreground"
						/>
					</div>
					<div
						role="group"
						aria-label="Time range"
						class="hidden items-center gap-1 min-[500px]:flex"
					>
						{#each ranges as hours}
							<button
								type="button"
								class="h-7 rounded-md px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
								title={hours === -1 ? 'Fit the timeline to the first and last solves' : undefined}
								aria-pressed={range === hours}
								disabled={!series.length}
								onclick={() => changeRange(hours)}>{rangeLabel(hours)}</button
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
					variant="ghost"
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
				aria-label={entity + ' legend'}
				class="legend"
				class:inspecting
				class:short={!loading && series.length <= 4}
				class:long={series.length > 10}
			>
				{#if loading}
					{#each Array(10) as _}
						<div class="entry"><Skeleton class="h-3 w-24 max-w-full" /></div>
					{/each}
				{:else}
					<span class="sr-only" id="{id}-time"
						>points at {label}. Select to highlight solves and first bloods.</span
					>
					{#each series as item, i (item.id)}
						{@const formatted = formatScore(item.current.score)}
						<button
							type="button"
							class="entry"
							class:muted={focus !== null && focus !== item.id}
							style:--line={item.color}
							aria-label={item.name}
							aria-describedby="{id}-score-{i} {id}-time"
							title="{item.name}: {formatted} pts"
							aria-pressed={focus === item.id}
							onclick={() => (selected = selected === item.id ? null : item.id)}
						>
							<span class="key" aria-hidden="true"></span>
							<span class="truncate">{item.name}</span>
							<span class="value" id="{id}-score-{i}">{formatted}</span>
						</button>
					{/each}
				{/if}
			</aside>
		{/if}
	{/if}
</section>

<style>
	.history {
		height: clamp(24rem, 46svh, 31rem);
		gap: 1.15rem;
		padding: 0.4rem 0.8rem 0;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		flex: none;
		justify-content: center;
		align-content: center;
		max-height: 5.25rem;
		overflow-y: auto;
		scrollbar-width: thin;
	}
	.legend.long {
		align-content: flex-start;
	}
	.entry {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		min-width: 0;
		width: 20%;
		height: 2.625rem;
		padding: 0 0.45rem;
		font-size: 0.93rem;
		font-weight: 700;
		border-radius: 0.5rem;
	}
	.key {
		width: 0.83rem;
		height: 0.83rem;
		border-radius: 50%;
		flex: none;
		background: var(--line);
	}
	.muted {
		color: var(--muted-foreground);
	}
	.entry:is(:hover, :focus-visible, [aria-pressed='true']) {
		color: var(--foreground);
		background: color-mix(in srgb, var(--line) 10%, transparent);
	}
	.entry:focus-visible {
		outline: 2px solid var(--line);
		outline-offset: -2px;
	}
	.value {
		position: absolute;
		bottom: 0.1rem;
		color: var(--line);
		font-size: 0.74rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		opacity: 0;
	}
	.inspecting .entry,
	.entry:is(:hover, :focus-visible, [aria-pressed='true']) {
		padding-bottom: 0.85rem;
	}
	.inspecting .value,
	.entry:is(:hover, :focus-visible, [aria-pressed='true']) .value {
		opacity: 1;
	}
	@media (max-width: 1023px) {
		.history {
			padding-inline: 0;
			height: clamp(25rem, 48svh, 29rem);
			gap: 0.8rem;
		}
		.legend {
			max-height: 9rem;
		}
		.entry {
			width: 33.333%;
			font-size: 0.84rem;
			height: 2.25rem;
			gap: 0.45rem;
		}
		.key {
			width: 0.7rem;
			height: 0.7rem;
		}
	}
	@media (max-width: 639px) {
		.history {
			height: clamp(24rem, 51svh, 27rem);
			gap: 0.65rem;
		}
		.legend {
			max-height: 11.25rem;
		}
		.entry {
			width: 50%;
			justify-content: flex-start;
			font-size: 0.78rem;
			padding-inline: 0.25rem;
		}
		.value {
			left: 1.4rem;
			font-size: 0.69rem;
		}
		.key {
			width: 0.65rem;
			height: 0.65rem;
		}
	}
	@media (min-width: 640px) {
		.short .entry {
			width: auto;
			max-width: 25%;
			padding-inline: 1rem;
		}
	}
</style>
