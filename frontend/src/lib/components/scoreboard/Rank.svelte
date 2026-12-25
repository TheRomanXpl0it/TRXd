<script lang="ts">
	import PodiumEmblem from '$lib/components/PodiumEmblem.svelte';

	let { rank }: { rank: number } = $props();
</script>

{#if rank === 1 || rank === 2 || rank === 3}
	<span class="inline-grid place-items-center align-middle">
		<PodiumEmblem place={rank} />
		<span class="sr-only">#{rank}</span>
	</span>
{:else}
	<span
		class="block font-mono text-xs font-medium wrap-anywhere whitespace-normal text-muted-foreground tabular-nums sm:text-sm"
		>#{rank}</span
	>
{/if}
