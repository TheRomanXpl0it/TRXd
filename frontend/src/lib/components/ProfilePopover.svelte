<script lang="ts">
	import type { Snippet } from 'svelte';
	import { showError } from '$lib/utils/toast';

	let {
		label,
		title,
		triggerClass,
		contentClass,
		align,
		trigger,
		children
	}: {
		label: string;
		title?: string;
		triggerClass: string;
		contentClass: string;
		align: 'start' | 'end';
		trigger: Snippet;
		children: Snippet;
	} = $props();

	// Most visitors never expand a badge or the email address. Load positioning
	// and focus management once, on the first interaction with either trigger.
	let Popover = $state.raw<typeof import('./ui/popover')>();
	let pending = $state(false);
	let open = $state(false);

	async function expand() {
		if (pending) {
			pending = false;
			return;
		}
		pending = true;
		try {
			const module = await import('./ui/popover');
			if (pending) {
				Popover = module;
				open = true;
			}
		} catch (error) {
			if (pending) showError(error, 'Could not load profile details.');
		} finally {
			pending = false;
		}
	}
</script>

{#if Popover}
	<Popover.Root bind:open>
		<Popover.Trigger aria-label={label} {title} class={triggerClass}>
			{@render trigger()}
		</Popover.Trigger>
		<Popover.Content
			{align}
			collisionPadding={align === 'start' ? 16 : undefined}
			class={contentClass}
		>
			{@render children()}
		</Popover.Content>
	</Popover.Root>
{:else}
	<button
		type="button"
		aria-label={label}
		{title}
		class={triggerClass}
		aria-haspopup="dialog"
		aria-busy={pending}
		aria-expanded="false"
		onclick={expand}
		onblur={() => (pending = false)}
		onkeydown={(event) => {
			if (event.key === 'Escape') pending = false;
		}}
	>
		{@render trigger()}
	</button>
{/if}
