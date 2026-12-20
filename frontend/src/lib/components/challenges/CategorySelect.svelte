<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import { tick } from 'svelte';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { cn } from '$lib/utils.js';
	import { settingsControl } from '$lib/components/settings/styles';

	type Item = { value: string; label: string };

	let {
		items = [] as Item[],
		value = $bindable<string>(''),
		placeholder = 'Select a category...',
		searchPlaceholder = 'Search category...',
		groupLabel = 'categories',
		className = '',
		widthClass = 'w-[220px]',
		id = ''
	}: {
		items?: Item[];
		value?: string;
		placeholder?: string;
		searchPlaceholder?: string;
		groupLabel?: string;
		className?: string;
		widthClass?: string;
		id?: string;
	} = $props();

	let open = $state(false);
	let triggerRef = $state<HTMLButtonElement>(null!);
	let searchValue = $state('');

	const selectedLabel = $derived(items.find((item) => item.value === value)?.label);

	const query = $derived(searchValue.trim().toLowerCase());
	const filteredItems = $derived(
		query
			? items.filter(
					(item: Item) =>
						(item.label || '').toLowerCase().includes(query) ||
						(item.value || '').toLowerCase().includes(query)
				)
			: items
	);

	function closeAndFocusTrigger() {
		open = false;
		searchValue = '';
		tick().then(() => triggerRef?.focus());
	}

	function selectItem(item: Item) {
		value = item.value;
		closeAndFocusTrigger();
	}
</script>

<Popover.Root
	bind:open
	onOpenChange={(isOpen) => {
		if (!isOpen) searchValue = '';
	}}
>
	<Popover.Trigger bind:ref={triggerRef}>
		{#snippet child({ props })}
			<Button
				{...props}
				id={id || undefined}
				variant="outline"
				role="combobox"
				aria-expanded={open}
				class={cn(widthClass, 'cursor-pointer justify-between', className)}
			>
				<span class="truncate">{selectedLabel || placeholder}</span>
				<ChevronsUpDownIcon class="opacity-50" aria-hidden="true" />
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content class="w-(--bits-popover-anchor-width) rounded-lg p-0">
		<div class="p-2">
			<Input
				aria-label={searchPlaceholder}
				placeholder={searchPlaceholder}
				bind:value={searchValue}
				class="{settingsControl} h-9"
			/>
		</div>

		{#if filteredItems.length === 0}
			<div class="border-t py-6 text-center text-sm text-muted-foreground">No results.</div>
		{:else}
			<div
				role="listbox"
				aria-label={groupLabel}
				class="max-h-[300px] overflow-y-auto border-t p-1"
				data-command-group
				data-value={groupLabel}
			>
				{#each filteredItems as item (item.value)}
					<button
						type="button"
						role="option"
						aria-selected={value === item.value}
						class="relative flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none hover:bg-accent focus-visible:bg-accent aria-selected:bg-teal-500/10 aria-selected:text-teal-700 dark:aria-selected:text-teal-400"
						onclick={() => selectItem(item)}
					>
						<CheckIcon class={cn('h-4 w-4', value !== item.value && 'text-transparent')} />
						{item.label}
					</button>
				{/each}
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
