<script lang="ts">
	import type { SolvePlace } from '$lib/utils/solve-place';

	let { place }: { place: SolvePlace } = $props();

	const numbers = {
		1: 'M19 12h3v8h2v2h-8v-2h3v-5h-2v-2h2z',
		2: 'M16 12h8v6h-5v2h5v2h-8v-6h5v-2h-5z',
		3: 'M16 12h8v10h-8v-2h5v-2h-4v-2h4v-2h-5z'
	};
</script>

<svg
	width="30"
	height="40"
	viewBox="8 0 24 32"
	data-medal={place}
	shape-rendering="crispEdges"
	class="pointer-events-none"
	fill="var(--metal)"
	aria-hidden="true"
>
	<!-- Stepped shield with a recessed enamel face -->
	<path fill="var(--edge)" d="M10 8h20v14h-2v3h-2v2h-3v2h-2v1h-2v-1h-2v-2h-3v-2h-2v-3h-2z" />
	<path d="M11 8h18v13h-2v3h-2v2h-3v1h-1v1h-2v-1h-1v-1h-3v-2h-2v-3h-2z" />
	<path fill="var(--glint)" d="M11 8h18v2H13v11h-2zM13 21h2v3h-2zM15 24h3v2h-3z" />
	<path fill="var(--shade)" d="M27 10h2v11h-2v3h-2v-3h1V11h1zM22 24h3v2h-3z" />
	<path fill="var(--enamel)" d="M13 10h14v11h-2v2h-2v1h-2v1h-2v-1h-2v-1h-2v-2h-2z" />
	<path fill="var(--glint)" d={numbers[place]} />
	{#if place === 1}
		<path fill="var(--edge)" d="M12 3h3v2h2V4h1V2h1V1h2v1h1v2h1v1h2V3h3v4h-1v3H13V7h-1z" />
		<path d="M12 2h2v2h2v1h2V3h1V1h2v2h1v2h2V4h2V2h2v3h-1v2H13V5h-1zM14 8h12v1H14z" />
		<path fill="var(--glint)" d="M12 2h2v2h-2zM19 1h2v2h-2zM26 2h2v2h-2zM14 8h5v1h-5z" />
		<path fill="#f34139" d="M19 4h2v3h-2z" />
	{:else}
		<path d="M15 6h3V5h1V4h2v1h1v1h3v2H15z" />
		<path fill="var(--glint)" d="M19 4h2v2h-2z" />
	{/if}
</svg>

<style>
	svg[data-medal='1'] {
		--metal: #ffca47;
		--glint: #fff5b0;
		--shade: #d78a1c;
		--edge: #93470a;
		--enamel: #663006;
	}
	svg[data-medal='2'] {
		--metal: #c4d9f9;
		--glint: #f0f8ff;
		--shade: #7893ba;
		--edge: #4a638a;
		--enamel: #263d62;
	}
	svg[data-medal='3'] {
		--metal: #ef9862;
		--glint: #ffdbb0;
		--shade: #c16642;
		--edge: #883f26;
		--enamel: #632a1d;
	}
</style>
