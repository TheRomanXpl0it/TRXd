<script lang="ts">
	import type { Solve } from '$lib/types';
	import { ArrowUpRight, Droplet, Flag, Layers, Trophy } from '@lucide/svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { formatDateTime24h } from '$lib/utils/formatting';
	import { formatScore } from '$lib/utils/score-history';
	import type { CategoryProgress, solveHistory } from '$lib/utils/profile';

	let {
		score,
		solves,
		history,
		categories,
		loading,
		emptyLink,
		unavailable
	}: {
		score?: number;
		solves: Solve[];
		history: ReturnType<typeof solveHistory>;
		categories: CategoryProgress[];
		loading: boolean;
		emptyLink?: string;
		unavailable: boolean;
	} = $props();

	const uid = $props.id();
	const total = $derived(
		categories.every((c) => c.total) ? categories.reduce((sum, c) => sum + (c.total ?? 0), 0) : 0
	);
	const solvedCategories = $derived(categories.filter((c) => c.solved).length);
	const hasBloods = $derived(solves.some((s) => typeof s.first_blood === 'boolean'));
	const stats = $derived([
		{ name: 'Points', icon: Trophy, color: 'text-amber-600 dark:text-amber-400', value: score },
		{
			name: 'Solves',
			icon: Flag,
			color: 'text-teal-700 dark:text-teal-400',
			value: solves.length,
			total: total >= solves.length ? total : 0
		},
		hasBloods
			? {
					name: 'First bloods',
					icon: Droplet,
					color: 'text-rose-600 dark:text-rose-400',
					value: solves.filter((s) => s.first_blood).length
				}
			: {
					name: 'Categories',
					icon: Layers,
					color: 'text-violet-600 dark:text-violet-400',
					value: solvedCategories,
					title: 'Categories with at least one solve'
				}
	]);

	// The horizontal spacing represents elapsed time. Each step is one recorded solve.
	const points = $derived.by(() => {
		if (!history.length) return [];
		const first = history[0].time;
		const span = history[history.length - 1].time - first;
		return history.map(({ solve, time }, i) => ({
			solve,
			x: span ? 4 + (92 * (time - first)) / span : 50,
			y: 93 - (84 * (i + 1)) / history.length,
			date: formatDateTime24h(time)
		}));
	});
	const line = $derived('M0 93 ' + points.map((p) => `H${p.x}V${p.y}`).join('') + 'H100');
	let selected = $state<number | null>(null);
	const index = $derived(Math.min(selected ?? history.length - 1, history.length - 1));
	const current = $derived(points[index]);

	function preview(event: PointerEvent) {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * 100;
		let nearest = 0;
		for (let i = 1; i < points.length; i++) {
			if (Math.abs(points[i].x - x) <= Math.abs(points[nearest].x - x)) nearest = i;
		}
		selected = nearest;
	}

	function navigate(event: KeyboardEvent) {
		switch (event.key) {
			case 'Home':
				selected = 0;
				break;
			case 'Escape':
			case 'End':
				selected = null;
				break;
			case 'ArrowDown':
			case 'ArrowLeft':
				selected = Math.max(0, index - 1);
				break;
			case 'ArrowUp':
			case 'ArrowRight':
				selected = Math.min(points.length - 1, index + 1);
				break;
			default:
				return;
		}
		event.preventDefault();
	}
</script>

<div class="grid overflow-hidden rounded-xl border bg-card shadow-sm md:grid-cols-[3fr_2fr]">
	<dl class="grid grid-cols-3 items-center divide-x py-4 sm:py-5">
		{#each stats as stat, i}
			<div class="min-w-0 space-y-1 px-2.5 min-[375px]:px-3 sm:px-5 lg:px-6">
				<dt
					title={stat.title}
					class="flex h-5 items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground min-[375px]:text-xs sm:gap-2 sm:text-sm"
				>
					{#if i === 2 && loading}
						<Skeleton class="h-3 w-18 max-w-full" />
					{:else}
						<stat.icon class="hidden size-3.5 shrink-0 min-[390px]:block sm:size-4 {stat.color}" />
						{stat.name}
					{/if}
				</dt>
				<dd
					class="@container flex min-h-7 flex-wrap items-baseline gap-x-1 font-mono text-xl font-bold tracking-tight tabular-nums min-[375px]:min-h-8 min-[375px]:text-2xl sm:min-h-9 sm:text-3xl"
				>
					{#if loading && (i || score == null)}
						<Skeleton class="my-auto h-5 w-15 max-w-full sm:h-6" />
					{:else if stat.value == null || (i && unavailable)}
						<span class="text-base text-muted-foreground">N/A</span>
					{:else}
						{@const number = formatScore(stat.value)}
						<span class="wrap-anywhere" style:font-size={`min(1em, ${160 / number.length}cqi)`}
							>{number}</span
						>
						{#if stat.total}
							<span class="text-xs font-medium text-muted-foreground sm:text-sm"
								>/ {stat.total}</span
							>
						{/if}
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
	<div
		class="grid min-w-0 grid-cols-[minmax(7.5rem,1.05fr)_minmax(0,1fr)] items-center gap-3 border-t px-3 py-3 min-[375px]:px-4 sm:px-5 md:border-t-0 md:border-l lg:gap-4 lg:px-6"
	>
		{#if loading}
			<div class="space-y-2">
				<Skeleton class="h-3 w-24 max-w-full" /><Skeleton class="h-4 w-32 max-w-full" />
			</div>
			<div class="flex h-11 items-end gap-1 sm:h-14">
				{#each Array(12) as _, i}<Skeleton
						class="flex-1 rounded-sm"
						style={`height:${20 + i * 7}%`}
					/>{/each}
			</div>
		{:else if current}
			<div class="min-w-0 space-y-1">
				<p
					class="flex h-5 items-center gap-1 text-xs font-medium whitespace-nowrap text-muted-foreground lg:gap-1.5 lg:text-sm"
				>
					{selected === null ? 'Last solve' : `Solve ${index + 1}`}
					<span class="text-muted-foreground/60">·</span>
					<time class="tabular-nums" datetime={current.solve.timestamp} title={current.date}
						>{current.date.slice(11, 16)}</time
					>
				</p>
				<p class="truncate text-sm font-bold sm:text-base" title={current.solve.name}>
					{current.solve.name}
				</p>
			</div>
			<div
				class="relative h-11 cursor-crosshair touch-pan-y rounded-sm text-teal-600 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-14 dark:text-teal-400"
				role="slider"
				aria-label="Solve history"
				aria-valuemin={1}
				aria-valuenow={index + 1}
				aria-valuemax={points.length}
				aria-valuetext={`${current.solve.name}, ${current.date}`}
				tabindex="0"
				onpointermove={preview}
				onpointerdown={preview}
				onpointerleave={(event) => {
					if (event.pointerType === 'mouse') selected = null;
				}}
				onkeydown={navigate}
				onblur={() => (selected = null)}
			>
				<svg
					class="h-full w-full"
					aria-hidden="true"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
				>
					<defs>
						<linearGradient id="{uid}-fill" x1="0" x2="0" y1="0" y2="1">
							<stop stop-color="currentColor" stop-opacity=".25" />
							<stop offset="1" stop-color="currentColor" stop-opacity=".02" />
						</linearGradient>
					</defs>
					<path d="{line}V100H0Z" fill="url(#{uid}-fill)" />
					<path
						d={line}
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linejoin="round"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
				{#if selected !== null}<span
						class="absolute inset-y-0 border-l border-dashed border-current/70"
						style:left={`${current.x}%`}
					></span>{/if}
				<span
					class="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-4 ring-current/15"
					style:left={`${current.x}%`}
					style:top={`${current.y}%`}
				></span>
			</div>
		{:else if emptyLink && !unavailable}
			<div class="col-span-2 flex h-11 items-center justify-center sm:h-14">
				<a
					href={emptyLink}
					class="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-500/10 dark:text-teal-400"
				>
					{emptyLink === '/team' ? 'Join or create a team' : 'Browse challenges'}
					<ArrowUpRight class="size-4" />
				</a>
			</div>
		{:else}
			<p
				class="col-span-2 flex h-11 items-center justify-center text-sm text-muted-foreground sm:h-14"
			>
				{unavailable ? 'Solve history unavailable' : 'No solve history yet'}
			</p>
		{/if}
	</div>
</div>
