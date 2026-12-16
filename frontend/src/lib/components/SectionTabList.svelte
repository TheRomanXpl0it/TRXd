<script lang="ts">
	import { Tabs } from 'bits-ui';
	import type { LucideIcon } from '@lucide/svelte';

	let {
		label,
		tabs
	}: {
		label: string;
		tabs: { id: string; label: string; icon: LucideIcon }[];
	} = $props();
</script>

<Tabs.List
	aria-label={label}
	class="flex h-10 items-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground"
>
	{#each tabs as tab}
		<Tabs.Trigger
			value={tab.id}
			class="flex h-full items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm sm:px-6"
		>
			<tab.icon class="size-4" />
			{tab.label}
		</Tabs.Trigger>
	{/each}
</Tabs.List>
