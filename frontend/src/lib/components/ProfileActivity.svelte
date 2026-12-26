<script lang="ts">
	import { ArrowUpRight, ChevronDown, Clock3, Droplet, Flag, Users } from '@lucide/svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
	import { formatDateTime24h } from '$lib/utils/formatting';
	import { formatScore } from '$lib/utils/score-history';
	import { memberContributions, type solveHistory } from '$lib/utils/profile';
	import type { User, Solve } from '$lib/types';

	let {
		members,
		history,
		solves,
		loading,
		onSelect
	}: {
		members?: User[];
		history: ReturnType<typeof solveHistory>;
		solves: Solve[];
		loading: boolean;
		onSelect: (memberId?: number) => void;
	} = $props();

	const limit = 5;
	let expanded = $state(false);
	const contributors = $derived(memberContributions(members ?? [], solves));
	// A small roster leaves room for a recent-solves preview in the same card.
	const previewCount = $derived(members ? Math.max(0, limit - members.length - 1) : limit);
	const recent = $derived(previewCount ? history.slice(-previewCount).reverse() : []);
	const rowCount = $derived((members?.length ?? 0) + recent.length);
</script>

{#snippet heading(roster: boolean)}
	<div
		class="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5"
	>
		<h2
			id={roster ? 'members' : 'recent'}
			class="flex items-center gap-2.5 text-base font-bold tracking-tight sm:text-lg"
		>
			{#if roster}
				<Users class="size-[1.125rem] text-teal-700 dark:text-teal-400" /> Team members
			{:else}
				<Clock3 class="size-[1.125rem] text-teal-700 dark:text-teal-400" /> Recent solves
			{/if}
		</h2>
		{#if !loading && roster && members}
			<span class="text-xs font-medium text-muted-foreground"
				>{members.length} {members.length === 1 ? 'member' : 'members'}</span
			>
		{:else if !loading && solves.length}
			<button
				class="inline-flex items-center gap-1 rounded text-xs font-medium text-muted-foreground hover:text-foreground"
				onclick={() => onSelect()}
			>
				View all <ArrowUpRight class="size-3.5" />
			</button>
		{/if}
	</div>
{/snippet}

<section
	aria-labelledby={members ? 'members' : 'recent'}
	class="flex w-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm"
	class:self-start={!loading && rowCount > 0 && rowCount < limit - 1}
>
	{@render heading(!!members)}
	{#if loading}
		<div class="px-5 py-2">
			{#each Array(limit) as _, i}
				<div class="flex h-15.5 items-center gap-3">
					{#if members}<Skeleton class="size-9 rounded-full" />{/if}
					<div class="min-w-0 flex-1 space-y-2">
						<Skeleton class="h-3 max-w-full {i % 2 ? 'w-24' : 'w-32'}" />
						<Skeleton class="h-2 w-15 max-w-full" />
					</div>
					<Skeleton class="h-3 w-12" />
				</div>
			{/each}
		</div>
	{:else if members?.length}
		<ul class="divide-y px-4 py-2 sm:px-5">
			{#each contributors.slice(0, expanded ? undefined : limit) as { member, solved }}
				<li class="flex min-h-15.5 items-center gap-2">
					<a
						href="/account/{member.id}"
						title={member.name}
						class="group flex min-w-0 flex-1 items-center gap-3 rounded-sm py-2"
					>
						<GeneratedAvatar seed={member.name} size={36} class="size-9 shrink-0 border" />
						<div class="min-w-0">
							<div class="truncate text-sm font-semibold underline-offset-4 group-hover:underline">
								{member.name}
							</div>
							{#if member.role}<p class="text-xs text-muted-foreground">{member.role}</p>{/if}
						</div>
					</a>
					{#if solved != null}
						<button
							type="button"
							disabled={!solved}
							aria-label="{member.name}, {solved} {solved === 1 ? 'solve' : 'solves'}"
							onclick={() => onSelect(member.id)}
							class="inline-flex h-9 shrink-0 items-center gap-2 rounded-md pl-2 text-xs font-medium text-muted-foreground tabular-nums transition-colors enabled:hover:bg-muted enabled:hover:text-foreground"
						>
							<Flag class="size-3.5" />
							{solved}
							{solved === 1 ? 'solve' : 'solves'}
						</button>
					{/if}
				</li>
			{/each}
		</ul>
		{#if contributors.length > limit}
			<button
				type="button"
				aria-expanded={expanded}
				onclick={() => (expanded = !expanded)}
				class="mt-auto inline-flex h-11 w-full items-center justify-center gap-2 border-t text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
			>
				{expanded ? 'Show fewer' : `Show all ${contributors.length} members`}
				<ChevronDown class="size-4 {expanded ? 'rotate-180' : ''}" />
			</button>
		{/if}
	{:else if !recent.length || members}
		<div class="flex min-h-40 flex-1 items-center justify-center p-5 text-sm text-muted-foreground">
			{members ? 'No members found.' : solves.length ? 'No solve times available' : 'No solves yet'}
		</div>
	{/if}
	{#if !loading && recent.length}
		{#if members}<div class="border-t">{@render heading(false)}</div>{/if}

		<ul class="divide-y px-4 py-2 sm:px-5">
			{#each recent as { solve, time }}
				<li>
					<a
						href="/challenges?id={solve.id}"
						class="group flex min-h-15.5 items-center justify-between gap-2 rounded-sm py-2"
					>
						<div class="min-w-0">
							<p
								title={solve.name}
								class="truncate text-sm font-semibold underline-offset-4 group-hover:underline"
							>
								{solve.name}
							</p>
							<div class="flex items-center gap-1.5 text-xs text-muted-foreground">
								{#if solve.category}<span class="truncate">{solve.category}</span> ·
								{/if}
								<time
									class="shrink-0 tabular-nums"
									datetime={solve.timestamp}
									title={formatDateTime24h(time)}>{formatDateTime24h(time).slice(11, 16)}</time
								>
							</div>
						</div>
						<div
							class="flex shrink-0 items-center gap-1.5 font-mono text-xs font-semibold text-teal-700 tabular-nums dark:text-teal-400"
						>
							{#if solve.first_blood}
								<span title="First blood"
									><Droplet
										aria-label="First blood"
										class="size-3.5 fill-current text-rose-500"
									/></span
								>
							{/if}
							{#if solve.points != null}{formatScore(solve.points)} pts{/if}
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>
