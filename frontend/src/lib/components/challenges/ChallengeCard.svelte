<script lang="ts">
	import { authState } from '$lib/stores/auth';
	import { isAuthor } from '$lib/utils/roles';
	import { uiStore } from '$lib/stores/ui.svelte';
	import {
		CircleCheck,
		Clock,
		EyeOff,
		Flag,
		LockKeyhole,
		UsersRound,
		Droplet
	} from '@lucide/svelte';
	import { fmtTimeLeft } from '$lib/utils/time';
	import type { Challenge } from '$lib/types';
	import type { SolvePlace } from '$lib/utils/solve-place';

	let {
		challenge,
		place,
		countdown = 0,
		onclick
	}: {
		challenge: Challenge;
		place?: SolvePlace;
		countdown?: number;
		onclick: () => void;
	} = $props();

	const privileged = $derived(isAuthor(authState.user?.role));
	const hidden = $derived(privileged && challenge.hidden);
	const tags = $derived([
		...(challenge.tags ?? []).map((name) => ({ name, author: false })),
		...(privileged && uiStore.showAuthorTags ? (challenge.author_tags ?? []) : []).map((name) => ({
			name,
			author: true
		}))
	]);
	const limit = $derived(3 - Number(!!hidden) - Number(countdown > 0));
	const extra = $derived(tags.slice(limit));
	const meta = $props.id();
	const podium = $derived(challenge.solved ? (challenge.first_blood ? 1 : place) : undefined);
	const titles = { 1: 'First blood', 2: 'Second blood', 3: 'Third blood' };
</script>

<button
	type="button"
	data-place={podium}
	class="relative flex h-full min-h-32 w-full flex-col gap-1.5 overflow-hidden rounded-xl border p-3.5 text-left shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-34 sm:gap-2 sm:p-4 {podium
		? 'podium'
		: challenge.solved
			? 'solve-surface solve-surface-hover border-emerald-500/30 hover:border-emerald-500/60'
			: 'border-border/80 bg-card hover:border-zinc-400 dark:hover:border-zinc-600'} {hidden
		? 'border-dashed'
		: ''}"
	{onclick}
	aria-label="View details for {challenge.name}{challenge.solved ? ', solved' : ''}"
	aria-describedby={podium ? `${meta}-place ${meta}` : meta}
>
	{#if podium}
		<span
			title="{titles[podium]} earned"
			class="award relative flex items-center gap-1.5 font-mono text-[11px] leading-4 font-bold tracking-widest uppercase"
		>
			<Droplet
				class="size-3.5 {podium === 1 ? 'text-red-500' : ''}"
				fill="currentColor"
				aria-hidden="true"
			/>
			{titles[podium]}
			<span id="{meta}-place" class="sr-only">{titles[podium]} earned</span>
		</span>
	{:else if challenge.solved}
		<svg
			class="pointer-events-none absolute right-0 bottom-0 h-24 text-emerald-500/10"
			viewBox="0 0 128 96"
			fill="currentColor"
			aria-hidden="true"
		>
			<path
				d="M119 6h9v9h-9zM93 19h9v9h-9zM106 32h9v9h-9zM67 45h9v9h-9zM93 45h9v9h-9zM119 45h9v9h-9zM80 58h9v9h-9zM106 58h9v9h-9zM28 71h9v9h-9zM54 71h9v9h-9zM93 71h9v9h-9zM119 71h9v9h-9zM15 84h9v9h-9zM80 84h9v9h-9zM106 84h9v9h-9z"
			/>
		</svg>
	{/if}
	<h3
		class="relative line-clamp-2 w-full min-w-0 pr-6 text-[1.0625rem] leading-[1.375rem] font-bold tracking-tight wrap-anywhere"
		title={challenge.name}
	>
		{challenge.name}
	</h3>

	<div id={meta} class="relative flex w-full min-w-0 flex-1 flex-col gap-2 sm:gap-2.5">
		{#if tags.length || hidden || countdown > 0}
			<div class="flex h-5 min-w-0 items-center gap-1.5 text-[11px] leading-5 font-medium">
				{#if countdown > 0}
					<span
						class="inline-flex shrink-0 items-center gap-1 rounded bg-teal-500/10 px-1.5 font-semibold text-teal-800 tabular-nums dark:text-teal-300"
						title="Time remaining"
					>
						<Clock class="size-3" />
						{fmtTimeLeft(countdown)}
					</span>
				{/if}
				{#if hidden}
					<span
						class="inline-flex shrink-0 items-center gap-1 rounded bg-foreground/5 px-1.5 text-muted-foreground"
					>
						<EyeOff class="size-3" />
						Hidden
					</span>
				{/if}
				{#each tags.slice(0, limit) as tag}
					<span
						class="inline-flex min-w-0 items-center gap-1 rounded bg-foreground/[0.055] px-2 text-muted-foreground dark:bg-white/[0.065] dark:text-zinc-300"
						title={tag.author ? `Author-only tag: ${tag.name}` : tag.name}
					>
						{#if tag.author}<LockKeyhole
								class="size-3 shrink-0"
								aria-label="Author-only tag"
							/>{/if}
						<span class="truncate">{tag.name}</span>
					</span>
				{/each}
				{#if extra.length}
					<span class="shrink-0 text-muted-foreground" title={extra.map((t) => t.name).join(', ')}
						>+{extra.length}</span
					>
				{/if}
			</div>
		{:else if challenge.authors?.length}
			<span class="truncate text-xs leading-5 text-muted-foreground"
				>By {challenge.authors.join(', ')}</span
			>
		{/if}

		<div class="mt-auto flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 tabular-nums">
			<span
				class="flex items-center gap-1.5 text-sm font-bold tracking-tight {podium
					? 'award'
					: challenge.solved
						? 'solve-text-strong'
						: 'text-foreground'}"
			>
				{#if challenge.solved}
					<CircleCheck class="size-4" aria-hidden="true" />
				{:else}
					<Flag class="size-3.5 text-muted-foreground" aria-hidden="true" />
				{/if}
				{challenge.points} pts
			</span>
			{#if challenge.solves !== undefined}
				<span
					class="flex items-center gap-1.5 text-xs font-medium {podium
						? 'award'
						: 'text-muted-foreground'}"
				>
					{#if challenge.solves === 0 && !challenge.solved}
						<span title="First blood available">
							<Droplet class="size-3.5 text-red-500" fill="none" aria-hidden="true" />
							<span class="sr-only">First blood available</span>
						</span>
					{:else}
						<UsersRound class="size-3.5" aria-hidden="true" />
					{/if}
					{challenge.solves}
					{challenge.solves === 1 ? 'solve' : 'solves'}
				</span>
			{/if}
		</div>
	</div>
</button>

<style>
	.podium {
		--ink: light-dark(#874000, #ffdc72);
		--base: light-dark(#fffae9, #24190c);
		--rim: light-dark(#e2a632, #bb852c);
		border-color: var(--rim);
		background:
			radial-gradient(
				ellipse 52% 85% at 85% 50%,
				color-mix(in srgb, var(--rim) 25%, transparent),
				transparent
			),
			var(--base);
	}
	.podium[data-place='2'] {
		--ink: light-dark(#344f76, #c3dcff);
		--base: light-dark(#f1f6ff, #121d30);
		--rim: light-dark(#8da7cf, #647da2);
	}
	.podium[data-place='3'] {
		--ink: light-dark(#8d3b1a, #ffaf80);
		--base: light-dark(#fff3ea, #281611);
		--rim: light-dark(#d18a61, #ae6642);
	}
	.podium::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(var(--rim) 1px, transparent 1.1px) 0 0 / 8px 8px;
		mask-image: linear-gradient(110deg, transparent 40%, black);
		opacity: 0.23;
		pointer-events: none;
	}
	.podium:is(:hover, :focus-visible) {
		border-color: var(--ink);
		background-color: color-mix(in srgb, var(--rim) 9%, var(--base));
	}
	.podium .award {
		color: var(--ink);
	}
</style>
