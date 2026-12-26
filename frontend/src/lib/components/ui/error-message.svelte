<script lang="ts">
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
		<button
			type="button"
			class="h-8 shrink-0 rounded-md border bg-background px-3 text-sm font-medium text-foreground shadow-xs transition outline-none hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
			onclick={() => onRetry?.()}>Retry</button
		>
	{/if}
</div>
