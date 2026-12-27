<script lang="ts">
	import { goto } from '$app/navigation';
	import type { Snippet } from 'svelte';
	import type { ButtonProps } from '$lib/components/ui/button';
	import type { adminNavigation } from '$lib/utils/admin-navigation';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';

	let {
		trigger,
		keyboardOpen,
		sections,
		current,
		selected,
		heading
	}: {
		trigger: Snippet<[ButtonProps]>;
		keyboardOpen: boolean;
		sections: ReturnType<typeof adminNavigation>['sections'];
		current: string;
		selected: string;
		heading: string;
	} = $props();

	let open = $state(true);
	let content = $state<HTMLDivElement | null>(null);
	let firstOpen = true;

	// Bits UI did not see the keypress that triggered its download.
	function focusFirst(event: Event) {
		if (!firstOpen) return;
		firstOpen = false;
		if (!keyboardOpen) return;
		const first = content?.querySelector<HTMLElement>('[role="menuitem"]');
		if (first) {
			event.preventDefault();
			first.focus({ preventScroll: true });
		}
	}
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			{@render trigger(props)}
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content
		bind:ref={content}
		onOpenAutoFocus={focusFirst}
		class="max-h-(--bits-dropdown-menu-content-available-height) rounded-xl p-2"
		align="start"
		aria-label="Admin navigation"
	>
		{#each sections as section, index (section.title)}
			{#if index}<DropdownMenu.Separator />{/if}
			<DropdownMenu.Group>
				<DropdownMenu.GroupHeading class="{heading} py-1.5">
					{section.title}
				</DropdownMenu.GroupHeading>
				{#each section.items as item (item.href)}
					<DropdownMenu.Item
						onSelect={() => goto(item.href)}
						aria-current={item.href === current ? 'page' : undefined}
						class="min-h-10 cursor-pointer gap-2.5 rounded-lg px-3 font-medium {item.href ===
						current
							? selected
							: ''}"
					>
						<item.icon aria-hidden="true" />
						{item.title}
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Group>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
