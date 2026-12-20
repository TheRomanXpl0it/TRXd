<script lang="ts">
	import type { UserRound } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/utils.js';

	let {
		icon: Icon,
		active,
		href,
		onclick,
		children
	}: {
		icon: typeof UserRound;
		active: boolean;
		href?: string;
		onclick?: () => void;
		children: Snippet;
	} = $props();

	const classes = $derived(
		cn(
			'-mb-px inline-flex min-h-11 min-w-0 items-center gap-1.5 border-b-2 px-0.5 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none min-[380px]:text-sm sm:gap-2 sm:px-1.5',
			active
				? 'border-teal-500 text-foreground'
				: 'border-transparent text-muted-foreground hover:text-foreground'
		)
	);
</script>

{#snippet content()}
	<Icon
		class="hidden size-4 shrink-0 min-[350px]:block {active
			? 'text-teal-700 dark:text-teal-400'
			: ''}"
		aria-hidden="true"
	/>
	{@render children()}
{/snippet}

{#if href}
	<a {href} aria-current={active ? 'page' : undefined} class={classes}>
		{@render content()}
	</a>
{:else}
	<button type="button" {onclick} aria-pressed={active} class={classes}>
		{@render content()}
	</button>
{/if}
