<script lang="ts">
	import { ArrowRight, CircleAlert } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Spinner } from '$lib/components/ui/spinner';

	let {
		label,
		busyLabel,
		busy,
		error
	}: {
		label: string;
		busyLabel: string;
		busy: boolean;
		error?: string;
	} = $props();
</script>

{#if error}
	<div
		class="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm wrap-anywhere text-destructive"
		role="alert"
	>
		<CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
		<span>{error}</span>
	</div>
{/if}
<Button
	type="submit"
	class="group h-11 w-full rounded-lg font-bold"
	disabled={busy}
	aria-busy={busy}
>
	{#if busy}
		<Spinner />{busyLabel}
	{:else}
		{label}
		<ArrowRight
			class="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
			aria-hidden="true"
		/>
	{/if}
</Button>
