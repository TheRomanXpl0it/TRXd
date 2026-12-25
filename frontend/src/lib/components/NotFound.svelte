<script lang="ts">
	import { ArrowLeft, WifiOff } from '@lucide/svelte';
	import { connectionMessage, errorTitle, httpErrorMessage } from '$lib/utils/errors';

	let {
		status = 404,
		message,
		isConnectionError = false
	}: {
		status?: number;
		message?: string;
		isConnectionError?: boolean;
	} = $props();

	const description = $derived(
		isConnectionError ? message || connectionMessage : httpErrorMessage(status, message)
	);
</script>

<div class="flex min-h-[60vh] flex-col items-center justify-center px-4 py-12 text-center">
	{#if isConnectionError}
		<WifiOff class="mb-5 h-12 w-12 text-muted-foreground" aria-hidden="true" />
	{:else}
		<p class="mb-2 font-mono text-lg font-bold text-muted-foreground">{status}</p>
	{/if}
	<h1 class="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
		{isConnectionError ? 'Connection error' : errorTitle(status)}
	</h1>
	<p class="mt-3 max-w-md text-base leading-relaxed wrap-anywhere text-muted-foreground">
		{description}
	</p>

	<div class="mt-8 flex flex-wrap items-center justify-center gap-4">
		<a
			href="/challenges"
			class="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
		>
			View Challenges
		</a>
		<a
			href="/"
			class="rounded-lg bg-secondary px-6 py-3 font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
		>
			Back to Home
		</a>
		<button
			type="button"
			onclick={() => history.back()}
			class="inline-flex items-center gap-2 rounded-lg bg-secondary px-6 py-3 font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
		>
			<ArrowLeft class="h-4 w-4" />
			Go Back
		</button>
	</div>
</div>
