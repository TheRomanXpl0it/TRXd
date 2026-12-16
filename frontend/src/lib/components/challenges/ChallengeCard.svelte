<script lang="ts">
	import { authState } from '$lib/stores/auth';
	import { EyeOff, Clock, CheckCircle, Droplet } from '@lucide/svelte';
	import { fmtTimeLeft } from '$lib/utils/time';
	import AuthorTags from './AuthorTags.svelte';

	let {
		challenge,
		countdown = 0,
		onclick
	}: {
		challenge: any;
		countdown?: number;
		onclick: () => void;
	} = $props();

	const isPrivileged = $derived(
		authState.user?.role === 'Admin' || authState.user?.role === 'Author'
	);
</script>

<button
	type="button"
	class="relative flex h-full min-h-[136px] w-full flex-col overflow-hidden rounded-[10px] border p-4 text-left shadow-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {challenge.solved
		? 'solve-surface solve-surface-hover border-emerald-500/25'
		: 'border-border/65 bg-zinc-50 hover:border-zinc-400 dark:bg-zinc-900 dark:hover:border-zinc-600'} {challenge.hidden &&
	isPrivileged
		? 'opacity-75'
		: ''}"
	{onclick}
	aria-label="View details for {challenge.name}{challenge.solved ? ', solved' : ''}"
>
	<div class="mb-2 flex w-full items-start justify-between gap-2">
		<h3
			class="line-clamp-2 min-w-0 py-0.5 text-lg leading-snug font-black tracking-tight wrap-anywhere text-zinc-900 dark:text-zinc-100"
			title={challenge.name}
		>
			{challenge.name}
		</h3>

		<div class="flex shrink-0 flex-col items-end gap-1 pt-1">
			{#if countdown > 0}
				<div
					class="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums dark:bg-emerald-500/20 dark:text-emerald-300"
				>
					<Clock class="h-3 w-3" />
					{fmtTimeLeft(countdown)}
				</div>
			{/if}
			{#if challenge.hidden && isPrivileged}
				<div
					class="flex items-center gap-1 rounded-full bg-zinc-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-zinc-500 uppercase dark:bg-zinc-400/10 dark:text-zinc-400"
				>
					<EyeOff class="h-3 w-3" />
					Hidden
				</div>
			{/if}
		</div>
	</div>

	<!-- Tags -->
	{#if (challenge.tags && challenge.tags.length > 0) || (isPrivileged && challenge.author_tags?.length)}
		<div class="mb-3 flex max-w-full flex-wrap items-center gap-1.5">
			{#if challenge.tags}
				{#each challenge.tags as tag}
					<span
						class="inline-flex max-w-full items-center rounded-full border border-border/60 bg-muted/75 px-2.5 py-0.5 text-[11px] font-medium wrap-anywhere text-muted-foreground"
					>
						{tag}
					</span>
				{/each}
			{/if}
			{#if isPrivileged && challenge.author_tags?.length}
				<AuthorTags tags={challenge.author_tags} />
			{/if}
		</div>
	{/if}

	<div class="mt-auto flex w-full items-center justify-between gap-2">
		<span
			class="flex items-center gap-1.5 text-sm font-semibold tracking-tight tabular-nums {challenge.solved
				? 'solve-text-strong'
				: 'text-zinc-900 dark:text-zinc-300'}"
		>
			{#if challenge.solved}
				<CheckCircle class="size-4" aria-hidden="true" />
			{/if}
			{challenge.points} pts
		</span>
		{#if challenge.solves !== undefined}
			<span
				class="flex items-center gap-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase tabular-nums"
			>
				{#if challenge.solves === 0}
					<Droplet class="size-3.5 text-red-500" aria-hidden="true" />
				{/if}
				{challenge.solves}
				{challenge.solves === 1 ? 'solve' : 'solves'}
			</span>
		{/if}
	</div>
</button>
