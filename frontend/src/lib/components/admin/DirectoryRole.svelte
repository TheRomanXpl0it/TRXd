<script lang="ts">
	import { KeyRound, ShieldCheck, UserRound } from '@lucide/svelte';
	import * as Select from '$lib/components/ui/select';
	import { Spinner } from '$lib/components/ui/spinner';
	import type { User } from '$lib/types';

	let {
		name,
		role,
		unavailable,
		busy,
		onchange
	}: {
		name: string;
		role?: User['role'];
		unavailable: boolean;
		busy: boolean;
		onchange: (role: 'Player' | 'Author') => void;
	} = $props();

	// Each row needs its trigger, but only an open or closing menu needs a portal.
	let showing = $state(false);
	const selected = $derived(role === 'Admin' || role === 'Author' ? role : 'Player');
	const icons = { Player: UserRound, Author: KeyRound, Admin: ShieldCheck };
	const Icon = $derived(icons[selected]);

	function change(value: string) {
		if (!unavailable && !busy && value !== selected && (value === 'Player' || value === 'Author')) {
			onchange(value);
		}
	}
</script>

<Select.Root
	type="single"
	bind:value={() => selected, change}
	disabled={unavailable || busy}
	onOpenChange={(open) => {
		if (open) showing = true;
	}}
	onOpenChangeComplete={(open) => (showing = open)}
>
	<Select.Trigger
		aria-label="Role for {name}"
		title={unavailable ? 'Search by name or email to edit role' : undefined}
		class="w-29 max-w-full gap-1 rounded-lg bg-background/70 px-2.5 text-xs font-semibold focus-visible:border-teal-600 focus-visible:ring-teal-600/20 @max-sm/admin:px-2 dark:bg-black/25 dark:focus-visible:border-teal-400 dark:focus-visible:ring-teal-400/15"
	>
		{#if busy}
			<Spinner class="size-3.5" />
		{:else}
			<Icon
				class="size-3.5 text-teal-700 @max-xs/admin:hidden dark:text-teal-400"
				aria-hidden="true"
			/>
		{/if}
		{selected}
	</Select.Trigger>
	{#if showing}
		<Select.Content class="min-w-(--bits-select-anchor-width) rounded-lg p-1">
			{#each Object.entries(icons) as [value, RoleIcon]}
				{#if value !== 'Admin' || selected === 'Admin'}
					<Select.Item
						{value}
						disabled={value === 'Admin'}
						class="rounded-md py-2 text-xs font-semibold data-[selected]:bg-teal-500/10 data-[selected]:text-teal-700 dark:data-[selected]:text-teal-400"
					>
						<RoleIcon class="size-3.5" aria-hidden="true" />
						{value}
					</Select.Item>
				{/if}
			{/each}
		</Select.Content>
	{/if}
</Select.Root>
