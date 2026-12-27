<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { Globe, Trophy } from '@lucide/svelte';
	import * as Table from '$lib/components/ui/table';
	import { Tooltip } from 'bits-ui';
	import {
		Provider as TooltipProvider,
		Content as TooltipContent
	} from '$lib/components/ui/tooltip';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import { flag } from '$lib/components/ui/country-flag.svelte';
	import { getCountryByIso3, getCountryFlag } from '$lib/utils/countries';
	import { badgeDescription } from '$lib/utils/profile';
	import { formatScore } from '$lib/utils/score-history';
	import type { Ranking } from '$lib/scoreboard';
	import Rank from './Rank.svelte';

	let {
		rows,
		offset,
		userMode,
		ownId,
		leader,
		loading,
		refreshing
	}: {
		rows: Ranking[];
		offset: number;
		userMode: boolean | null;
		ownId?: number;
		leader?: number;
		loading: boolean;
		refreshing: boolean;
	} = $props();
	// Match the table's sm and md columns. Each row needs only one flag
	// and one score gap, even while the screen changes width.
	const inlineGap = new MediaQuery('(width < 40rem)');
	const avatarFlag = new MediaQuery('(width < 48rem)');
	// The score bar uses a pixel breakpoint independent of the font size.
	const showBars = new MediaQuery('(min-width: 640px)');
	const badges = Tooltip.createTether<string>();
</script>

<div id="scoreboard-table" class="overflow-hidden rounded-xl border bg-card shadow-sm">
	<div class="flex items-center justify-between border-b px-4 py-4 sm:px-6">
		<h2 class="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
			<Trophy class="size-5 text-teal-700 dark:text-teal-300" />Standings
		</h2>
		{#if rows.length}
			<span class="font-mono text-xs font-medium text-muted-foreground"
				>#{formatScore(offset + 1)} – #{formatScore(offset + rows.length)}</span
			>
		{/if}
	</div>
	<Table.Root
		class="table-fixed"
		tabindex={-1}
		aria-label="Standings"
		aria-busy={loading || refreshing}
	>
		<Table.Header>
			<Table.Row
				class="bg-muted/30 text-[10px] tracking-wider uppercase hover:bg-muted/30 sm:text-[11px] [&>th]:h-11 [&>th]:font-semibold [&>th]:text-muted-foreground"
			>
				<Table.Head class="w-12 px-0 text-center min-[390px]:w-15 sm:w-20 lg:w-24">Rank</Table.Head>
				<Table.Head class="pl-1 sm:pl-3"
					>{userMode === null ? 'Name' : userMode ? 'Player' : 'Team'}</Table.Head
				>
				{#if !avatarFlag.current}
					<Table.Head class="hidden w-[21%] md:table-cell">Country</Table.Head>
				{/if}
				{#if !inlineGap.current}
					<Table.Head class="hidden w-33 text-right sm:table-cell lg:w-44">Gap to first</Table.Head>
				{/if}
				<Table.Head class="w-23 pr-3 text-right min-[390px]:w-25 sm:w-36 sm:pr-6 lg:w-48"
					>Score</Table.Head
				>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#if loading}
				{#each Array(4) as _, i}
					<tr data-loading-row class="h-16">
						<td>
							{#if !i}<span class="sr-only" role="status" aria-label="Loading rankings"
									>Loading rankings</span
								>{/if}
							<Skeleton class="mx-auto h-4 w-6" />
						</td>
						<td class="pr-3 pl-1 sm:pl-3">
							<div class="flex items-center gap-2 sm:gap-3">
								<Skeleton class="size-8 shrink-0 rounded-full sm:size-9" />
								<Skeleton class="h-3 {i % 2 ? 'w-36' : 'w-24'}" />
							</div>
						</td>
						{#if !avatarFlag.current}
							<td class="hidden pl-2 md:table-cell"><Skeleton class="h-3 w-20" /></td>
						{/if}
						{#if !inlineGap.current}
							<td class="hidden pr-2 sm:table-cell"><Skeleton class="ml-auto h-3 w-12" /></td>
						{/if}
						<td class="pr-3 sm:pr-6"><Skeleton class="ml-auto h-4 w-16" /></td>
					</tr>
				{/each}
			{:else if !rows.length}
				<tr>
					<td
						colspan={inlineGap.current ? 3 : avatarFlag.current ? 4 : 5}
						class="h-64 px-2 text-center"
					>
						<EmptyState
							icon={Trophy}
							title="No data yet"
							description="The scoreboard is currently empty."
						/>
					</td>
				</tr>
			{:else}
				{#each rows as row, i (row.id)}
					{@const rank = offset + i + 1}
					{@const country = getCountryByIso3(row.country ?? '')}
					{@const flagUrl = country ? getCountryFlag(country.iso2) : undefined}
					{@const own = ownId != null && row.id === ownId}
					{@const gap = leader == null || leader < row.score ? null : leader - row.score}
					{@const gapText = gap === null ? null : gap === 0 ? 'Tied' : '−' + formatScore(gap)}
					<tr
						data-slot="table-row"
						data-podium={rank <= 3 ? rank : undefined}
						class={Table.rowClass([
							'h-16',
							own
								? 'bg-teal-500/[0.065] shadow-[inset_3px_0_var(--color-teal-500)] hover:bg-teal-500/10'
								: ''
						])}
					>
						<td data-slot="table-cell" class={Table.cellClass('px-0 text-center')}>
							<Rank {rank} />
						</td>
						<td
							data-slot="table-cell"
							class={Table.cellClass('min-w-0 py-2 pl-1 whitespace-normal sm:pl-3')}
						>
							<div class="flex min-w-0 items-center gap-2 sm:gap-3">
								<div class="relative shrink-0" aria-hidden="true">
									<GeneratedAvatar
										seed={row.name}
										size={36}
										class="size-8 overflow-hidden rounded-full border sm:size-9"
									/>
									{#if avatarFlag.current && country}
										<div
											class="absolute -right-0.5 -bottom-0.5 h-3 w-4 overflow-hidden rounded-xs border border-card shadow-sm md:hidden"
										>
											{@render flag(country.iso2, flagUrl, 'size-full object-cover', 32, 32)}
										</div>
									{/if}
								</div>
								<div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
									<a
										href={userMode === null
											? undefined
											: userMode
												? `/account/${row.id}`
												: `/team/${row.id}`}
										title={row.name}
										class="line-clamp-3 min-w-0 text-[13px] leading-snug font-bold wrap-anywhere underline-offset-4 sm:text-[15px] hover:[&[href]]:underline"
										>{row.name}</a
									>
									{#if own}
										<span
											class="rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-300"
										>
											{userMode ? 'You' : 'Your team'}
										</span>
									{/if}
									{#each Array.isArray(row.badges) ? row.badges : [] as badge}
										<Tooltip.Trigger
											tether={badges}
											payload={badge}
											data-slot="tooltip-trigger"
											class="max-w-full rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium wrap-anywhere text-muted-foreground"
										>
											{badge}
										</Tooltip.Trigger>
									{/each}
								</div>
							</div>
						</td>
						{#if !avatarFlag.current}
							<td data-slot="table-cell" class={Table.cellClass('hidden md:table-cell')}>
								<div class="flex items-center gap-2 text-sm text-muted-foreground">
									{#if country}
										{@render flag(
											country.iso2,
											flagUrl,
											'h-3.5 w-5 shrink-0 rounded-[2px] object-cover',
											32,
											32
										)}
										<span class="truncate" title={country.label}>{country.label}</span>
										<span class="sr-only">{row.country}</span>
									{:else}
										<Globe class="size-4" />{row.country || 'Unknown'}
									{/if}
								</div>
							</td>
						{/if}
						{#if !inlineGap.current}
							<td
								data-slot="table-cell"
								class={Table.cellClass(
									'hidden text-right text-xs text-muted-foreground tabular-nums sm:table-cell'
								)}
							>
								{#if rank === 1}
									<span
										class="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300"
									>
										<Trophy class="size-3.5" />Leader
									</span>
								{:else if gapText !== null}
									{gapText}
								{:else}
									<span aria-label="Gap unavailable">–</span>
								{/if}
							</td>
						{/if}
						<td
							data-slot="table-cell"
							class={Table.cellClass('points pr-3 pl-0 text-right tabular-nums sm:pr-6')}
						>
							{#if row.score >= 100_000}
								<div
									class="text-[11px] font-bold tracking-tight sm:font-mono sm:text-xs lg:text-sm"
								>
									{formatScore(row.score)}<span class="max-lg:sr-only"> pts</span>
								</div>
							{:else}
								<div class="text-[13px] font-extrabold tracking-tight sm:text-base">
									{formatScore(row.score)} pts
								</div>
							{/if}
							{#if showBars.current && leader && leader > 0}
								<div class="bar" aria-hidden="true">
									<div style:width={Math.min(100, (row.score / leader) * 100) + '%'}></div>
								</div>
							{/if}
							{#if inlineGap.current && gapText !== null && rank > 1}
								<div class="text-[11px] text-muted-foreground sm:hidden">
									{gapText}<span class="sr-only"> to first</span>
								</div>
							{/if}
						</td>
					</tr>
				{/each}
			{/if}
		</Table.Body>
	</Table.Root>
</div>

{#if !loading && rows.some((row) => Array.isArray(row.badges) && row.badges.length)}
	<TooltipProvider>
		<Tooltip.Root tether={badges}>
			{#snippet children({ payload })}
				{#if payload !== null}
					<TooltipContent role="tooltip"><p>{badgeDescription(payload)}</p></TooltipContent>
				{/if}
			{/snippet}
		</Tooltip.Root>
	</TooltipProvider>
{/if}

<style>
	tr[data-podium='1'] {
		--metal: light-dark(#925009, #ffcf61);
	}
	tr[data-podium='2'] {
		--metal: light-dark(#42557b, #c0d7fa);
	}
	tr[data-podium='3'] {
		--metal: light-dark(#98401f, #ffab7b);
	}
	tr[data-podium] {
		color-scheme: light;
		background-image: linear-gradient(
			90deg,
			color-mix(in srgb, var(--metal) 10%, transparent),
			transparent 58%
		);
	}
	:global(.dark) tr[data-podium] {
		color-scheme: dark;
	}
	tr[data-podium] .points {
		color: var(--metal);
	}
	.bar {
		display: none;
		width: min(100%, 7.5rem);
		margin: 0.25rem 0 0 auto;
		background: var(--muted);
		border-radius: 0.125rem;
		overflow: hidden;
	}
	.bar div {
		height: 0.1875rem;
		background: var(--metal, var(--brand-ink));
	}
	@media (min-width: 640px) {
		.bar {
			display: block;
		}
	}
</style>
