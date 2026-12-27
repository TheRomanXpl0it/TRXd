<script lang="ts">
	import { tick } from 'svelte';
	import { browser } from '$app/environment';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Cpu, Mail, Settings2, SlidersHorizontal, UserRound, Users } from '@lucide/svelte';
	import { getConfigs, updateConfigs } from '$lib/config';
	import { siteContent } from '$lib/site-content';
	import { loadUser } from '$lib/stores/auth';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import {
		configUpdate,
		groupConfigs,
		hasChanged,
		isScoringRule,
		validationMessage,
		type ConfigGroup,
		type ConfigField as Field
	} from '$lib/utils/config-form';
	import { showError, showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import Skeleton from '$lib/components/ui/skeleton/decoration.svelte';
	import { Spinner } from '$lib/components/ui/spinner';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import ConfigField from './ConfigField.svelte';
	import SettingsHeader from './SettingsHeader.svelte';
	import SettingsPanel from './SettingsPanel.svelte';
	import SettingsPreview from './SettingsPreview.svelte';
	import SettingsTab from './SettingsTab.svelte';

	const client = useQueryClient();
	let groups = $state<ConfigGroup[]>([]);
	let selected = $state('');
	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let revision = $state(0);

	const busy = $derived(loading || saving);
	const active = $derived(groups.find((group) => group.key === selected) ?? groups[0]);
	const fields = $derived(groups.flatMap((group) => group.fields));
	const changes = $derived(fields.filter(hasChanged));
	const invalid = $derived(changes.find((field) => field.problem));
	const issue = $derived(invalid ?? changes.find((field) => field.saveError));
	const mode = $derived(fields.find((field) => field.key === 'user-mode'));
	const registration = $derived(fields.find((field) => field.key === 'allow-register'));

	function categoryIcon(key: string) {
		if (key === 'instances') return Cpu;
		if (key === 'email') return Mail;
		return SlidersHorizontal;
	}

	// This form is created only after the admin check. Start its own read
	// while rendering the placeholders, without caching configuration.
	if (browser) void refresh();

	async function refresh() {
		loading = true;
		loadError = '';
		try {
			const configs = await getConfigs();
			groups = groupConfigs(Array.isArray(configs) ? configs : [], changes);
			selected = active?.key ?? '';
		} catch (cause) {
			loadError =
				cause instanceof Error && cause.message ? cause.message : 'Could not load configuration.';
		} finally {
			// Reset native input state in the same render that replaces the fields.
			if (saving) revision++;
			loading = false;
		}
	}

	function discard() {
		for (const field of fields) {
			field.value = field.saved;
			field.problem = '';
			field.saveError = '';
		}
		revision++;
	}

	async function showIssue(field: Field) {
		const group = groups.find((group) => group.fields.includes(field));
		if (!group) return;
		selected = group.key;
		await tick();
		const input = document.getElementById(field.key);
		input?.focus({ preventScroll: true });
		input?.scrollIntoView({ block: 'center' });
	}

	async function saveField(field: Field) {
		try {
			await updateConfigs(configUpdate(field));
		} catch (cause) {
			field.saveError =
				cause instanceof Error && cause.message
					? cause.message
					: 'Could not save this setting. Try again.';
			return;
		}
		field.saved = field.value;
		field.saveError = '';
		if (field.key === 'chall-fixed-order') {
			client.removeQueries({ queryKey: ['challenges'], type: 'inactive' });
		}
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !changes.length || invalid) return;
		saving = true;
		const pending = changes;
		try {
			// Changing user-mode restarts the server. Finish the other requests first.
			const restart = pending.find((field) => field.key === 'user-mode');
			await Promise.all(pending.filter((field) => field !== restart).map(saveField));
			if (restart) await saveField(restart);

			const saved = pending.filter((field) => !field.saveError).map((field) => field.key);
			if (saved.some(isScoringRule)) {
				invalidateResults(client);
			} else if (saved.includes('scoreboard-top')) {
				void client.invalidateQueries({ queryKey: ['scoreboard-graph'] });
			}
			if (saved.length) void loadUser(true).catch(() => {});
			if (pending.some((field) => field.saveError)) {
				// A partial save keeps the existing drafts and skips refresh.
				revision++;
				showError(
					null,
					saved.length ? 'Some changes could not be saved.' : 'Failed to save configuration.'
				);
				return;
			}
			showSuccess('Configuration updated successfully.');
			await refresh();
		} finally {
			saving = false;
		}
	}
</script>

<div class="mx-auto max-w-5xl space-y-4 sm:space-y-5">
	<SettingsHeader title="Configuration" {refresh} {loading} disabled={saving} />

	{#if loadError}
		<ErrorMessage
			title="Error loading configuration"
			message={loadError}
			onRetry={busy ? undefined : refresh}
		/>
	{/if}
	{#if active || loading}
		{#if active}
			<div
				role="group"
				aria-label="Configuration categories"
				class="flex flex-wrap gap-x-3 border-b min-[380px]:gap-x-4 sm:gap-x-7"
			>
				{#each groups as group (group.key)}
					{@const problem = group.fields.some((field) => field.problem || field.saveError)}
					{@const changed = group.fields.some(hasChanged)}
					<SettingsTab
						icon={categoryIcon(group.key)}
						active={active.key === group.key}
						onclick={() => (selected = group.key)}
					>
						<span class="wrap-anywhere">{group.label}</span>
						<span
							class="text-xs tabular-nums {problem
								? 'text-destructive'
								: changed
									? 'text-teal-700 dark:text-teal-400'
									: 'text-muted-foreground'}"
						>
							{group.fields.length}
						</span>
						{#if changed}
							<span class="sr-only"
								>{group.fields.length === 1 ? 'setting' : 'settings'}, {problem
									? 'needs attention'
									: 'has unsaved changes'}</span
							>
						{/if}
					</SettingsTab>
				{/each}
			</div>
		{:else}
			<div class="flex h-11 items-center gap-5 border-b" aria-hidden="true">
				{#each ['w-20', 'w-24', 'w-16'] as width}
					<Skeleton class="h-4 {width}" />
				{/each}
			</div>
		{/if}

		<SettingsPreview title={$siteContent.brand.shortName} icon={Settings2} loading={!active}>
			<span class="inline-flex items-center gap-1.5 max-[365px]:gap-1 max-[365px]:text-xs">
				{#if mode}
					{#if mode.value === 'true'}
						<UserRound class="size-3.5 shrink-0 max-[350px]:hidden" aria-hidden="true" /> Solo
					{:else}
						<Users class="size-3.5 shrink-0 max-[350px]:hidden" aria-hidden="true" /> Teams
					{/if}
				{/if}
				{#if registration}
					{#if mode}<span aria-hidden="true">·</span>{/if}
					<span>Registration {registration.value === 'true' ? 'open' : 'closed'}</span>
				{:else if !mode}
					{fields.length} {fields.length === 1 ? 'setting' : 'settings'}
				{/if}
			</span>
		</SettingsPreview>

		<form aria-label="Configuration" aria-busy={busy} onsubmit={save} novalidate>
			<SettingsPanel
				title={active
					? (active.key === 'instances' ? 'Instance' : active.label) + ' settings'
					: 'Platform settings'}
				icon={categoryIcon(active?.key)}
				stickyActions
			>
				{#if active}
					<fieldset
						disabled={busy}
						class="min-w-0 disabled:opacity-70 [&_:is(input,textarea,button)]:scroll-mb-28"
					>
						{#key revision}
							<div class="content-reveal grid gap-5 sm:gap-x-6 md:grid-cols-2">
								{#each active.fields as field (field)}
									<ConfigField
										{field}
										onchange={(value, badInput) => {
											field.value = value;
											field.problem = validationMessage(field.type, value, badInput, field.key);
											field.saveError = '';
										}}
									/>
								{/each}
							</div>
						{/key}
					</fieldset>
				{:else}
					<div
						role="status"
						aria-label="Loading configuration"
						class="grid gap-5 sm:gap-x-6 md:grid-cols-2"
					>
						{#each Array(6) as _}
							<div class="space-y-2 py-1">
								<Skeleton class="h-4 w-32" />
								<Skeleton class="h-11 w-full rounded-lg" />
								<Skeleton class="h-3 w-3/4" />
							</div>
						{/each}
					</div>
				{/if}
				{#snippet actions()}
					{#if issue}
						{@const problem = issue}
						<button
							type="button"
							disabled={busy}
							class="mr-auto max-w-full truncate text-left text-sm font-medium text-destructive underline underline-offset-2 max-sm:w-full"
							onclick={() => showIssue(problem)}
						>
							{invalid ? 'Check' : 'Could not save'}
							{problem.name}
						</button>
					{:else if changes.length}
						<p role="status" class="mr-auto w-full text-sm text-muted-foreground sm:w-auto">
							{changes.length} unsaved {changes.length === 1 ? 'change' : 'changes'}
						</p>
					{/if}
					{#if changes.length}
						<Button onclick={discard} disabled={busy} variant="ghost" size="sm">Discard</Button>
					{/if}
					<Button type="submit" disabled={busy || !changes.length || !!invalid}>
						{#if saving}<Spinner /> Saving...{:else}Save changes{/if}
					</Button>
				{/snippet}
			</SettingsPanel>
		</form>
	{:else if !loadError}
		<div class="rounded-xl border bg-card p-6 text-center shadow-sm">
			<h2 class="font-semibold">No configuration entries found</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				The server did not return any editable settings.
			</p>
		</div>
	{/if}
</div>
