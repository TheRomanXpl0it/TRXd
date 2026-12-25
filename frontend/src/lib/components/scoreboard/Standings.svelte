<script lang="ts">
	import { Globe, Trophy } from '@lucide/svelte';
	import * as Table from '$lib/components/ui/table';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import { getCountryByIso3 } from '$lib/utils/countries';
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
</script>

<div id="scoreboard-table" class="overflow-hidden rounded-xl border bg-card shadow-sm">
	<Table.Root class="table-fixed" aria-label="Standings" aria-busy={loading || refreshing}>
		<Table.Header>
			<Table.Row
				class="bg-muted/30 text-[10px] tracking-wider uppercase hover:bg-muted/30 sm:text-[11px] [&>th]:h-11 [&>th]:font-semibold [&>th]:text-muted-foreground"
			>
				<Table.Head class="w-12 px-0 text-center min-[390px]:w-15 sm:w-20 lg:w-24">Rank</Table.Head>
				<Table.Head class="pl-1 sm:pl-3"
					>{userMode === null ? 'Name' : userMode ? 'Player' : 'Team'}</Table.Head
				>
				<Table.Head class="hidden w-[21%] md:table-cell">Country</Table.Head>
				<Table.Head class="hidden w-33 text-right sm:table-cell lg:w-44">Gap to first</Table.Head>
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
						<td class="hidden pl-2 md:table-cell"><Skeleton class="h-3 w-20" /></td>
						<td class="hidden pr-2 sm:table-cell"><Skeleton class="ml-auto h-3 w-12" /></td>
						<td class="pr-3 sm:pr-6"><Skeleton class="ml-auto h-4 w-16" /></td>
					</tr>
				{/each}
			{:else if !rows.length}
				<tr>
					<td colspan={5} class="h-64 px-2 text-center">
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
					{@const own = ownId != null && row.id === ownId}
					{@const gap = leader == null || leader < row.score ? null : leader - row.score}
					<Table.Row
						class="h-16 {own
							? 'bg-teal-500/[0.065] shadow-[inset_3px_0_var(--color-teal-500)] hover:bg-teal-500/10'
							: ''}"
					>
						<Table.Cell class="px-0 text-center">
							<Rank {rank} />
						</Table.Cell>
						<Table.Cell class="min-w-0 py-2 pl-1 whitespace-normal sm:pl-3">
							<div class="flex min-w-0 items-center gap-2 sm:gap-3">
								<div class="relative shrink-0" aria-hidden="true">
									<GeneratedAvatar
										seed={row.name}
										size={36}
										class="size-8 overflow-hidden rounded-full border sm:size-9"
									/>
									{#if country}
										<div
											class="absolute -right-0.5 -bottom-0.5 h-3 w-4 overflow-hidden rounded-xs border border-card shadow-sm md:hidden"
										>
											<CountryFlag country={country.iso2} class="size-full object-cover" />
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
										class="line-clamp-3 min-w-0 text-[13px] leading-snug font-semibold wrap-anywhere underline-offset-4 sm:text-sm hover:[&[href]]:underline"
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
										<Tooltip.Root>
											<Tooltip.Trigger
												class="max-w-full rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium wrap-anywhere text-muted-foreground"
											>
												{badge}
											</Tooltip.Trigger>
											<Tooltip.Content role="tooltip"
												><p>{badgeDescription(badge)}</p></Tooltip.Content
											>
										</Tooltip.Root>
									{/each}
								</div>
							</div>
						</Table.Cell>
						<Table.Cell class="hidden md:table-cell">
							<div class="flex items-center gap-2 text-sm text-muted-foreground">
								{#if country}
									<CountryFlag
										country={country.iso2}
										class="h-3.5 w-5 shrink-0 rounded-[2px] object-cover"
									/>
									<span class="truncate" title={country.label}>{country.label}</span>
									<span class="sr-only">{row.country}</span>
								{:else}
									<Globe class="size-4" />{row.country || 'Unknown'}
								{/if}
							</div>
						</Table.Cell>
						<Table.Cell
							class="hidden text-right text-xs text-muted-foreground tabular-nums sm:table-cell"
						>
							{#if rank === 1}
								<span
									class="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300"
								>
									<Trophy class="size-3.5" />Leader
								</span>
							{:else if gap !== null}
								{gap === 0 ? 'Tied' : '−' + formatScore(gap)}
							{:else}
								<span aria-label="Gap unavailable">–</span>
							{/if}
						</Table.Cell>
						<Table.Cell class="pr-3 pl-0 text-right tabular-nums sm:pr-6">
							{#if row.score >= 100_000}
								<div
									class="text-[11px] font-bold tracking-tight sm:font-mono sm:text-xs lg:text-sm"
								>
									{formatScore(row.score)}<span class="max-lg:sr-only"> pts</span>
								</div>
							{:else}
								<div class="font-mono text-xs font-bold tracking-tight sm:text-sm">
									{formatScore(row.score)} pts
								</div>
							{/if}
							{#if gap !== null && rank > 1}
								<div class="text-[11px] text-muted-foreground sm:hidden">
									{gap === 0 ? 'Tied' : '−' + formatScore(gap)}<span class="sr-only">
										to first</span
									>
								</div>
							{/if}
						</Table.Cell>
					</Table.Row>
				{/each}
			{/if}
		</Table.Body>
	</Table.Root>
</div>
