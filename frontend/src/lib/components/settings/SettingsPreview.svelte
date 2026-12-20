<script lang="ts">
	import type { UserRound } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let {
		title,
		loading,
		icon: Icon,
		avatar,
		children,
		actions
	}: {
		title: string;
		loading: boolean;
		icon?: typeof UserRound;
		avatar?: Snippet;
		children: Snippet;
		actions?: Snippet;
	} = $props();
</script>

<div
	class="relative isolate flex min-w-0 flex-col gap-4 overflow-hidden rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:px-6 sm:py-5"
>
	<svg
		class="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full max-w-[40%] mask-l-from-10% mask-l-to-100% text-teal-600 opacity-50 sm:mask-l-from-50% sm:opacity-100 dark:text-teal-400"
		viewBox="0 0 304 96"
		fill="currentColor"
		aria-hidden="true"
		preserveAspectRatio="xMaxYMid slice"
	>
		<path
			opacity=".07"
			d="M288 0h16v16h-16zM240 0h16v16h-16zM224 16h16v16h-16zM240 32h16v16h-16zM176 16h16v16h-16zM144 48h16v16h-16zM128 64h16v16h-16zM80 80h16v16H80zM32 64h16v16H32zM192 80h16V96h-16zM208 64h16v16h-16zM256 64h16v16h-16zM272 80h16v16h-16zM288 48h16v16h-16z"
		/>
		<path
			opacity=".15"
			d="M272 16h16v16h-16zM288 32h16v16h-16zM272 48h16v16h-16zM288 80h16v16h-16zM240 80h16v16h-16zM224 48h16v16h-16zM192 32h16v16h-16zM160 64h16v16h-16zM112 32h16v16h-16zM64 48h16v16H64z"
		/>
		<path
			opacity=".28"
			d="M256 16h16v16h-16zM288 64h16v16h-16zM224 80h16v16h-16zM176 48h16v16h-16zM144 16h16v16h-16zM96 64h16v16H96z"
		/>
	</svg>
	<div class="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
		{#if loading}
			<Skeleton class="size-12 shrink-0 rounded-full sm:size-14" />
			<div class="flex h-12 min-w-0 flex-1 flex-col justify-center gap-2">
				<Skeleton class="h-5 w-48 max-w-full" />
				<Skeleton class="h-3.5 w-32 max-w-[75%]" />
			</div>
		{:else}
			{#if Icon}
				<div
					class="grid size-12 shrink-0 place-items-center rounded-full bg-teal-500/10 text-teal-700 ring-1 ring-border ring-offset-2 ring-offset-card sm:size-14 dark:text-teal-400"
				>
					<Icon class="size-6 sm:size-7" aria-hidden="true" />
				</div>
			{:else}
				{@render avatar?.()}
			{/if}
			<div class="content-reveal min-w-0 space-y-0.5">
				<p
					class="truncate text-base leading-6 font-bold tracking-tight min-[360px]:text-lg min-[360px]:leading-6 sm:text-xl sm:leading-6"
					{title}
				>
					{title}
				</p>
				<div class="flex h-5 min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
					{@render children()}
				</div>
			</div>
		{/if}
	</div>
	{@render actions?.()}
</div>
