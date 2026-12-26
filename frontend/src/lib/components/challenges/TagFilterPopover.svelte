<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import { checkboxClass } from '$lib/components/ui/checkbox-style';
	import { Check, Tag } from '@lucide/svelte';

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

	// Match the checkbox keyboard controls without creating a form field per tag.
	function handleKey(event: KeyboardEvent, tag: string) {
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (event.key === ' ') toggleTag(tag);
	}
</script>

<Popover.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (!isOpen) tagSearch = '';
	}}
>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				size="icon"
				class="size-9 shrink-0 sm:w-auto sm:gap-2 sm:px-3 md:h-10 {filterTags.length
					? 'border-teal-500/60 text-teal-700 dark:text-teal-300'
					: ''}"
				aria-label={filterTags.length
					? `Filter by tags (${filterTags.length} selected)`
					: 'Filter by tags'}
				title="Filter by tags"
				data-testid="filter-by-tags"
			>
				<Tag class="size-4 shrink-0" aria-hidden="true" />
				<span class="hidden sm:inline">Tags</span>
			</Button>
		{/snippet}
	</Popover.Trigger>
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
					{@const checked = filterTags.includes(item)}
					<label
						class="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-sm select-none hover:bg-accent hover:text-accent-foreground"
					>
						<button
							type="button"
							role="checkbox"
							data-slot="checkbox"
							data-state={checked ? 'checked' : 'unchecked'}
							class={checkboxClass}
							aria-checked={checked}
							aria-label="Filter by {item}"
							onkeydown={(event) => handleKey(event, item)}
							onclick={(event) => {
								event.preventDefault();
								toggleTag(item);
							}}
						>
							<span data-slot="checkbox-indicator" class="text-current transition-none">
								{#if checked}<Check class="size-3.5" />{/if}
							</span>
						</button>
						<span class="wrap-anywhere">{item}</span>
					</label>
				{/each}
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
