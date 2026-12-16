<script lang="ts">
	import { mergeProps } from 'bits-ui';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Tag } from '@lucide/svelte';

	let {
		filterTags,
		onChange,
		allTags = []
	}: {
		filterTags: string[];
		onChange: (tags: string[]) => void;
		allTags: string[];
	} = $props();

	let open = $state(false);
	let tagSearch = $state('');

	const query = $derived(tagSearch.trim().toLowerCase());
	const filteredTags = $derived(
		query ? allTags.filter((t) => t.toLowerCase().includes(query)) : allTags
	);

	function toggleTag(value: string) {
		onChange(
			filterTags.includes(value) ? filterTags.filter((t) => t !== value) : [...filterTags, value]
		);
	}
</script>

<Popover.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (!isOpen) tagSearch = '';
	}}
>
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props: tooltipProps })}
				<Popover.Trigger>
					{#snippet child({ props: popoverProps })}
						<Button
							{...mergeProps(tooltipProps, popoverProps)}
							variant={filterTags.length > 0 ? 'secondary' : 'outline'}
							size="icon"
							class="relative size-9 shrink-0 md:size-10"
							aria-label={filterTags.length
								? `Filter by tags (${filterTags.length} selected)`
								: 'Filter by tags'}
							title="Filter by tags"
							data-testid="filter-by-tags"
						>
							<Tag class="size-4 shrink-0" aria-hidden="true" />
							{#if filterTags.length}
								<span
									aria-hidden="true"
									class="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground"
								>
									{filterTags.length}
								</span>
							{/if}
						</Button>
					{/snippet}
				</Popover.Trigger>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Filter by tags</Tooltip.Content>
	</Tooltip.Root>
	<Popover.Content class="w-[260px] p-1" align="end">
		<div class="px-2 py-1.5">
			<Input
				bind:value={tagSearch}
				aria-label="Search tags"
				placeholder="Search tags..."
				class="h-8"
			/>
		</div>
		{#if filteredTags.length === 0}
			<div class="py-6 text-center text-sm text-muted-foreground">No tags found.</div>
		{:else}
			<div class="max-h-[300px] overflow-y-auto px-1">
				{#each filteredTags as item (item)}
					<label
						class="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-sm select-none hover:bg-accent hover:text-accent-foreground"
					>
						<Checkbox
							checked={filterTags.includes(item)}
							aria-label="Filter by {item}"
							onCheckedChange={() => toggleTag(item)}
						/>
						<span class="wrap-anywhere">{item}</span>
					</label>
				{/each}
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
