<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Cpu, Eye, EyeOff, Flag, Info, Joystick, Paperclip } from '@lucide/svelte';
	import { userError } from '$lib/utils/errors';
	import { getCategories } from '$lib/categories';
	import {
		createChallenge,
		getChallenges,
		updateChallenge,
		uploadAttachments
	} from '$lib/challenges';
	import { createFlags, deleteFlags, updateFlag } from '$lib/flags';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import type { Challenge } from '$lib/types';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import {
		challengePayload,
		createChallengeDraft,
		deploymentError,
		flagChanges,
		metadataErrors,
		snapshotFlags
	} from '$lib/utils/challenge-draft';
	import { showError, showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import { Spinner } from '$lib/components/ui/spinner';
	import SettingsHeader from '$lib/components/settings/SettingsHeader.svelte';
	import SettingsPanel from '$lib/components/settings/SettingsPanel.svelte';
	import SettingsPreview from '$lib/components/settings/SettingsPreview.svelte';
	import SettingsTab from '$lib/components/settings/SettingsTab.svelte';
	import Metadata from './challenge/Metadata.svelte';
	import Flags from './challenge/Flags.svelte';
	import Deployment from './challenge/Deployment.svelte';
	import Attachments from './challenge/Attachments.svelte';

	let { challenge }: { challenge?: Challenge } = $props();

	const client = useQueryClient();
	const title = $derived(challenge ? 'Edit challenge' : 'Create challenge');
	const sections = [
		{ label: 'Metadata', icon: Info, heading: 'Basic information' },
		{ label: 'Flags', icon: Flag, heading: 'Flags' },
		{ label: 'Deployment', icon: Cpu, heading: 'Deployment settings' },
		{ label: 'Attachments', icon: Paperclip, heading: 'Attachments' }
	];
	let active = $state.raw(sections[0]);
	let draft = $state(untrack(() => createChallengeDraft(challenge)));
	let savedFlags = untrack(() => snapshotFlags(draft.flags));
	let created = $state<{ name: string; category: string; id?: number }>();
	let savedMetadata: { serialized: string; hasPort: boolean } | undefined;
	let savedLimits: Pick<Challenge, 'lifetime' | 'max_memory' | 'max_cpu'> | undefined = untrack(
		() => challenge
	);
	let finished = $state(false);
	const minPoints = $derived(challenge || created ? 0 : 1);
	const errors = $derived(metadataErrors(draft, minPoints));
	let categories = $state.raw<string[]>();
	let categoryError = $state('');
	let saving = $state(false);
	let showErrors = $state(false);

	// Existing attachments are deleted immediately, independently of the draft.
	function snapshot() {
		return JSON.stringify(draft, (key, value) =>
			key === 'existingAttachments' ? undefined : value
		);
	}
	const initial = untrack(snapshot);
	beforeNavigate(({ type, cancel }) => {
		if (finished || (!saving && !created && !savedMetadata && snapshot() === initial)) return;
		// SvelteKit uses the browser's own prompt for a full page unload.
		if (type === 'leave' || saving || !window.confirm('Discard unsaved challenge changes?'))
			cancel();
	});

	async function loadCategories() {
		categories = undefined;
		categoryError = '';
		try {
			categories = await getCategories();
		} catch (cause) {
			categories = [];
			categoryError = userError(cause, 'Could not load categories. Please try again.');
		}
	}
	onMount(() => {
		if (challenge && window.location.hash === '#flags') active = sections[1];
		if (challenge && window.location.hash === '#attachments') active = sections[3];
		void loadCategories();
	});

	async function create(payload: ReturnType<typeof challengePayload>) {
		if (!created) {
			const result = await createChallenge(payload.name, payload.category, payload.max_points);
			created = { name: payload.name, category: payload.category, id: Number(result?.id) };
		}
		if (created.id) return created.id;
		// A successful POST can return just "OK". Resolve the ID before patching details.
		const { name, category } = created;
		const rows = await getChallenges();
		const match = rows.find(
			(row) => row.name === name && (!row.category || row.category === category)
		);
		if (!match) throw new Error('Challenge created, but failed to retrieve its ID.');
		created.id = match.id;
		return match.id;
	}

	async function saveFlags(id: number) {
		const { current, remove, add, update } = flagChanges(savedFlags, draft.flags);
		async function settle(requests: Promise<void>[]) {
			const results = await Promise.allSettled(requests);
			const failure = results.find((result) => result.status === 'rejected');
			if (failure) throw failure.reason;
		}
		// Remember each success for retries and wait for replacements before deleting flags.
		await settle([
			...add.map(async (next) => {
				await createFlags([next.value], id);
				savedFlags.push(next);
			}),
			...update.map(async ({ previous, next }) => {
				await updateFlag(previous.value, next.value, id);
				savedFlags[savedFlags.indexOf(previous)] = next;
			})
		]);
		await settle(
			remove.map(async (previous) => {
				await deleteFlags([previous.value], id);
				savedFlags = savedFlags.filter((item) => item !== previous);
			})
		);
		savedFlags = current;
	}

	async function showFieldError(id: string, message: string, section = sections[0]) {
		showErrors = true;
		active = section;
		showError(null, message);
		await tick();
		const field = document.getElementById(id);
		field?.focus({ preventScroll: true });
		field?.scrollIntoView?.({ block: 'center' });
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return;
		const firstError = Object.keys(errors)[0];
		if (firstError) return showFieldError(firstError, errors[firstError]);
		const seen = new Set<string>();
		for (const [index, entry] of draft.flags.entries()) {
			const flag = entry.flag.trim();
			if (flag && seen.has(flag)) {
				return showFieldError('flag-' + index, 'Each flag must be unique.', sections[1]);
			}
			seen.add(flag);
		}
		const problem = deploymentError(draft);
		if (problem) return showFieldError(problem.id, problem.message, sections[2]);

		saving = true;
		try {
			// A partial create can already have persisted a port that the user then clears.
			const payload = challengePayload(draft, !!challenge || !!savedMetadata?.hasPort);
			const id = challenge?.id ?? (await create(payload));
			if (!id || !Number.isInteger(id)) throw new Error('Invalid challenge ID.');
			const metadata = JSON.stringify(payload);
			if (savedMetadata?.serialized !== metadata) {
				// GET returns effective limits. Resending them would pin inherited event defaults.
				const update = { chall_id: id, ...payload };
				if ('envs' in update && savedLimits) {
					for (const key of ['lifetime', 'max_memory', 'max_cpu'] as const) {
						if (update[key] === savedLimits[key]) delete update[key];
					}
				}
				await updateChallenge(update);
				if ('envs' in payload) savedLimits = payload;
				savedMetadata = { serialized: metadata, hasPort: payload.port != null };
			}
			await saveFlags(id);
			if (draft.attachments.length) {
				const files = new FormData();
				files.append('chall_id', String(id));
				for (const file of draft.attachments) files.append('attachments', file, file.name);
				await uploadAttachments(files);
				draft.attachments = [];
			}
			showSuccess(
				challenge ? 'Challenge updated successfully!' : 'Challenge created successfully!'
			);
			finished = true;
			await goto('/admin/challenges');
		} catch (error) {
			finished = false;
			showError(error, challenge ? 'Failed to update challenge' : 'Failed to create challenge');
		} finally {
			if (challenge || created) {
				invalidateResults(client);
				void client.invalidateQueries({ queryKey: ['categories'] });
			}
			saving = false;
		}
	}
</script>

<PageTitle
	value={`${challenge?.name ? 'Edit ' + challenge.name : title} | ${$siteContent.brand.adminTitleSuffix}`}
/>

<div class="mx-auto max-w-5xl space-y-4 sm:space-y-5">
	<SettingsHeader {title} />
	<div
		role="group"
		aria-label="Challenge settings"
		class="grid grid-cols-2 gap-x-3 border-b @xl/admin:flex @xl/admin:gap-x-7"
	>
		{#each sections as section (section.label)}
			<SettingsTab
				icon={section.icon}
				active={active === section}
				onclick={() => (active = section)}
			>
				{section.label}
			</SettingsTab>
		{/each}
	</div>
	<SettingsPreview title={draft.name.trim() || 'New challenge'} icon={Joystick} loading={false}>
		{#if draft.hidden}
			<EyeOff class="size-3.5 shrink-0" aria-hidden="true" />Hidden
		{:else}
			<Eye class="size-3.5 shrink-0" aria-hidden="true" />Visible
		{/if}
		<span aria-hidden="true">·</span>
		<span class="truncate"
			>{draft.points ?? 0} pts{draft.category ? ' · ' + draft.category : ''}</span
		>
	</SettingsPreview>

	{#if created && !saving && !finished}
		<p role="status" class="text-sm text-muted-foreground">
			The challenge was created. Retry saving here to finish without creating a duplicate.
		</p>
	{/if}
	<form aria-label={title} aria-busy={saving} onsubmit={save} novalidate>
		<SettingsPanel title={active.heading} icon={active.icon} stickyActions>
			<fieldset
				disabled={saving}
				class="min-w-0 disabled:opacity-70 [&_:is(input,textarea,button)]:scroll-mb-28"
			>
				{#if active.label === 'Metadata'}
					<Metadata
						bind:draft
						{categories}
						{categoryError}
						retry={loadCategories}
						{minPoints}
						errors={showErrors ? errors : {}}
					/>
				{:else if active.label === 'Flags'}
					<Flags bind:draft />
				{:else if active.label === 'Deployment'}
					<Deployment bind:draft />
				{:else}
					<Attachments bind:draft challengeId={challenge?.id} disabled={saving} />
				{/if}
			</fieldset>
			{#snippet actions()}
				<Button href="/admin/challenges" variant="ghost" size="sm" disabled={saving}>Cancel</Button>
				<Button type="submit" disabled={saving} class="rounded-lg">
					{#if saving}
						<Spinner /> Saving...
					{:else}
						{challenge ? 'Update challenge' : created ? 'Retry save' : 'Create challenge'}
					{/if}
				</Button>
			{/snippet}
		</SettingsPanel>
	</form>
</div>
