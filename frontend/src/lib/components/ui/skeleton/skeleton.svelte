<script lang="ts">
	import type { WithElementRef, WithoutChildren } from '$lib/utils.js';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		label,
		...restProps
	}: WithoutChildren<WithElementRef<HTMLAttributes<HTMLDivElement>>> & {
		label?: string;
	} = $props();
</script>

<div
	bind:this={ref}
	data-slot="skeleton"
	role={label ? 'status' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : true}
	class={className}
	{...restProps}
></div>
