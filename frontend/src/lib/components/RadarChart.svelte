<script lang="ts">
	import type { CategoryProgress } from '$lib/utils/profile';

	let {
		categories,
		highlight = $bindable('')
	}: {
		categories: CategoryProgress[];
		highlight?: string;
	} = $props();

	const uid = $props.id();
	const levels = [1, 0.8, 0.6, 0.4, 0.2];
	const radius = 105;
	const center = { x: 180, y: 148 };
	function point(i: number, scale: number) {
		const angle = -Math.PI / 2 + (i * 2 * Math.PI) / categories.length;
		return {
			x: center.x + Math.cos(angle) * radius * scale,
			y: center.y + Math.sin(angle) * radius * scale
		};
	}
	const axes = $derived(
		categories.map((c, i) => ({
			...c,
			end: point(i, 1),
			label: point(i, 1.14),
			dot: point(i, c.percent / 100)
		}))
	);
	function polygon(scale?: number) {
		return axes
			.map((axis, i) => {
				const p = scale === undefined ? axis.dot : point(i, scale);
				return `${p.x},${p.y}`;
			})
			.join(' ');
	}

	// Side labels have less room than those above and below the plot.
	function axisLabel(text: string, x: number) {
		const length = Math.min(16, Math.floor((177 - Math.abs(x - center.x)) / 6.8));
		return text.length > length ? text.slice(0, length - 1) + '…' : text;
	}
</script>

<svg
	class="mx-auto w-full max-w-[360px] text-teal-600 select-none dark:text-teal-400"
	role="img"
	aria-label="Category completion radar chart"
	viewBox="0 0 360 296"
	onpointerleave={() => (highlight = '')}
>
	<defs>
		<linearGradient id="{uid}-radar" x1="0" x2="0.5" y1="0" y2="1">
			<stop stop-color="currentColor" stop-opacity=".45" />
			<stop offset="1" stop-color="currentColor" stop-opacity=".10" />
		</linearGradient>
	</defs>
	{#each levels as level, i}
		<polygon
			points={polygon(level)}
			class="fill-foreground/[0.015] stroke-foreground/15"
			stroke-dasharray={i ? '3 3' : undefined}
		/>
	{/each}
	{#each axes as axis}
		<line
			x1={center.x}
			y1={center.y}
			x2={axis.end.x}
			y2={axis.end.y}
			class={axis.category === highlight ? 'stroke-current' : 'stroke-foreground/15'}
		/>
	{/each}
	<polygon
		points={polygon()}
		fill="url(#{uid}-radar)"
		stroke="currentColor"
		stroke-width="2.25"
		stroke-linejoin="round"
	/>
	{#each axes as axis}
		{@const active = highlight === axis.category}
		<g
			role="img"
			aria-label="{axis.category}: {axis.percent}%"
			onpointerenter={() => (highlight = axis.category)}
		>
			<circle cx={axis.dot.x} cy={axis.dot.y} r="12" fill="transparent" />
			{#if active}<circle cx={axis.dot.x} cy={axis.dot.y} r="10" class="fill-current/20" />{/if}
			<circle
				cx={axis.dot.x}
				cy={axis.dot.y}
				r={active ? 5 : 3.75}
				class="fill-card stroke-current"
				stroke-width="2.5"
			/>
			<text
				x={axis.label.x}
				y={axis.label.y}
				class={active ? 'fill-current' : 'fill-muted-foreground'}
				font-size="12"
				font-weight="600"
				dominant-baseline="middle"
				text-anchor={Math.abs(axis.label.x - center.x) < 10
					? 'middle'
					: axis.label.x < center.x
						? 'end'
						: 'start'}>{axisLabel(axis.category, axis.label.x)}</text
			>
		</g>
	{/each}
</svg>
