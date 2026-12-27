<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import * as Pagination from '$lib/components/ui/pagination';
	import { page } from '$app/stores';
	import { goToPage, scrollToTable } from '$lib/utils/pagination';

	let {
		count,
		perPage,
		currentPage,
		tableId,
		waiting = false,
		onPageChange
	}: {
		count: number;
		perPage: number;
		currentPage: number;
		tableId: string;
		waiting?: boolean;
		onPageChange?: (next: number) => Promise<void>;
	} = $props();

	// Match the sm breakpoint. Keep both arrows mounted when the width
	// changes so paging and keyboard focus stay with the same controls.
	const compact = new MediaQuery('(width < 40rem)');
	const totalPages = $derived(Math.ceil(count / perPage));
	let keyboard = false;
	let pendingFocus = $state.raw<{ page: number; trigger: Element }>();

	async function changePage(next: number) {
		const trigger = keyboard && document.activeElement;
		pendingFocus = undefined;
		if (onPageChange) await onPageChange(next);
		else if (!(await goToPage($page.url, next))) return;
		if (trigger) pendingFocus = { page: next, trigger };
		else scrollToTable(tableId);
	}

	// Public pages can keep the old rows after navigation. Wait for the new
	// rows, but leave focus alone if the user moved on during the request.
	$effect(() => {
		if (!pendingFocus || waiting) return;
		const { page, trigger } = pendingFocus;
		pendingFocus = undefined;
		if (currentPage !== page) return;
		const active = document.activeElement;
		// At the first or last page the arrow can become disabled and lose focus.
		if (active === trigger || active === document.body) scrollToTable(tableId, true);
	});
</script>

{#if totalPages > 1}
	<Pagination.Root
		{count}
		{perPage}
		page={currentPage}
		onPageChange={changePage}
		onkeydowncapture={() => (keyboard = true)}
		onclickcapture={(event) => (keyboard = event.detail === 0)}
		siblingCount={1}
		class="py-2"
	>
		{#snippet children({ pages, currentPage: selected })}
			<span class="sr-only" role="status">
				{#if !waiting}Results loaded for page {currentPage}.{/if}
			</span>
			<Pagination.Content class="gap-1 sm:gap-2">
				<Pagination.Item>
					<Pagination.PrevButton class="size-9" />
				</Pagination.Item>
				{#if compact.current}
					<Pagination.Item class="px-4 text-sm text-muted-foreground tabular-nums sm:hidden">
						Page {selected} of {totalPages}
					</Pagination.Item>
				{:else}
					{#each pages as item (item.key)}
						<Pagination.Item class="hidden sm:block">
							{#if item.type === 'ellipsis'}
								<Pagination.Ellipsis />
							{:else}
								<Pagination.Link
									page={item}
									aria-label="Page {item.value}"
									isActive={selected === item.value}
									class="h-9 w-auto min-w-9 px-2 tabular-nums"
								/>
							{/if}
						</Pagination.Item>
					{/each}
				{/if}
				<Pagination.Item>
					<Pagination.NextButton class="size-9" />
				</Pagination.Item>
			</Pagination.Content>
		{/snippet}
	</Pagination.Root>
{/if}
