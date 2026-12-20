<script lang="ts">
	import { Eye, EyeOff } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';

	let { label, value }: { label: string; value: string } = $props();
	let expanded = $state(false);
	const id = $props.id();
	const action = $derived((expanded ? 'Collapse ' : 'Expand ') + label);
</script>

<div class="flex min-w-0 items-center gap-1">
	<code
		{id}
		class="min-w-0 flex-1 cursor-text rounded-md bg-muted/60 px-2 py-1 text-xs select-all {expanded
			? 'wrap-anywhere whitespace-pre-wrap'
			: 'truncate'}">{value}</code
	>
	<Button
		variant="ghost"
		size="icon-sm"
		class="text-muted-foreground hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-400"
		aria-expanded={expanded}
		aria-controls={id}
		aria-label={action}
		title={action}
		onclick={() => (expanded = !expanded)}
	>
		{#if expanded}
			<EyeOff class="size-3.5" aria-hidden="true" />
		{:else}
			<Eye class="size-3.5" aria-hidden="true" />
		{/if}
	</Button>
</div>
