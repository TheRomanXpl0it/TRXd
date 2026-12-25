<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { tick } from 'svelte';
	import type { ChallengeDraft } from '$lib/utils/challenge-draft';
	import { MAX_INT32 } from '$lib/utils/limits';
	import CategorySelect from '$lib/components/challenges/CategorySelect.svelte';
	import MonacoEditor from '$lib/components/MonacoEditor.svelte';
	import SettingsToggle from '$lib/components/settings/SettingsToggle.svelte';
	import { settingsInput } from '$lib/components/settings/styles';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';

	let { draft = $bindable() }: { draft: ChallengeDraft } = $props();

	const connectionTypes = ['TCP', 'HTTP', 'HTTPS'].map((value) => ({ value, label: value }));

	async function addVariable() {
		draft.envVars.push({ name: '', value: '' });
		await tick();
		document.getElementById('env-name-' + (draft.envVars.length - 1))?.focus();
	}
</script>

<div class="space-y-5">
	{#if draft.instanceType !== 'Static'}
		{#if draft.instanceType === 'Container'}
			<div class="space-y-2">
				<Label for="image" class="font-semibold">Docker image name</Label>
				<Input
					id="image"
					bind:value={draft.imageName}
					placeholder="registry.example.com/chall:latest"
					class={settingsInput}
				/>
			</div>
		{:else}
			<div class="space-y-2">
				<h3 class="text-sm font-semibold">Docker Compose YAML</h3>
				<MonacoEditor
					bind:value={draft.composeFile}
					ariaLabel="Docker Compose YAML"
					language="yaml"
					class="h-[clamp(16rem,48dvh,25rem)]"
				/>
			</div>
		{/if}
		<div class="grid gap-5 @xl/admin:grid-cols-3">
			<div class="min-w-0 space-y-2">
				<Label for="cpu" class="font-semibold">Max CPU</Label>
				<Input
					id="cpu"
					bind:value={draft.maxCpu}
					placeholder="Event default"
					inputmode="decimal"
					aria-describedby="deployment-defaults"
					class={settingsInput}
				/>
			</div>
			<div class="min-w-0 space-y-2">
				<Label for="ram" class="font-semibold">Max RAM (MB)</Label>
				<Input
					id="ram"
					type="number"
					min={0}
					max={MAX_INT32}
					bind:value={draft.maxMemory}
					placeholder="Event default"
					aria-describedby="deployment-defaults"
					class={settingsInput}
				/>
			</div>
			<div class="min-w-0 space-y-2">
				<Label for="life" class="font-semibold">Lifetime (seconds)</Label>
				<Input
					id="life"
					type="number"
					min={0}
					max={MAX_INT32}
					bind:value={draft.lifetime}
					placeholder="Event default"
					aria-describedby="deployment-defaults"
					class={settingsInput}
				/>
			</div>
			<p id="deployment-defaults" class="col-span-full text-sm text-muted-foreground">
				Leave a limit blank or enter 0 to use the event default.
			</p>
		</div>
	{/if}

	<div class="grid gap-3 @xl/admin:grid-cols-2 @xl/admin:gap-5">
		<SettingsToggle id="hashDomain" label="Hash domain" bind:checked={draft.hashDomain} />
		{#if draft.instanceType !== 'Static'}
			<SettingsToggle id="renewable" label="Renewable" bind:checked={draft.renewable} />
		{/if}
	</div>

	{#if draft.instanceType !== 'Static'}
		<div class="space-y-3 border-y py-5">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h3 class="text-sm font-semibold">Environment variables</h3>
				<Button type="button" variant="outline" size="sm" class="rounded-lg" onclick={addVariable}>
					<Plus aria-hidden="true" />Add variable
				</Button>
			</div>
			{#each draft.envVars as variable, index (variable)}
				<div
					class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 @xl/admin:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] @xl/admin:gap-3"
				>
					<Input
						id="env-name-{index}"
						bind:value={variable.name}
						placeholder="KEY"
						autocomplete="off"
						aria-label="Environment variable key {index + 1}"
						class="{settingsInput} font-mono"
					/>
					<Input
						bind:value={variable.value}
						placeholder="VALUE"
						autocomplete="off"
						aria-label="Environment variable value {index + 1}"
						class="{settingsInput} font-mono @max-xl/admin:col-start-1"
					/>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						class="size-11 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive @max-xl/admin:col-start-2 @max-xl/admin:row-span-2 @max-xl/admin:row-start-1"
						aria-label="Remove environment variable {index + 1}"
						onclick={() => draft.envVars.splice(index, 1)}
					>
						<X aria-hidden="true" />
					</Button>
				</div>
			{/each}
		</div>
	{/if}

	<div
		class="grid gap-5 @xl/admin:grid-cols-2 @3xl/admin:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
	>
		<div class="min-w-0 space-y-2 @xl/admin:@max-3xl/admin:col-span-2">
			<Label for="host" class="font-semibold">Connecting host (optional)</Label>
			<Input
				id="host"
				bind:value={draft.host}
				class={settingsInput}
				placeholder="e.g. challenge.example.com"
			/>
		</div>
		<div class="min-w-0 space-y-2">
			<Label for="port" class="font-semibold">Port</Label>
			<Input
				id="port"
				type="number"
				min={0}
				max={65535}
				bind:value={draft.port}
				class={settingsInput}
			/>
		</div>
		<div class="min-w-0 space-y-2">
			<Label for="connType" class="font-semibold">Connection type</Label>
			<CategorySelect
				id="connType"
				widthClass="w-full"
				className={settingsInput}
				searchPlaceholder="Search connection types..."
				groupLabel="Connection types"
				items={connectionTypes}
				bind:value={draft.connType}
			/>
		</div>
	</div>
</div>
