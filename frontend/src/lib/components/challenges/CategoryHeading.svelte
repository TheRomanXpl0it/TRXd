<script lang="ts">
	import { ChevronDown, CircleCheck } from '@lucide/svelte';
	import CategoryIcon from './CategoryIcon.svelte';

	let {
		category,
		count,
		solved,
		filtering = false,
		collapsed,
		onclick
	}: {
		category: string;
		count: number;
		solved?: number;
		filtering?: boolean;
		collapsed: boolean;
		onclick: () => void;
	} = $props();

	const summary = $props.id();
	const complete = $derived(!filtering && solved === count);
</script>

<h2>
	<button
		type="button"
		{onclick}
		class="group flex min-h-7 w-full items-center gap-2.5 rounded-md text-left text-foreground/90 transition-colors outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		aria-expanded={!collapsed}
		aria-describedby={summary}
		aria-label={`Toggle ${category} category`}
	>
		<CategoryIcon {category} />
		<span class="text-base leading-6 font-bold tracking-tight wrap-anywhere sm:text-lg"
			>{category}</span
		>
		<span class="mx-1 h-px flex-1 bg-border transition-colors group-hover:bg-foreground/25"></span>
		<span
			id={summary}
			class="flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums {complete
				? 'text-emerald-700 dark:text-emerald-400'
				: 'text-muted-foreground'}"
		>
			{#if solved === undefined}
				{count} {count === 1 ? 'challenge' : 'challenges'}
			{:else if filtering}
				{count} {count === 1 ? 'match' : 'matches'}
			{:else}
				{#if complete}<CircleCheck class="size-3.5" />{/if}
				{solved} / {count} solved
			{/if}
		</span>
		<ChevronDown
			class="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform {collapsed
				? '-rotate-90'
				: ''}"
		/>
	</button>
</h2>
