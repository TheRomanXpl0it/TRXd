<script lang="ts">
	let { label }: { label: string } = $props();
</script>

<div role="status" aria-label={label} class="space-y-3 py-1">
	<div
		data-slot="skeleton"
		aria-hidden="true"
		class="h-7 w-48 max-w-full rounded-md bg-muted"
	></div>
	<div
		data-slot="skeleton"
		aria-hidden="true"
		class="h-3.5 w-80 max-w-full rounded-md bg-muted"
	></div>
</div>
