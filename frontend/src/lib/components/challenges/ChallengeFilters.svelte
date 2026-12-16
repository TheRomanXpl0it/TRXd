<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { Search, X, Eye, EyeOff, LockKeyhole } from '@lucide/svelte';
	import TagFilterPopover from './TagFilterPopover.svelte';
	import { uiStore } from '$lib/stores/ui.svelte';

	let {
		search = $bindable(''),
		filterTags = $bindable([]),
		showHidden = $bindable(true),
		canSeeHidden = false,
		allTags = []
	}: {
		search: string;
		filterTags: string[];
		showHidden?: boolean;
		canSeeHidden?: boolean;
		allTags: string[];
	} = $props();

	const hiddenLabel = $derived(showHidden ? 'Hide hidden challenges' : 'Show hidden challenges');
	const authorLabel = $derived(uiStore.showAuthorTags ? 'Hide author tags' : 'Show author tags');
	const hasTags = $derived(filterTags.length > 0);
	let searchInput = $state<HTMLInputElement | null>(null);

	function clearSearch() {
		search = '';
		searchInput?.focus();
	}

	function clearFilters() {
		filterTags = [];
		clearSearch();
	}
</script>

<div class="flex w-full flex-wrap items-center justify-end gap-2 md:gap-3">
	<div class="relative min-w-36 flex-1">
		<Search
			class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			bind:ref={searchInput}
			bind:value={search}
			placeholder="Search..."
			class="h-9 w-full pl-9 md:h-10 {search ? 'pr-9' : 'pr-3'}"
			aria-label="Search challenges"
			onkeydown={(event) => {
				if (event.key === 'Escape') clearSearch();
			}}
		/>
		{#if search}
			<button
				type="button"
				onclick={clearSearch}
				class="absolute top-1/2 right-0 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
				aria-label="Clear search"
			>
				<X class="size-4" />
			</button>
		{/if}
	</div>
	<div class="flex items-center gap-1.5 md:gap-2">
		{#if canSeeHidden}
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant={showHidden ? 'outline' : 'secondary'}
							size="icon"
							class="size-9 md:size-10"
							onclick={() => (showHidden = !showHidden)}
							aria-label={hiddenLabel}
							title={hiddenLabel}
							data-testid="toggle-hidden-challenges"
						>
							{#if showHidden}
								<Eye />
							{:else}
								<EyeOff class="text-muted-foreground" />
							{/if}
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content>{hiddenLabel}</Tooltip.Content>
			</Tooltip.Root>

			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant={uiStore.showAuthorTags ? 'outline' : 'secondary'}
							size="icon"
							class="size-9 md:size-10"
							onclick={() => uiStore.toggleAuthorTags()}
							aria-label={authorLabel}
							title={authorLabel}
							data-testid="toggle-author-tags"
						>
							<LockKeyhole class={uiStore.showAuthorTags ? '' : 'text-muted-foreground'} />
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content>{authorLabel}</Tooltip.Content>
			</Tooltip.Root>
		{/if}

		<TagFilterPopover {filterTags} onChange={(tags) => (filterTags = tags)} {allTags} />

		{#if hasTags}
			<Button
				variant="ghost"
				size="icon"
				class="size-9 md:size-10"
				onclick={clearFilters}
				aria-label="Clear all filters"
				title="Clear all filters"
			>
				<X />
			</Button>
		{/if}
	</div>
</div>
