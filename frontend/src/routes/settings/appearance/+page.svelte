<script lang="ts">
	import { setMode } from 'mode-watcher';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Sun, Moon, Laptop } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { siteContent } from '$lib/site-content';

	type ThemeId = 'light' | 'dark' | 'system';

	const themes: { id: ThemeId; name: string; icon: typeof Sun }[] = [
		{ id: 'light', name: 'Light', icon: Sun },
		{ id: 'dark', name: 'Dark', icon: Moon },
		{ id: 'system', name: 'System', icon: Laptop }
	];

	const savedTheme =
		typeof document !== 'undefined' ? localStorage.getItem('mode-watcher-mode') : null;
	const initialTheme: ThemeId =
		savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
			? savedTheme
			: 'system';

	let appliedTheme = $state<ThemeId>(initialTheme);
	let selectedTheme = $state<ThemeId>(initialTheme);
	const hasChanges = $derived(selectedTheme !== appliedTheme);

	function selectTheme(id: ThemeId) {
		selectedTheme = id;
	}

	function applySettings() {
		setMode(selectedTheme);
		appliedTheme = selectedTheme;
		toast.success('Appearance settings applied.');
	}
</script>

<div class="space-y-6">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h2 class="text-2xl font-bold tracking-tight">Appearance</h2>
			<p class="text-muted-foreground">{$siteContent.settings.appearanceDescription}</p>
		</div>
		<Button type="button" onclick={applySettings} disabled={!hasChanges}>Apply changes</Button>
	</div>

	<Card.Root>
		<Card.Header>
			<Card.Title>Theme</Card.Title>
			<Card.Description>Select your preferred color theme.</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="grid grid-cols-3 gap-2 sm:gap-4">
				{#each themes as theme}
					<button
						type="button"
						aria-pressed={selectedTheme === theme.id}
						onclick={() => selectTheme(theme.id)}
						class="flex flex-col items-center gap-2 rounded-xl border-2 px-1 py-3 transition-colors sm:gap-3 sm:p-4 {selectedTheme ===
						theme.id
							? 'border-primary bg-primary/10'
							: 'border-muted bg-card hover:border-muted-foreground/50 hover:bg-muted/50'}"
					>
						<theme.icon
							class="h-6 w-6 {selectedTheme === theme.id
								? 'text-primary'
								: 'text-muted-foreground'}"
						/>
						<span class="text-sm font-medium">{theme.name}</span>
					</button>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>
</div>
