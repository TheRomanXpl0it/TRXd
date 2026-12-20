<script lang="ts">
	import { RefreshCw, Trophy } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let {
		solved,
		total,
		loading,
		refreshing,
		onRefresh
	}: {
		solved: number;
		total: number;
		loading: boolean;
		refreshing: boolean;
		onRefresh: () => void;
	} = $props();
</script>

<header class="flex min-h-9 flex-wrap items-center gap-2 sm:min-h-10 sm:gap-4">
	<h1
		class="mr-auto text-2xl leading-tight font-extrabold tracking-tight min-[360px]:text-[1.7rem] min-[390px]:text-3xl sm:text-4xl"
	>
		Challenges
	</h1>
	{#if loading}
		<div class="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
			<Skeleton class="h-3.5 w-20" />
			<Skeleton class="h-1.5 w-24 sm:h-3 sm:w-44" />
		</div>
	{:else if total}
		<div
			role="progressbar"
			aria-label="Challenges solved"
			aria-valuemin="0"
			aria-valuenow={solved}
			aria-valuemax={total}
			aria-valuetext={`${solved} of ${total} solved`}
			class="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4"
		>
			<span
				class="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-muted-foreground tabular-nums sm:text-sm"
			>
				{#if solved === total}<Trophy class="mr-0.5 size-4 text-amber-500" />{/if}
				<b class="font-bold text-foreground">{solved}</b>
				<span class="opacity-60">/</span>
				{total} solved
			</span>
			<div
				class="meter h-1.5 w-24 overflow-hidden rounded-sm bg-zinc-200 sm:h-3 sm:w-44 dark:bg-zinc-700"
				style:--segments={Math.min(total, 24)}
			>
				<div
					class="h-full bg-teal-600 motion-safe:transition-[width] motion-safe:duration-300 dark:bg-teal-400"
					style:width={`${(100 * solved) / total}%`}
				></div>
			</div>
		</div>
	{/if}
	<Button
		variant="outline"
		size="icon"
		aria-label="Refresh challenges"
		title="Refresh challenges"
		disabled={refreshing}
		onclick={onRefresh}
	>
		<RefreshCw class={refreshing ? 'motion-safe:animate-spin' : ''} />
	</Button>
</header>

<style>
	.meter {
		transform: skewX(-12deg);
		mask: linear-gradient(90deg, black calc(100% - 2px), transparent 0) 0 0 /
			calc(100% / var(--segments)) 100%;
	}
</style>
