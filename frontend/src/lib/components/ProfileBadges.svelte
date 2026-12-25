<script lang="ts">
	import { Medal } from '@lucide/svelte';
	import * as Popover from '$lib/components/ui/popover';
	import type { Badge } from '$lib/types';
	import { badgeDescription } from '$lib/utils/profile';

	let { badges, shared }: { badges: Badge[]; shared: boolean } = $props();
	const label = $derived(shared ? 'Team badges' : 'Badges');
</script>

<Popover.Root>
	<Popover.Trigger
		aria-label={`${label} (${badges.length})`}
		class="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-md text-xs font-medium text-amber-800 outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-amber-300"
	>
		{#each badges.slice(0, 3) as badge}
			<span
				class="hidden min-w-0 items-center gap-1.5 rounded-md bg-amber-400/10 px-2 py-1 ring-1 ring-amber-500/20 transition-colors ring-inset hover:bg-amber-400/15 md:inline-flex"
			>
				<Medal class="size-3.5 shrink-0" />
				<span class="truncate">{badge}</span>
			</span>
		{/each}
		{#if badges.length > 3}<span class="hidden shrink-0 md:inline">+{badges.length - 3}</span>{/if}
		<span
			class="inline-flex items-center gap-1 rounded-md bg-amber-400/10 px-2 py-1.5 ring-1 ring-amber-500/20 ring-inset md:hidden"
		>
			<Medal class="size-4" />
			{badges.length}
			<span class="max-[400px]:sr-only">{badges.length === 1 ? 'badge' : 'badges'}</span>
		</span>
	</Popover.Trigger>
	<Popover.Content
		align="end"
		class="max-h-[min(60vh,26rem)] w-80 max-w-[calc(100vw-2rem)] overflow-auto rounded-xl p-4"
	>
		<h2 class="text-sm font-bold">{label}</h2>
		<ul class="mt-3 space-y-3">
			{#each badges as badge}
				<li class="flex gap-2.5 text-sm wrap-anywhere">
					<Medal class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
					<div>
						<p class="font-semibold">{badge}</p>
						<p class="text-xs leading-relaxed text-muted-foreground">{badgeDescription(badge)}</p>
					</div>
				</li>
			{/each}
		</ul>
	</Popover.Content>
</Popover.Root>
