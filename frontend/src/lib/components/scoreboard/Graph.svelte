<script lang="ts">
	import {
		formatScore,
		scoreTicks,
		stepPath,
		timeTicks,
		type CurrentSeries
	} from '$lib/utils/score-history';

	interface Props {
		series: CurrentSeries[];
		start: number;
		end: number;
		time: number;
		label: string;
		focus: string | null;
		showLegend: boolean;
		inspecting: boolean;
		replaying: boolean;
		onpreview: (time: number | null) => void;
		onseek: (time: number) => void;
	}

	let {
		series,
		start,
		end,
		time,
		label,
		focus,
		showLegend,
		inspecting,
		replaying,
		onpreview,
		onseek
	}: Props = $props();
	const uid = $props.id();

	let width = $state(0);
	let height = $state(0);
	let pointerY = $state<number | null>(null);
	const ticks = $derived(scoreTicks(series));
	const maxScore = $derived(ticks[ticks.length - 1]);
	const short = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
	const tickLabel = (value: number) =>
		maxScore >= 100000 ? short.format(value) : formatScore(value);
	const left = $derived(13 + 8 * Math.max(...ticks.map((tick) => tickLabel(tick).length)));
	const right = $derived(Math.max(left + 1, width - 10));
	const top = 10;
	const bottom = $derived(Math.max(top + 1, height - 31));
	const times = $derived(width && height ? timeTicks(start, end, (right - left) * 0.5) : []);

	// Read the reactive bounds once per scale change, outside the per-solve loop.
	const x = $derived.by(() => {
		const origin = start;
		const duration = end - origin;
		const offset = left;
		const span = right - offset;
		return (t: number) => offset + ((t - origin) / duration) * span;
	});
	const y = $derived.by(() => {
		const base = bottom;
		const span = base - top;
		const peak = maxScore;
		return (score: number) => base - (score / peak) * span;
	});
	// A changed scale invalidates every line. Otherwise a refresh only needs
	// new geometry for teams whose points changed.
	const pathFor = $derived.by(() => {
		const from = start;
		const to = end;
		const projectX = x;
		const projectY = y;
		const paths = new WeakMap<CurrentSeries['points'], string>();
		return (points: CurrentSeries['points']) => {
			let line = paths.get(points);
			if (line === undefined) {
				line = stepPath(points, from, to, projectX, projectY);
				paths.set(points, line);
			}
			return line;
		};
	});
	const featured = $derived(
		Math.max(
			0,
			series.findIndex((item) => item.id === focus)
		)
	);
	const bloods = $derived(
		focus ? series[featured].points.filter((p) => p.firstBlood && p.time >= start) : []
	);
	const cursor = $derived(x(time));
	const reveal = $derived(replaying ? width - cursor : 0);
	const featuredScore = $derived(formatScore(series[featured].current.score));
	const labelWidth = $derived(18 + label.length * 6.5);
	const labelX = $derived(Math.max(labelWidth / 2, Math.min(cursor, width - labelWidth / 2)));
	const ticksInView = $derived(
		times.map(({ position, label }) => {
			const x = left + position * (right - left);
			const size = label.length * 6;
			const center = x + (position === 0 ? size / 2 : position === 1 ? -size / 2 : 0);
			return { x, label, position, center, size };
		})
	);
	const nearest = $derived.by(() => {
		if (showLegend || pointerY === null) return featured;
		const target = pointerY;
		let best = 0;
		let closest = Math.abs(y(series[0].current.score) - target);
		for (let i = 1; i < series.length; i++) {
			const distance = Math.abs(y(series[i].current.score) - target);
			if (distance < closest) {
				best = i;
				closest = distance;
			}
		}
		return best;
	});

	function preview(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.buttons) return;
		const bounds = (event.currentTarget as HTMLInputElement).getBoundingClientRect();
		const position = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
		pointerY = top + event.clientY - bounds.top;
		onpreview(Math.round(start + position * (end - start)));
	}

	function leave() {
		pointerY = null;
		onpreview(null);
	}

	function onKeydown(event: KeyboardEvent) {
		const step = Math.max(1, Math.round((end - start) / 200));
		switch (event.key) {
			case 'ArrowRight':
			case 'ArrowUp':
				onseek(Math.min(time + step, end));
				break;
			case 'ArrowLeft':
			case 'ArrowDown':
				onseek(Math.max(start, time - step));
				break;
			case 'Home':
				onseek(start);
				break;
			case 'Escape':
			case 'End':
				onseek(end);
				break;
			default:
				return;
		}
		event.preventDefault();
	}
</script>

<div class="relative h-full min-h-0 min-w-0" bind:clientWidth={width} bind:clientHeight={height}>
	<svg class="h-full w-full select-none" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
		<g
			fill="var(--muted-foreground)"
			font-size={width < 400 ? 10 : 12}
			font-weight="600"
			class="tabular-nums"
		>
			{#each ticks as tick}
				<line
					x1={left}
					x2={right}
					y1={y(tick)}
					y2={y(tick)}
					stroke="var(--border)"
					stroke-dasharray={tick ? '4 5' : 'none'}
				/>
				<text x={left - 10} y={y(tick) + 4} text-anchor="end">{tickLabel(tick)}</text>
			{/each}
			{#each ticksInView as tick}
				<text
					x={tick.x}
					y={bottom + 24}
					opacity={!inspecting || Math.abs(tick.center - labelX) > (labelWidth + tick.size) / 2 + 5
						? 1
						: 0}
					text-anchor={tick.position === 0 ? 'start' : tick.position === 1 ? 'end' : 'middle'}
					>{tick.label}</text
				>
			{/each}
		</g>
	</svg>

	<!-- Move the clipping window and counter-translate the plot. The dense paths
		stay fixed on screen and can be composited without rasterizing each frame. -->
	<div
		class="absolute inset-0 overflow-hidden"
		style:transform={replaying ? `translate3d(${-reveal}px,0,0)` : undefined}
	>
		<svg
			class="h-full w-full select-none"
			viewBox={`0 0 ${width} ${height}`}
			style:transform={replaying ? `translate3d(${reveal}px,0,0)` : undefined}
			role="img"
			aria-label="Score history"
		>
			<defs>
				<clipPath id="{uid}-clip">
					<rect x={left - 2} y={top - 4} width={right - left + 4} height={bottom - top + 6} />
				</clipPath>
			</defs>
			<g clip-path="url(#{uid}-clip)">
				{#each series as item (item.id)}
					<path
						data-series={item.id}
						d={width && height ? pathFor(item.points) : undefined}
						fill="none"
						stroke={item.color}
						stroke-width={focus === item.id ? 3.3 : width < 500 ? 1.9 : 2.55}
						stroke-linejoin="miter"
						stroke-linecap="butt"
						class="motion-safe:transition-opacity"
						opacity={!focus || focus === item.id ? 1 : 0.12}
					/>
				{/each}
				{#each bloods as point}
					<rect
						data-first-blood
						x="-3.5"
						y="-3.5"
						width="7"
						height="7"
						rx="1"
						transform="translate({x(point.time)} {y(point.score)}) rotate(45)"
						fill={series[featured].color}
						stroke="var(--card)"
						stroke-width="1.5"
					/>
				{/each}
			</g>
		</svg>
	</div>

	<svg
		class="pointer-events-none absolute top-0 left-0 h-full w-4"
		opacity={inspecting || focus ? 1 : 0}
		aria-hidden="true"
		style:transform={`translate3d(${cursor - 8}px,0,0)`}
	>
		{#if inspecting}
			<line
				x1="8"
				x2="8"
				y1={top}
				y2={bottom}
				stroke="var(--muted-foreground)"
				stroke-dasharray="3 3"
			/>
		{/if}
		{#each series as item, index (item.id)}
			{#if !focus || focus === item.id}
				<circle
					cx="8"
					cy={y(item.current.score)}
					r={index === featured ? 5 : 4}
					fill={item.color}
					stroke="var(--card)"
					stroke-width="2"
				/>
			{/if}
		{/each}
	</svg>

	<input
		type="range"
		aria-label="Explore score history"
		aria-valuetext="{label}, {series[featured].name}, {featuredScore} points"
		min="0"
		max={end - start}
		step="1"
		value={replaying ? time - start : end - start}
		class="absolute cursor-crosshair touch-pan-y appearance-none bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-500"
		style:left="{left}px"
		style:top="{top}px"
		style:width="{right - left}px"
		style:height="{bottom - top}px"
		onpointermove={preview}
		onpointerleave={leave}
		oninput={(event) => onseek(start + event.currentTarget.valueAsNumber)}
		onkeydown={onKeydown}
	/>
	{#if inspecting}
		<div
			class="pointer-events-none absolute bottom-0 flex h-6 max-w-full -translate-x-1/2 items-center gap-2 rounded-md bg-foreground px-2 text-[11px] font-semibold whitespace-nowrap text-background tabular-nums shadow-sm"
			style:left="{labelX}px"
		>
			{label}
		</div>
		{#if !showLegend}
			<div
				class="pointer-events-none absolute top-0 left-0 flex max-w-full items-center gap-2 rounded-md border bg-card/95 px-2 py-1 text-xs shadow-sm"
			>
				<span class="size-2 shrink-0 rounded-full" style:background={series[nearest].color}></span>
				<span class="truncate">{series[nearest].name}</span>
				<strong class="tabular-nums">{formatScore(series[nearest].current.score)}</strong>
			</div>
		{/if}
	{/if}
</div>

<style>
	input::-webkit-slider-thumb {
		appearance: none;
		width: 1px;
		height: 100%;
	}
	input::-moz-range-thumb {
		width: 1px;
		height: 100%;
		border: none;
		background: transparent;
	}
</style>
