<script lang="ts">
	import { RefreshCw } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { Button } from '$lib/components/ui/button';

	let {
		title,
		children,
		refresh,
		loading = false,
		disabled = false
	}: {
		title: string;
		children?: Snippet;
		refresh?: () => void;
		loading?: boolean;
		disabled?: boolean;
	} = $props();
</script>

<header class="flex min-h-9 items-center justify-between gap-3">
	<h1
		class="text-[1.7rem] leading-tight font-extrabold tracking-tight min-[390px]:text-3xl sm:text-4xl"
	>
		{title}
	</h1>
	{#if refresh}
		<Button
			variant="outline"
			class="rounded-lg max-[380px]:size-9"
			aria-label="Refresh"
			onclick={() => refresh?.()}
			disabled={loading || disabled}
		>
			<RefreshCw class={loading ? 'motion-safe:animate-spin' : ''} aria-hidden="true" />
			<span class="max-[380px]:hidden">Refresh</span>
		</Button>
	{/if}
	{@render children?.()}
</header>
