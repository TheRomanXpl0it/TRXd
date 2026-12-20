<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { KeyRound } from '@lucide/svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Spinner } from '$lib/components/ui/spinner';
	import { showError } from '$lib/utils/toast';

	let {
		title,
		icon: Icon,
		description,
		children,
		action,
		cancel = 'Cancel',
		disabled = false,
		destructive = false,
		onconfirm,
		onclose
	}: {
		title: string;
		icon: typeof KeyRound;
		description: Snippet;
		children?: Snippet;
		action: string;
		cancel?: string;
		disabled?: boolean;
		destructive?: boolean;
		onconfirm: () => Promise<void>;
		onclose: () => void;
	} = $props();

	let busy = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (disabled || busy) return;
		busy = true;
		try {
			await onconfirm();
		} catch (error) {
			showError(error, 'Could not complete the action. Please try again.');
		} finally {
			busy = false;
		}
	}
</script>

<Dialog.Root
	open
	onOpenChange={(open) => {
		if (!open && !busy) onclose();
	}}
>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-[90dvh] rounded-xl bg-card p-0 sm:max-w-md"
		escapeKeydownBehavior={busy ? 'ignore' : 'close'}
		interactOutsideBehavior={busy ? 'ignore' : 'close'}
	>
		<form onsubmit={submit} aria-busy={busy}>
			<div class="space-y-5 p-4 sm:p-6">
				<Dialog.Header class="text-left">
					<Dialog.Title class="flex items-center gap-2.5 text-lg font-bold tracking-tight">
						<Icon
							class="size-5 shrink-0 {destructive
								? 'text-destructive'
								: 'text-teal-700 dark:text-teal-400'}"
							aria-hidden="true"
						/>
						{title}
					</Dialog.Title>
					<Dialog.Description class="wrap-anywhere">{@render description()}</Dialog.Description>
				</Dialog.Header>
				{#if children}
					<fieldset disabled={busy} class="min-w-0 empty:hidden">
						{@render children()}
					</fieldset>
				{/if}
			</div>
			<Dialog.Footer class="border-t bg-muted/25 px-4 py-3 sm:px-6 sm:py-4">
				<Button variant="ghost" disabled={busy} onclick={onclose}>{cancel}</Button>
				<Button
					variant={destructive ? 'destructive' : 'default'}
					type="submit"
					disabled={disabled || busy}
				>
					{#if busy}<Spinner />{/if}
					{action}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
