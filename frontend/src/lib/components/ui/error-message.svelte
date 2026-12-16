<script lang="ts">
	import { Button } from '$lib/components/ui/button';

	let {
		title = 'Error',
		message,
		onRetry
	}: {
		title?: string;
		message: string;
		onRetry?: () => void;
	} = $props();
</script>

<div
	role="alert"
	class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/20 dark:text-red-300"
>
	<div class="min-w-0 wrap-anywhere">
		<p class="font-semibold">{title}</p>
		<p class="text-sm">{message}</p>
	</div>
	{#if onRetry}
		<Button variant="outline" size="sm" class="text-foreground" onclick={() => onRetry?.()}
			>Retry</Button
		>
	{/if}
</div>
