<script lang="ts">
	import * as Table from '$lib/components/ui/table/index.js';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import * as Card from '$lib/components/ui/card/index.js';
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import EmptyState from '$lib/components/ui/empty-state.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import { flag } from '$lib/components/ui/country-flag.svelte';
	import { getCountryByIso3, getCountryFlag } from '$lib/utils/countries';
	import { Globe } from '@lucide/svelte';

	let {
		rows = [],
		loading = false,
		error = null,
		errorTitle,
		onRetry,
		entityLabel,
		hrefPrefix,
		canView,
		showRole = false,
		emptyIcon,
		emptyTitle,
		emptyDescription,
		count = 0,
		perPage = 20,
		currentPage = 1
	}: {
		rows: any[];
		loading: boolean;
		error: string | null;
		errorTitle: string;
		onRetry?: () => void;
		entityLabel: string;
		hrefPrefix: string;
		canView?: (row: { id: number; role?: string }) => boolean;
		showRole?: boolean;
		emptyIcon: any;
		emptyTitle: string;
		emptyDescription: string;
		count: number;
		perPage: number;
		currentPage: number;
	} = $props();

	function getRoleBadgeVariant(role: string): string {
		const r = role?.toLowerCase() || 'player';
		if (r === 'admin') {
			return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800';
		}
		if (r === 'author') {
			return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800';
		}
		if (r === 'spectator') {
			return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700';
		}
		return 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 border-blue-200 dark:border-blue-800';
	}
</script>

<div class="mx-auto max-w-5xl space-y-4 py-2 sm:space-y-6 sm:py-6">
	{#if error}
		<ErrorMessage title={errorTitle} message={error} {onRetry} />
	{/if}
	{#if !error || rows.length}
		<Card.Root
			id="directory-table"
			class="content-reveal overflow-hidden border-border/60 py-3 shadow-sm sm:py-5"
		>
			<Card.Content class="p-0">
				<div class="relative mx-2 overflow-auto sm:mx-4 md:mx-6">
					<Table.Root
						class="max-md:block md:table-fixed"
						tabindex={-1}
						aria-label="{entityLabel} directory"
						aria-busy={loading}
					>
						<Table.Header class="bg-transparent max-md:block [&_tr]:border-b-0">
							<Table.Row
								class="hover:bg-transparent max-md:flex max-md:items-center max-md:justify-between max-md:[&>th]:h-auto max-md:[&>th]:py-2"
							>
								<Table.Head
									class="bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground uppercase md:w-2/5"
								>
									{entityLabel}
								</Table.Head>
								<Table.Head
									class="bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground uppercase max-md:sr-only md:w-1/4"
								>
									Country
								</Table.Head>
								{#if showRole}
									<Table.Head
										class="bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground uppercase max-md:sr-only"
									>
										Role
									</Table.Head>
								{/if}
								<Table.Head
									class="bg-transparent text-right text-[10px] font-bold tracking-wider text-muted-foreground uppercase"
								>
									Score
								</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body class="max-md:block">
							{#if loading && !rows.length}
								<LoadingRows
									label={`Loading ${entityLabel.toLowerCase()}s`}
									layout="directory"
									columns={showRole
										? ['avatar', 'text', 'badge', 'number']
										: ['avatar', 'text', 'number']}
									height="h-14"
									rows={4}
								/>
							{:else if rows.length === 0}
								<Table.Row class="hover:bg-transparent max-md:block">
									<Table.Cell
										colspan={showRole ? 4 : 3}
										class="h-56 py-0 text-center whitespace-normal max-md:flex max-md:h-auto max-md:min-h-64 max-md:items-center max-md:justify-center"
									>
										<EmptyState
											icon={emptyIcon}
											title={emptyTitle}
											description={emptyDescription}
										/>
									</Table.Cell>
								</Table.Row>
							{:else}
								{#each rows as row (row.id)}
									{@const linked = !canView || canView(row)}
									<tr
										data-slot="table-row"
										class={Table.rowClass(
											'hover:bg-muted/50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:py-3 md:border-b-0'
										)}
									>
										<td data-slot="table-cell" class={Table.cellClass('min-w-0 py-0 md:py-3')}>
											<svelte:element
												this={linked ? 'a' : 'span'}
												href={linked ? `${hrefPrefix}${row.id}` : undefined}
												class="flex min-w-0 items-center gap-2 decoration-primary/50 underline-offset-4 md:gap-3 {linked
													? 'hover:underline'
													: ''}"
											>
												<div
													class="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-border"
												>
													<GeneratedAvatar seed={row.name} size={32} class="h-full w-full" />
												</div>
												<span
													class="min-w-0 font-semibold wrap-anywhere whitespace-normal text-foreground"
													title={row.name}
												>
													{row.name}
												</span>
											</svelte:element>
										</td>

										<td
											data-slot="table-cell"
											class={Table.cellClass(
												'min-w-0 whitespace-normal text-muted-foreground max-md:col-start-1 max-md:row-start-2 max-md:py-0 max-md:pl-12 max-md:text-xs'
											)}
										>
											{#if row.country}
												{@const country = getCountryByIso3(row.country)}
												<div class="flex items-center gap-2">
													<div
														class="relative flex h-3.5 w-5 shrink-0 items-center justify-center overflow-hidden rounded border bg-background shadow-sm md:h-6 md:w-8"
													>
														{#if country?.iso2}
															{@render flag(
																country.iso2,
																getCountryFlag(country.iso2),
																'h-full w-full object-cover',
																32,
																32
															)}
														{:else}
															<Globe class="h-4 w-4 text-muted-foreground" />
														{/if}
													</div>
													<span class="font-medium wrap-anywhere md:text-foreground">
														{country?.label ?? row.country}
													</span>
												</div>
											{:else}
												<span class="text-muted-foreground italic">Not specified</span>
											{/if}
										</td>

										{#if showRole}
											<td
												data-slot="table-cell"
												class={Table.cellClass(
													'max-md:col-start-2 max-md:row-start-2 max-md:py-0 max-md:text-right'
												)}
											>
												<span
													class={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getRoleBadgeVariant(row.role)}`}
												>
													{row.role ?? 'Player'}
												</span>
											</td>
										{/if}

										<td
											data-slot="table-cell"
											class={Table.cellClass(
												'text-right max-md:col-start-2 max-md:row-start-1 max-md:py-0'
											)}
										>
											<div
												class="font-mono text-xs leading-none font-semibold tracking-tight tabular-nums sm:text-sm"
											>
												{row.score?.toLocaleString() ?? 0} pts
											</div>
										</td>
									</tr>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Content>
		</Card.Root>

		<TablePagination {count} {perPage} {currentPage} tableId="directory-table" waiting={loading} />
	{/if}
</div>
