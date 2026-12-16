<script lang="ts">
	import * as Pagination from '$lib/components/ui/pagination';
	import { page } from '$app/stores';
	import { goToPage, scrollToTable } from '$lib/utils/pagination';

	let {
		count,
		perPage,
		currentPage,
		tableId,
		onPageChange
	}: {
		count: number;
		perPage: number;
		currentPage: number;
		tableId: string;
		onPageChange?: (next: number) => Promise<void>;
	} = $props();

	const totalPages = $derived(Math.ceil(count / perPage));

	async function changePage(next: number) {
		if (!onPageChange) return goToPage($page.url, next, tableId);
		await onPageChange(next);
		scrollToTable(tableId);
	}
</script>

{#if totalPages > 1}
	<Pagination.Root
		{count}
		{perPage}
		page={currentPage}
		onPageChange={changePage}
		siblingCount={1}
		class="py-2"
	>
		{#snippet children({ pages, currentPage: selected })}
			<Pagination.Content class="gap-1 sm:gap-2">
				<Pagination.Item>
					<Pagination.PrevButton class="size-9" />
				</Pagination.Item>
				<Pagination.Item class="px-4 text-sm text-muted-foreground tabular-nums sm:hidden">
					Page {selected} of {totalPages}
				</Pagination.Item>
				{#each pages as item (item.key)}
					<Pagination.Item class="hidden sm:block">
						{#if item.type === 'ellipsis'}
							<Pagination.Ellipsis />
						{:else}
							<Pagination.Link
								page={item}
								aria-label="Page {item.value}"
								isActive={selected === item.value}
								class="h-9 w-auto min-w-9 px-2 tabular-nums data-[selected]:bg-foreground data-[selected]:text-background"
							/>
						{/if}
					</Pagination.Item>
				{/each}
				<Pagination.Item>
					<Pagination.NextButton class="size-9" />
				</Pagination.Item>
			</Pagination.Content>
		{/snippet}
	</Pagination.Root>
{/if}
