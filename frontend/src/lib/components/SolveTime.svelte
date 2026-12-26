<script lang="ts">
	import { formatDateTime24h, formatTimeSince } from '$lib/utils/formatting';

	let { timestamp }: { timestamp?: string } = $props();
	const uid = $props.id();
	const age = $derived(formatTimeSince(timestamp));
	let visible = $state(false);
</script>

<span class="relative inline-block">
	<button
		type="button"
		class="cursor-help"
		aria-describedby={visible ? uid : undefined}
		onfocus={() => (visible = true)}
		onblur={() => (visible = false)}
		onpointerenter={() => (visible = true)}
		onpointerleave={() => (visible = false)}
		onclick={() => (visible = true)}
		onkeydown={(event) => {
			if (event.key === 'Escape') visible = false;
		}}
	>
		{age === '-' ? 'N/A' : age === '0s' ? 'Just now' : age + ' ago'}
	</button>
	{#if visible}
		<span
			id={uid}
			role="tooltip"
			class="pointer-events-none absolute right-0 bottom-full z-20 mb-1 w-max rounded-md bg-foreground px-3 py-1.5 text-xs whitespace-nowrap text-background"
		>
			{formatDateTime24h(timestamp)}
		</span>
	{/if}
</span>
