<script lang="ts">
	import { showError } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { cn } from '$lib/utils.js';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import { Search } from '@lucide/svelte';
	import {
		getCountryItems,
		getCountryFlag,
		getCountryByIso3,
		filterCountries,
		type CountryItem
	} from '$lib/utils/countries';
	import { tick } from 'svelte';
	import CountryFlag from '$lib/components/ui/country-flag.svelte';

	let {
		value = $bindable(''),
		placeholder = 'No nationality',
		showName = false,
		id,
		className = ''
	}: {
		value?: string;
		placeholder?: string;
		showName?: boolean;
		id?: string;
		className?: string;
	} = $props();

	const listId = $props.id();
	const countryItems = $derived([
		{ value: '', label: 'No nationality', iso2: '' },
		...getCountryItems()
	]);
	let countrySearch = $state('');
	let open = $state(false);
	let triggerRef = $state<HTMLElement | null>(null);
	let searchRef = $state<HTMLInputElement | null>(null);
	let list = $state<HTMLDivElement>(null!);
	let highlighted = $state(-1);
	let topInset = $state(8);

	const filteredCountries = $derived(filterCountries(countryItems, countrySearch.trim()));
	const selectedCountry = $derived(getCountryByIso3(value));

	// Keep the same button and focus while the positioning and focus trap code loads.
	// Hover, keyboard focus and touch-down can all get a head start on the first click.
	let Popover = $state.raw<typeof import('./popover')>();
	let preparing = false;
	let pending = $state(false);

	function expand() {
		// Keep the search caret below the sticky navigation, including in landscape.
		topInset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 8;
		triggerRef?.focus({ preventScroll: true });
		open = true;
	}

	async function prepare() {
		if (Popover || preparing) return;
		preparing = true;
		try {
			Popover = await import('./popover');
			if (pending && triggerRef?.isConnected && !triggerRef.matches(':disabled')) expand();
		} catch {
			if (pending && triggerRef?.isConnected)
				showError(null, 'Could not load countries. Check your connection and reload the page.');
		} finally {
			preparing = false;
			pending = false;
		}
	}

	function toggle() {
		if (open) {
			open = false;
			resetSearch();
		} else if (Popover) {
			expand();
		} else {
			pending = !pending;
			if (pending) {
				triggerRef?.focus({ preventScroll: true });
				void prepare();
			}
		}
	}

	function resetSearch() {
		countrySearch = '';
		highlighted = -1;
	}

	function selectItem(item: CountryItem) {
		value = item.value;
		open = false;
		resetSearch();
		tick().then(() => triggerRef?.focus({ preventScroll: true }));
	}

	function onSearchKey(event: KeyboardEvent) {
		if (event.isComposing || !filteredCountries.length) return;
		if (event.key === 'Enter') {
			event.preventDefault();
			const query = countrySearch.trim().toLowerCase();
			if (highlighted < 0 && !query) return;
			const match =
				filteredCountries[highlighted] ??
				filteredCountries.find(
					(item) =>
						filteredCountries.length === 1 ||
						item.label.toLowerCase() === query ||
						item.value.toLowerCase() === query
				);
			if (match) selectItem(match);
			return;
		}
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		const count = filteredCountries.length;
		if (event.key === 'ArrowDown') highlighted = (highlighted + 1) % count;
		else highlighted = highlighted <= 0 ? count - 1 : highlighted - 1;

		// Scroll only the options. Scrolling the document would move the anchor too.
		// Layout offsets stay stable while the popover scales into view.
		const option = list.children[highlighted] as HTMLElement;
		const bottom = option.offsetTop + option.offsetHeight;
		if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
		else if (bottom > list.scrollTop + list.clientHeight)
			list.scrollTop = bottom - list.clientHeight;
	}
</script>

<Button
	bind:ref={triggerRef}
	variant="outline"
	role="combobox"
	data-popover-trigger=""
	data-slot="popover-trigger"
	data-state={open ? 'open' : 'closed'}
	aria-haspopup="listbox"
	aria-expanded={open}
	aria-controls={open ? listId : undefined}
	aria-busy={pending || undefined}
	{id}
	class={cn('w-full justify-between font-normal', className)}
	onpointerenter={prepare}
	onpointerdown={prepare}
	onfocus={prepare}
	onblur={() => (pending = false)}
	onclick={(event) => {
		if (event.button === 0) toggle();
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') pending = false;
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		toggle();
	}}
>
	{#if selectedCountry}
		<span class="flex min-w-0 items-center gap-2">
			<CountryFlag
				country={selectedCountry.iso2}
				width={24}
				height={16}
				class="h-4 w-6 shrink-0 rounded-[2px] object-cover"
			/>
			<span class="truncate">{showName ? selectedCountry.label : value.toUpperCase()}</span>
		</span>
	{:else}
		<span class="text-muted-foreground">{placeholder}</span>
	{/if}
	<ChevronsUpDownIcon class="ml-2 h-4 w-4 shrink-0 opacity-50" />
</Button>

{#if Popover}
	<Popover.Root
		bind:open
		onOpenChange={(isOpen) => {
			if (!isOpen) resetSearch();
		}}
	>
		<Popover.Content
			customAnchor={triggerRef}
			align="start"
			collisionPadding={{ top: topInset, left: 8, right: 8, bottom: 8 }}
			onOpenAutoFocus={(event) => {
				// Focusing before the popover measures its height can scroll the trigger off screen.
				event.preventDefault();
				searchRef?.focus({ preventScroll: true });
			}}
			class="flex h-[min(21rem,var(--bits-popover-content-available-height))] w-[max(16rem,var(--bits-popover-anchor-width))] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-lg p-0"
		>
			<div class="flex shrink-0 items-center gap-2 border-b px-3 py-2">
				<Search class="size-4 text-muted-foreground" aria-hidden="true" />
				<Input
					aria-label="Search countries"
					aria-autocomplete="list"
					aria-controls={listId}
					aria-activedescendant={highlighted < 0 ? undefined : listId + '-' + highlighted}
					placeholder="Search countries..."
					autocomplete="off"
					bind:ref={searchRef}
					bind:value={countrySearch}
					oninput={() => {
						highlighted = -1;
						list.scrollTop = 0;
					}}
					onkeydown={onSearchKey}
					class="h-8 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
				/>
			</div>
			<div
				id={listId}
				bind:this={list}
				role="listbox"
				aria-label="Countries"
				class="relative min-h-0 overflow-y-auto overscroll-contain p-1"
			>
				<!-- Keep every option in the listbox. Reserve the text-sm line and py-2
				     padding even when the browser skips an offscreen row's contents. -->
				<!-- Filtering keeps the original country objects. Only their positions change. -->
				{#each filteredCountries as item, index (item)}
					{@const flag = item.iso2 && getCountryFlag(item.iso2)}
					<button
						id={listId + '-' + index}
						type="button"
						role="option"
						tabindex="-1"
						aria-selected={value === item.value}
						data-highlighted={highlighted === index || undefined}
						class="flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm outline-none select-none [content-visibility:auto] hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-highlighted:bg-accent"
						onclick={() => selectItem(item)}
					>
						{#if flag}
							<img
								src={flag}
								loading="lazy"
								decoding="async"
								alt={item.iso2 + ' flag'}
								width="20"
								height="14"
								class="h-3.5 w-5 shrink-0 rounded-[2px] object-cover shadow-sm"
							/>
						{:else if item.iso2}
							<div class="h-3.5 w-5 shrink-0 rounded-[2px] bg-muted object-cover shadow-sm"></div>
						{/if}
						<span class="min-w-0 flex-1 truncate {item.value ? '' : 'text-muted-foreground'}"
							>{item.label}</span
						>
						{#if value === item.value}
							<CheckIcon
								class="size-4 shrink-0 text-teal-700 dark:text-teal-400"
								aria-hidden="true"
							/>
						{/if}
						<span class="text-xs text-muted-foreground">{item.value}</span>
					</button>
				{/each}
			</div>
			{#if !filteredCountries.length}
				<p
					role="status"
					class="grid flex-1 place-items-center px-3 text-center text-sm text-muted-foreground"
				>
					No countries found
				</p>
			{/if}
		</Popover.Content>
	</Popover.Root>
{/if}
