<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from '$lib/utils.js';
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
	class={cn('rounded-md bg-muted', className)}
	{...restProps}
></div>
