<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/utils.js';

	let {
		id,
		checked = $bindable(false),
		label,
		labelledBy,
		describedBy,
		disabled = false,
		onchange,
		class: className,
		children
	}: {
		id: string;
		checked?: boolean;
		label?: string;
		labelledBy?: string;
		describedBy?: string;
		disabled?: boolean;
		onchange?: (next: boolean) => void;
		class?: string;
		children?: Snippet;
	} = $props();

	function change(input: HTMLInputElement) {
		const next = input.checked;
		if (onchange) {
			// A controlled toggle can be waiting for confirmation from the server.
			input.checked = checked;
			onchange(next);
		} else {
			checked = next;
		}
	}
</script>

<label
	class={cn(
		'relative flex min-h-11 items-center gap-2.5 rounded-lg border border-input bg-background/70 px-3 py-2 text-sm font-medium shadow-xs has-focus-visible:border-teal-600 has-focus-visible:ring-3 has-focus-visible:ring-teal-600/20 has-disabled:opacity-60 dark:bg-black/25 dark:has-focus-visible:border-teal-400 dark:has-focus-visible:ring-teal-400/15',
		className
	)}
>
	<input
		{id}
		type="checkbox"
		class="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
		aria-labelledby={labelledBy}
		aria-describedby={describedBy}
		{checked}
		{disabled}
		onchange={(event) => change(event.currentTarget)}
	/>
	<span
		aria-hidden="true"
		class="flex h-5 w-9 shrink-0 items-center rounded-full bg-muted-foreground/50 p-0.5 peer-checked:bg-teal-700 after:size-4 after:rounded-full after:bg-white after:shadow-xs peer-checked:after:translate-x-4 motion-safe:after:transition-transform dark:peer-checked:bg-teal-400 dark:peer-checked:after:bg-zinc-950"
	></span>
	{#if children}
		{@render children()}
	{:else}
		{label ?? (checked ? 'Enabled' : 'Disabled')}
	{/if}
</label>
