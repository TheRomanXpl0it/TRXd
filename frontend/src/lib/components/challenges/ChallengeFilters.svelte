<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Search, X, Eye, EyeOff, LockKeyhole } from '@lucide/svelte';
	import CardIcon from './CardIcon.svelte';
	import type { ChallengeScope } from '$lib/utils/challenge-filter';
	import TagFilterPopover from './TagFilterPopover.svelte';
	import { uiStore } from '$lib/stores/ui.svelte';

	let {
		scope = $bindable<ChallengeScope>('all'),
		search = $bindable(''),
		filterTags = $bindable([]),
		showHidden = $bindable(true),
		canSeeHidden = false,
		allTags = []
	}: {
		scope?: ChallengeScope;
		search: string;
		filterTags: string[];
		showHidden?: boolean;
		canSeeHidden?: boolean;
		allTags: string[];
	} = $props();

	// The two staff controls are the board's only users of tooltips. Their
	// native titles and buttons remain usable if this optional chunk is late.
	let Tooltip = $state.raw<typeof import('$lib/components/ui/tooltip/index.js')>();
	let focused = $state(false);
	const plain = {
		'data-native-tip': '',
		onfocus: () => (focused = true),
		onblur: (event: FocusEvent) => {
			// Blur fires before the next button receives focus. Don't replace it mid-tab.
			const next = event.relatedTarget;
			focused = next instanceof Element && next.hasAttribute('data-native-tip');
		}
	};
	$effect(() => {
		if (!canSeeHidden) {
			focused = false;
			return;
		}
		if (Tooltip) return;
		void import('$lib/components/ui/tooltip/index.js').then(
			(module) => (Tooltip = module),
			() => {}
		);
	});

	const scopes = [
		{ value: 'all', label: 'All' },
		{ value: 'unsolved', label: 'Unsolved' },
		{ value: 'solved', label: 'Solved' },
		{ value: 'saved', label: 'Saved' }
	] as const;
	const hiddenLabel = $derived(showHidden ? 'Hide hidden challenges' : 'Show hidden challenges');
	const authorLabel = $derived(uiStore.showAuthorTags ? 'Hide author tags' : 'Show author tags');
	const hasTags = $derived(filterTags.length > 0);
	let searchInput = $state<HTMLInputElement | null>(null);

	function clearSearch() {
		search = '';
		searchInput?.focus();
	}

	export function clearFilters() {
		scope = 'all';
		showHidden = true;
		filterTags = [];
		clearSearch();
	}

	function focusSearch(event: KeyboardEvent) {
		if (
			event.key !== '/' ||
			event.defaultPrevented ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey ||
			event.isComposing
		)
			return;
		if (
			event.target instanceof HTMLElement &&
			(event.target.isContentEditable ||
				event.target.closest('input, textarea, select, [role="dialog"]'))
		)
			return;
		if (document.querySelector('[role="dialog"][data-state="open"]')) return;
		event.preventDefault();
		searchInput?.focus();
		searchInput?.select();
	}
</script>

{#snippet hiddenToggle(props: Record<string, unknown>)}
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

{#snippet authorToggle(props: Record<string, unknown>)}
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

<svelte:window onkeydown={focusSearch} />

<div class="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
	<div
		role="group"
		aria-label="Filter challenges"
		class="flex shrink-0 items-center gap-0.5 rounded-lg border bg-muted/60 p-1"
	>
		{#each scopes as option}
			<button
				type="button"
				aria-pressed={scope === option.value}
				class="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm sm:h-8 sm:px-4 sm:text-sm md:flex-none md:px-3 lg:px-4"
				onclick={() => (scope = option.value)}
			>
				{#if option.value === 'saved'}<CardIcon
						name="bookmark"
						class="size-3.5 max-[360px]:hidden"
					/>{/if}
				{option.label}
			</button>
		{/each}
	</div>
	<div class="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2">
		<div class="relative min-w-0 flex-1 md:max-w-sm">
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				bind:ref={searchInput}
				bind:value={search}
				placeholder="Search"
				class="h-9 w-full bg-card pl-9 text-sm md:h-10 md:pr-9 {search ? 'pr-9' : 'pr-3'}"
				aria-label="Search challenges"
				aria-keyshortcuts="/"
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
			{:else}
				<kbd
					aria-hidden="true"
					class="pointer-events-none absolute top-1/2 right-3 hidden size-5 -translate-y-1/2 place-items-center rounded border bg-muted/60 font-mono text-xs text-muted-foreground md:grid"
					>/</kbd
				>
			{/if}
		</div>
		<div class="flex items-center gap-1.5 md:gap-2">
			{#if canSeeHidden}
				{#if Tooltip && !focused}
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								{@render hiddenToggle(props)}
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content>{hiddenLabel}</Tooltip.Content>
					</Tooltip.Root>

					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								{@render authorToggle(props)}
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content>{authorLabel}</Tooltip.Content>
					</Tooltip.Root>
				{:else}
					{@render hiddenToggle(plain)}
					{@render authorToggle(plain)}
				{/if}
			{/if}

			<TagFilterPopover {filterTags} onChange={(tags) => (filterTags = tags)} {allTags} />
		</div>
	</div>
</div>

{#if hasTags}
	<div class="flex flex-wrap items-center gap-2">
		{#each filterTags as tag (tag)}
			<button
				type="button"
				class="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-md bg-teal-500/10 px-2.5 text-xs font-medium text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
				aria-label={`Remove tag ${tag}`}
				onclick={() => (filterTags = filterTags.filter((t) => t !== tag))}
			>
				<span class="truncate">{tag}</span><X class="size-3 shrink-0" />
			</button>
		{/each}
		<button
			type="button"
			class="min-h-7 px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
			onclick={clearFilters}
			aria-label="Clear all filters"
		>
			Clear all
		</button>
	</div>
{/if}
