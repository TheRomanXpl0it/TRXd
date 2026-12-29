<script lang="ts">
	import { FileUp, Paperclip, Trash2, X } from '@lucide/svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { deleteAttachments } from '$lib/challenges';
	import type { ChallengeDraft } from '$lib/utils/challenge-draft';
	import { showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import AdminDialog from '../AdminDialog.svelte';

	let {
		draft = $bindable(),
		challengeId,
		disabled
	}: {
		draft: ChallengeDraft;
		challengeId?: number;
		disabled: boolean;
	} = $props();

	const client = useQueryClient();
	let input: HTMLInputElement;
	let dragging = $state(false);
	let target = $state<string | null>(null);
	let fileError = $state('');

	function addFiles(files: FileList | null | undefined) {
		if (!files?.length || disabled) return;
		const names = new Set(draft.existingAttachments.map(fileName));
		for (const file of draft.attachments) names.add(file.name);
		const errors = new Set<string>();
		for (const file of Array.from(files)) {
			if ([...file.name].length > 128) {
				errors.add(`Skipped "${file.name}". Filenames must be 128 characters or fewer.`);
			} else if (names.has(file.name)) {
				errors.add(`Skipped "${file.name}". An attachment already uses that name.`);
			} else {
				names.add(file.name);
				draft.attachments.push(file);
			}
		}
		fileError = [...errors].join(' ');
		input.value = '';
	}

	function fileName(file: string) {
		return file.slice(file.lastIndexOf('/') + 1);
	}

	async function removeFile() {
		if (!challengeId || !target) return;
		await deleteAttachments(challengeId, [fileName(target)]);
		draft.existingAttachments = draft.existingAttachments.filter((file) => file !== target);
		fileError = '';
		target = null;
		void client.invalidateQueries({ queryKey: ['challenges'] });
		showSuccess('Attachment deleted successfully.');
	}
</script>

{#snippet fileRow(name: string, existing: boolean, onclick: () => void)}
	<li
		class="flex items-center gap-3 rounded-lg border bg-background/70 py-2 pr-2 pl-3 text-sm dark:bg-black/25"
	>
		<Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
		<span class="min-w-0 flex-1 font-medium wrap-anywhere">{name}</span>
		<Button
			type="button"
			variant="ghost"
			size="icon"
			class="rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
			aria-label="{existing ? 'Delete attachment' : 'Remove'} {name}"
			{onclick}
		>
			{#if existing}
				<Trash2 aria-hidden="true" />
			{:else}
				<X aria-hidden="true" />
			{/if}
		</Button>
	</li>
{/snippet}

<div class="space-y-5">
	<input
		type="file"
		bind:this={input}
		multiple
		hidden
		aria-label="Upload attachments"
		aria-describedby={fileError ? 'attachment-error' : undefined}
		onchange={(event) => addFiles(event.currentTarget.files)}
	/>
	<button
		type="button"
		aria-describedby={fileError ? 'attachment-error' : undefined}
		class="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-8 transition-colors hover:border-teal-600 hover:bg-teal-500/5 focus-visible:ring-2 focus-visible:ring-teal-600 [&>*]:pointer-events-none {dragging
			? 'border-teal-600 bg-teal-500/10'
			: 'border-input bg-background/70 dark:bg-black/25'}"
		ondragover={(event) => {
			event.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={(event) => {
			event.preventDefault();
			dragging = false;
			addFiles(event.dataTransfer?.files);
		}}
		onclick={() => input.click()}
	>
		<FileUp class="mb-1 size-7 text-teal-700 dark:text-teal-400" aria-hidden="true" />
		<span class="font-semibold">Drop files here</span>
		<span class="text-sm text-muted-foreground">Or click to browse from your computer</span>
	</button>
	{#if fileError}
		<p id="attachment-error" role="alert" class="text-sm wrap-anywhere text-destructive">
			{fileError}
		</p>
	{/if}
	{#if draft.attachments.length}
		<div class="space-y-2">
			<h3 class="text-sm font-semibold">Selected files ({draft.attachments.length})</h3>
			<ul class="space-y-2">
				{#each draft.attachments as file, index}
					{@render fileRow(file.name, false, () => {
						draft.attachments.splice(index, 1);
						fileError = '';
					})}
				{/each}
			</ul>
		</div>
	{/if}
	{#if draft.existingAttachments.length}
		<div class="space-y-2">
			<h3 class="text-sm font-semibold">
				Existing attachments ({draft.existingAttachments.length})
			</h3>
			<ul class="space-y-2">
				{#each draft.existingAttachments as file (file)}
					{@render fileRow(fileName(file), true, () => (target = file))}
				{/each}
			</ul>
		</div>
	{/if}
</div>

{#if target}
	{@const name = fileName(target)}
	<AdminDialog
		title="Delete attachment?"
		icon={Trash2}
		action="Delete attachment"
		destructive
		onconfirm={removeFile}
		onclose={() => (target = null)}
	>
		{#snippet description()}
			This will immediately delete <strong>{name}</strong> from the challenge.
		{/snippet}
	</AdminDialog>
{/if}
