<script lang="ts" module>
	import { cn, type WithElementRef } from '$lib/utils.js';
	import type { HTMLTdAttributes } from 'svelte/elements';

	// Large tables can apply the same styles to a plain td without allocating
	// a component, a ref and a set of forwarded props for every cell.
	export function cellClass(className?: HTMLTdAttributes['class']) {
		return cn(
			'whitespace-nowrap bg-clip-padding p-2 align-middle [&:has([role=checkbox])]:pr-0',
			className
		);
	}
</script>

<script lang="ts">
	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLTdAttributes> = $props();
</script>

<td bind:this={ref} data-slot="table-cell" class={cellClass(className)} {...restProps}>
	{@render children?.()}
</td>
