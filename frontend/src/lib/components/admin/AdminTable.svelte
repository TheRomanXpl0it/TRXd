<script lang="ts" module>
	import type { ComponentProps } from 'svelte';
	import LoadingRows from '$lib/components/LoadingRows.svelte';

	export type AdminColumn = {
		label: string;
		width?: string;
		skeleton?: ComponentProps<typeof LoadingRows>['columns'][number];
		hideLabel?: boolean;
	};
</script>

<script lang="ts" generics="T">
	import type { ViewportItem } from '$lib/utils/viewport.svelte';
	import type { Snippet } from 'svelte';
	import type { UserRound } from '@lucide/svelte';
	import * as Table from '$lib/components/ui/table';
	import { cn } from '$lib/utils.js';

	let {
		layout,
		label,
		icon: Icon,
		columns,
		rows,
		rowKey,
		rowId,
		rowClass,
		createItem,
		loading,
		children
	}: {
		layout: 'users' | 'teams' | 'instances' | 'submissions' | 'categories' | 'challenges';
		label: string;
		icon: typeof UserRound;
		columns: AdminColumn[];
		rows: T[];
		rowKey: (row: T) => string | number;
		rowId?: (row: T) => string;
		rowClass?: (row: T) => string;
		loading: boolean;
		createItem?: () => ViewportItem;
		children: Snippet<[T, ViewportItem?]>;
	} = $props();

	const compact = $derived(layout === 'categories');
	const directory = $derived(layout === 'teams' || layout === 'users');
	const emptyHeight = $derived(
		directory
			? 'h-39 @max-3xl/admin:h-46'
			: layout === 'instances'
				? 'h-36 @max-3xl/admin:h-60'
				: layout === 'submissions'
					? 'h-36 @max-3xl/admin:h-64'
					: 'h-36'
	);
	const mobileColumns = $derived(
		layout === 'submissions'
			? '@max-3xl/admin:grid-cols-[minmax(0,1fr)_auto_auto]'
			: layout === 'challenges'
				? '@max-3xl/admin:grid-cols-[2rem_repeat(2,minmax(0,1fr))_auto]'
				: '@max-3xl/admin:grid-cols-[minmax(0,1fr)_auto]'
	);
	const baseRowClass = $derived(
		Table.rowClass(
			cn(
				'hover:bg-teal-500/5',
				!compact && [
					'@max-3xl/admin:grid @max-3xl/admin:items-center @max-3xl/admin:gap-x-1 @max-3xl/admin:gap-y-2 @max-3xl/admin:py-3 @max-3xl/admin:[&>td]:p-0 @3xl/admin:[&>td]:py-3',
					mobileColumns
				]
			)
		)
	);
</script>

<Table.Root
	class={compact ? 'table-fixed' : '@max-3xl/admin:block @3xl/admin:table-fixed'}
	tabindex={layout === 'challenges' ? undefined : -1}
	aria-label={label}
	aria-busy={loading}
>
	<Table.Header class={compact ? '' : '@max-3xl/admin:sr-only'}>
		<Table.Row class="hover:bg-transparent">
			{#each columns as column (column.label)}
				<th
					scope="col"
					data-slot="table-head"
					class={Table.headClass([
						'text-xs font-semibold text-muted-foreground last:text-right',
						column.width
					])}
				>
					<span class={column.hideLabel ? 'sr-only' : undefined}>{column.label}</span>
				</th>
			{/each}
		</Table.Row>
	</Table.Header>
	<Table.Body class={compact ? '' : '@max-3xl/admin:block @max-3xl/admin:divide-y'}>
		{#if loading && !rows.length}
			<LoadingRows
				label="Loading {layout}"
				layout={layout === 'categories' ? 'plain' : layout}
				columns={columns.map(({ skeleton }) => skeleton ?? 'text')}
				height={directory ? 'h-13' : 'h-12'}
			/>
		{:else if !rows.length}
			<Table.Row class="hover:bg-transparent {compact ? '' : '@max-3xl/admin:block'}">
				<Table.Cell
					colspan={columns.length}
					class="text-center whitespace-normal text-muted-foreground {compact
						? ''
						: '@max-3xl/admin:flex @max-3xl/admin:items-center @max-3xl/admin:justify-center'} {emptyHeight}"
				>
					<div role="status" class="space-y-2">
						<Icon class="mx-auto size-7 text-teal-700 dark:text-teal-400" aria-hidden="true" />
						<p>{layout === 'instances' ? 'No active instances found.' : `No ${layout} found.`}</p>
					</div>
				</Table.Cell>
			</Table.Row>
		{:else}
			{#each rows as row (rowKey(row))}
				{@const item = createItem?.()}
				<tr
					{@attach item?.observe}
					data-slot="table-row"
					id={rowId?.(row)}
					class={rowClass ? cn(baseRowClass, rowClass(row)) : baseRowClass}
				>
					{@render children(row, item)}
				</tr>
			{/each}
		{/if}
	</Table.Body>
</Table.Root>
