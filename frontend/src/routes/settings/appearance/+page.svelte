<script lang="ts">
	import { Check, Laptop, Moon, Palette, Sun } from '@lucide/svelte';
	import { setMode, userPrefersMode, systemPrefersMode } from 'mode-watcher';
	import { siteContent } from '$lib/site-content';
	import { showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import SettingsPanel from '$lib/components/settings/SettingsPanel.svelte';
	import ThemePreview from '$lib/components/settings/ThemePreview.svelte';

	const themes = [
		{ id: 'light', name: 'Light', icon: Sun },
		{ id: 'dark', name: 'Dark', icon: Moon },
		{ id: 'system', name: 'System', icon: Laptop }
	] as const;
	type Theme = (typeof themes)[number]['id'];

	let draft = $state<Theme>();
	const selected = $derived(draft ?? userPrefersMode.current);
	const changed = $derived(selected !== userPrefersMode.current);

	function applySettings() {
		setMode(selected);
		draft = undefined;
		showSuccess('Appearance settings applied.');
	}
</script>

<SettingsPanel
	title="Theme"
	icon={Palette}
	description={$siteContent.settings.appearanceDescription}
>
	<div role="group" aria-label="Theme" class="grid gap-3 sm:grid-cols-3 sm:gap-4">
		{#each themes as theme (theme.id)}
			{@const active = selected === theme.id}
			<button
				type="button"
				aria-pressed={active}
				onclick={() => (draft = theme.id === userPrefersMode.current ? undefined : theme.id)}
				class="flex min-w-0 items-center gap-3 rounded-xl border p-2 text-sm font-semibold transition-colors hover:border-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:border-teal-600 aria-pressed:bg-teal-500/5 aria-pressed:ring-1 aria-pressed:ring-teal-600 sm:flex-col sm:items-stretch sm:p-3 dark:aria-pressed:border-teal-400 dark:aria-pressed:ring-teal-400"
			>
				<ThemePreview theme={theme.id} />
				<span class="flex flex-1 items-center gap-2 pr-1 sm:px-1 sm:pb-0.5">
					<theme.icon
						class="hidden size-4 min-[350px]:block {active
							? 'text-teal-700 dark:text-teal-400'
							: 'text-muted-foreground'}"
						aria-hidden="true"
					/>
					{theme.name}
					<span
						class="ml-auto grid size-4.5 place-items-center rounded-full border {active
							? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-zinc-950'
							: 'border-muted-foreground/50'}"
						aria-hidden="true"
					>
						{#if active}<Check class="size-3" strokeWidth={3} />{/if}
					</span>
				</span>
			</button>
		{/each}
	</div>
	{#snippet actions()}
		{#if systemPrefersMode.current}
			<p class="mr-auto w-full text-sm text-muted-foreground sm:w-auto">
				Your device is using {systemPrefersMode.current} mode.
			</p>
		{/if}
		{#if changed}
			<Button variant="ghost" size="sm" onclick={() => (draft = undefined)}>Discard</Button>
		{/if}
		<Button onclick={applySettings} disabled={!changed}>Apply changes</Button>
	{/snippet}
</SettingsPanel>
