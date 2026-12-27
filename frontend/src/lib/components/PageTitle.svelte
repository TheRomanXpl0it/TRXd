<script lang="ts">
	// A title-only svelte:head block leaves an empty anchor in document.head
	// on every client-side visit. Reuse the existing title without a head block.
	let { value }: { value?: string } = $props();

	$effect(() => {
		if (value !== undefined) document.title = value;
	});
</script>
