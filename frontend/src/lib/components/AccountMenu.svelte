<script lang="ts">
	import { goto } from '$app/navigation';
	import { LayoutDashboard, LogOut, Settings, ShieldHalf, User } from '@lucide/svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import type { User as Account } from '$lib/types';

	let {
		user,
		userMode,
		staff,
		trigger,
		open = $bindable(),
		keyboardOpen
	}: {
		user: Account;
		userMode: boolean;
		staff: boolean;
		trigger: Snippet<[HTMLButtonAttributes]>;
		open: boolean;
		keyboardOpen: boolean;
	} = $props();
	// The initial keypress happened before Bits UI was mounted.
	let firstItem = $state<HTMLDivElement | null>(null);
	let firstOpen = true;

	function focusOnFirstOpen(event: Event) {
		if (!firstOpen) return;
		firstOpen = false;
		if (keyboardOpen && firstItem) {
			event.preventDefault();
			firstItem.focus();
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
		align="end"
		onOpenAutoFocus={focusOnFirstOpen}
		class="w-60 animate-in border-muted/50 p-2 shadow-2xl backdrop-blur-2xl duration-200 zoom-in-95 fade-in"
	>
		<div class="space-y-0.5">
			<DropdownMenu.Item
				bind:ref={firstItem}
				onclick={() => goto('/account')}
				class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
			>
				<User class="h-4.5 w-4.5 opacity-70" />
				<span>View profile</span>
			</DropdownMenu.Item>

			{#if !userMode && user.team_id}
				<DropdownMenu.Item
					onclick={() => goto('/team')}
					class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
				>
					<ShieldHalf class="h-4.5 w-4.5 opacity-70" />
					<span>View team</span>
				</DropdownMenu.Item>
			{/if}

			<DropdownMenu.Item
				onclick={() => goto('/settings/profile')}
				class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
			>
				<Settings class="h-4.5 w-4.5 opacity-70" />
				<span>Settings</span>
			</DropdownMenu.Item>

			{#if staff}
				<DropdownMenu.Item
					onclick={() => goto('/admin')}
					class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-semibold opacity-80 hover:opacity-100"
				>
					<LayoutDashboard class="h-4.5 w-4.5" />
					<span>Admin dashboard</span>
				</DropdownMenu.Item>
			{/if}
		</div>

		<DropdownMenu.Separator class="mx-1.5 my-1" />
		<DropdownMenu.Item
			onclick={() => goto('/signOut')}
			class="cursor-pointer gap-3 rounded-md px-3 py-2.5 text-sm font-bold text-destructive"
		>
			<LogOut class="h-4.5 w-4.5" />
			<span>Sign out</span>
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
