<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { tick } from 'svelte';
	import { siteContent } from '$lib/site-content';
	import type { ChallengeDraft } from '$lib/utils/challenge-draft';
	import SettingsToggle from '$lib/components/settings/SettingsToggle.svelte';
	import { settingsInput } from '$lib/components/settings/styles';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';

	let { draft = $bindable() }: { draft: ChallengeDraft } = $props();

	async function addFlag() {
		draft.flags.push({ flag: '', regex: false });
		await tick();
		document.getElementById('flag-' + (draft.flags.length - 1))?.focus();
	}
</script>

<div class="space-y-4">
	{#each draft.flags as entry, index (entry)}
		<div
			class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 @xl/admin:grid-cols-[minmax(0,1fr)_auto_auto] @xl/admin:gap-3"
		>
			<div class="min-w-0 space-y-2 @max-xl/admin:col-span-full">
				<Label for="flag-{index}" class="font-semibold">Flag {index + 1}</Label>
				<Input
					id="flag-{index}"
					class="{settingsInput} font-mono"
					bind:value={entry.flag}
					placeholder={$siteContent.challenges.flagPlaceholder || 'Enter a flag'}
					autocomplete="off"
					spellcheck={false}
				/>
			</div>
			<SettingsToggle id="regex-{index}" bind:checked={entry.regex}>
				<span>Regex <span class="sr-only">for flag {index + 1}</span></span>
			</SettingsToggle>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="size-11 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
				aria-label="Remove flag {index + 1}"
				disabled={draft.flags.length === 1}
				onclick={() => draft.flags.splice(index, 1)}
			>
				<X aria-hidden="true" />
			</Button>
		</div>
	{/each}
	<Button type="button" variant="outline" class="rounded-lg" onclick={addFlag}
		><Plus aria-hidden="true" />Add flag</Button
	>
</div>
