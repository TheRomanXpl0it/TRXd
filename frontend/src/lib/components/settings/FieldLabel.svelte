<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		id,
		for: control,
		class: className,
		children
	}: {
		id?: string;
		for: string;
		class: string;
		children: Snippet;
	} = $props();

	const labelId = $props.id();
</script>

<!-- Native labels forward activation to the control. Suppress repeated mouse selection like EntryField. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<label
	id={id ?? 'bits-' + labelId}
	for={control}
	data-slot="label"
	data-label-root=""
	class="flex items-center gap-2 text-sm font-semibold select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 {className}"
	onmousedown={(event) => {
		if (event.detail > 1) event.preventDefault();
	}}
>
	{@render children()}
</label>
