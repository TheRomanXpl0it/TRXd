<script lang="ts">
	import type { UserRound } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { settingsSurface } from './styles';

	let {
		id,
		title,
		icon: Icon,
		description,
		stickyActions = false,
		children,
		actions
	}: {
		id?: string;
		title: string;
		icon: typeof UserRound;
		description?: string;
		stickyActions?: boolean;
		children: Snippet;
		actions?: Snippet;
	} = $props();

	let footer = $state<HTMLElement>();

	function keepFocusVisible({ target }: FocusEvent) {
		if (!stickyActions || !footer || !(target instanceof HTMLElement)) return;
		if (target.getBoundingClientRect().bottom > footer.getBoundingClientRect().top) {
			target.scrollIntoView({ block: 'center' });
		}
	}
</script>

<section {id} class="{settingsSurface} flex flex-1 flex-col">
	<div class="flex-1 space-y-5 p-4 sm:p-6" onfocusin={keepFocusVisible}>
		<header class="space-y-1">
			<h2 class="flex items-center gap-2.5 text-lg font-bold tracking-tight wrap-anywhere">
				<Icon class="size-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
				{title}
			</h2>
			{#if description}
				<p class="text-sm text-muted-foreground">{description}</p>
			{/if}
		</header>
		{@render children()}
	</div>
	{#if actions}
		<footer
			bind:this={footer}
			class="flex flex-wrap items-center justify-end gap-2 rounded-b-xl border-t px-4 py-3 sm:px-6 sm:py-4 {stickyActions
				? 'sticky bottom-0 z-10 bg-card bg-linear-to-b from-muted/25 to-muted/25'
				: 'bg-muted/25'}"
		>
			{@render actions()}
		</footer>
	{/if}
</section>
