<script lang="ts">
	// Repeated decorations share the status label of their containing section.
	let { class: className, style }: { class: string; style?: string } = $props();
</script>

<div data-slot="skeleton" aria-hidden="true" class={className} {style}></div>
