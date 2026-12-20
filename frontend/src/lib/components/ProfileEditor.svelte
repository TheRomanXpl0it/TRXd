<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { refreshProfile } from '$lib/utils/profile-cache';
	import { showError } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import CountrySelect from '$lib/components/ui/country-select.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';
	import type { Team, User } from '$lib/types';

	let {
		profile,
		isTeam,
		onSave
	}: {
		profile: Team | User;
		isTeam: boolean;
		onSave: (name: string, country: string) => Promise<unknown>;
	} = $props();

	const client = useQueryClient();
	let visible = $state(false);
	let saving = $state(false);
	let name = $state('');
	let country = $state('');

	export function open() {
		name = profile.name;
		country = profile.country?.toUpperCase() ?? '';
		visible = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (saving || !name.trim()) return;
		saving = true;
		try {
			await onSave(name.trim(), country.trim());
			await refreshProfile(client, isTeam);
			visible = false;
		} catch (error) {
			showError(error, isTeam ? 'Failed to update team.' : 'Failed to update profile.');
		} finally {
			saving = false;
		}
	}
</script>

<Dialog.Root bind:open={visible}>
	<Dialog.Content class="sm:max-w-[425px]">
		<Dialog.Header>
			<Dialog.Title>{isTeam ? 'Edit team profile' : 'Edit profile'}</Dialog.Title>
			<Dialog.Description>
				{isTeam
					? "Update your team's display name and nationality."
					: 'Update your public display name and nationality.'}
			</Dialog.Description>
		</Dialog.Header>
		<form onsubmit={save} class="space-y-5">
			<div class="flex items-center gap-3">
				<GeneratedAvatar
					seed={name.trim() || profile.name}
					size={48}
					class="mt-5 size-12 shrink-0 border"
				/>
				<div class="min-w-0 flex-1 space-y-2">
					<Label for="edit-name">{isTeam ? 'Team name' : 'Display name'}</Label>
					<Input id="edit-name" bind:value={name} required disabled={saving} />
				</div>
			</div>
			<div class="space-y-2">
				<Label for="edit-country">Nationality</Label>
				<CountrySelect id="edit-country" bind:value={country} />
			</div>
			<Dialog.Footer>
				<Button variant="ghost" disabled={saving} onclick={() => (visible = false)}>Cancel</Button>
				<Button type="submit" disabled={saving || !name.trim()}>
					{#if saving}<Spinner class="size-4" /> Saving...{:else}Save changes{/if}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
