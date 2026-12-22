<script lang="ts" generics="T">
	import { onMount, type Snippet } from 'svelte';
	import { Clock3, ListFilter, Search, type UserRound } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { isAuthor } from '$lib/utils/roles';
	import type { AdminListState } from '$lib/utils/admin-list.svelte';
	import SettingsHeader from '$lib/components/settings/SettingsHeader.svelte';
	import SettingsPanel from '$lib/components/settings/SettingsPanel.svelte';
	import SettingsPreview from '$lib/components/settings/SettingsPreview.svelte';
	import AdminTable, { type AdminColumn } from './AdminTable.svelte';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';

	let {
		list,
		rowKey,
		layout,
		title,
		icon: Icon,
		section,
		sectionIcon,
		columns,
		search,
		disabled = false,
		controls,
		children
	}: {
		list: AdminListState<T>;
		rowKey: (row: T) => string | number;
		disabled?: boolean;
		layout: 'categories' | 'users' | 'teams' | 'instances' | 'submissions';
		title: string;
		icon: typeof UserRound;
		section: string;
		sectionIcon: typeof UserRound;
		columns: AdminColumn[];
		search?: { pending: boolean; rows: T[]; refresh: () => void };
		controls?: Snippet;
		children: Snippet<[T]>;
	} = $props();

	const id = $derived('admin-' + layout);
	const pending = $derived(search?.pending ?? list.loading);
	let searchPage = $state(1);
	const count = $derived(search?.rows.length ?? list.total);
	const paginated = $derived(list.perPage > 0 && count > list.perPage);
	const currentPage = $derived(
		search ? (paginated ? Math.min(searchPage, Math.ceil(count / list.perPage)) : 1) : list.page
	);
	const first = $derived((currentPage - 1) * list.perPage + 1);
	const rows = $derived(
		search && paginated
			? search.rows.slice(first - 1, first - 1 + list.perPage)
			: (search?.rows ?? list.rows)
	);
	const hasRows = $derived(rows.length > 0);
	const error = $derived(search ? '' : list.error);
	const singular = $derived(layout === 'categories' ? 'category' : layout.slice(0, -1));

	$effect(() => {
		if (!search?.rows.length) searchPage = 1;
	});

	async function changePage(page: number) {
		if (search) searchPage = page;
		else await list.load(page);
	}

	onMount(() => {
		if (isAuthor(authState.user?.role) && !(layout === 'teams' && authState.userMode)) {
			void list.load();
		}
	});
</script>

{#snippet pagination()}
	<TablePagination
		{count}
		perPage={list.perPage}
		{currentPage}
		tableId={id}
		onPageChange={changePage}
	/>
{/snippet}

<div class="mx-auto max-w-5xl space-y-4 sm:space-y-5">
	<SettingsHeader
		{title}
		{disabled}
		loading={pending}
		refresh={search?.refresh ?? (() => list.load())}
	/>

	{#if !error || list.updated}
		<SettingsPreview
			title={count.toLocaleString() + ' ' + (count === 1 ? singular : layout)}
			icon={Icon}
			loading={pending && !hasRows}
		>
			{#if search}
				<Search class="size-3.5" aria-hidden="true" /> Search results
			{:else if paginated}
				<ListFilter class="size-3.5" aria-hidden="true" />
				<span class="truncate tabular-nums">Showing {first} to {first + list.rows.length - 1}</span>
			{:else if list.updated}
				<Clock3 class="size-3.5" aria-hidden="true" />
				<span class="truncate tabular-nums">Updated {list.updated.toLocaleTimeString()}</span>
			{/if}
		</SettingsPreview>
	{/if}

	<SettingsPanel
		{id}
		title={section}
		icon={sectionIcon}
		actions={paginated ? pagination : undefined}
	>
		{@render controls?.()}
		{#if error}
			<ErrorMessage
				title="Error loading {layout}"
				message={error}
				onRetry={disabled ? undefined : () => list.retry()}
			/>
		{/if}
		{#if hasRows || pending || (!error && !search)}
			<AdminTable
				{layout}
				label={section}
				icon={Icon}
				{columns}
				{rows}
				{rowKey}
				loading={pending}
				{children}
			/>
		{/if}
	</SettingsPanel>
</div>
