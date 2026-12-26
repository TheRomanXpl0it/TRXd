<script lang="ts">
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { RefreshCw, Shield, UserRound } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { page } from '$app/state';
	import { profileQuery, settingsId } from './profile-query';
	import { updateTeam } from '$lib/team';
	import { updateUser } from '$lib/user';
	import { userError } from '$lib/utils/errors';
	import { profileId } from '$lib/utils/profile-id';
	import { refreshProfile } from '$lib/utils/profile-cache';
	import { Button } from '$lib/components/ui/button';
	import FieldLabel from './FieldLabel.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import CountrySelect from '$lib/components/ui/country-select.svelte';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import EntryField from '$lib/components/entry/EntryField.svelte';
	import SettingsPanel from './SettingsPanel.svelte';
	import PasswordSettings from './PasswordSettings.svelte';
	import ProfilePreview from './ProfilePreview.svelte';

	let { team = false }: { team?: boolean } = $props();

	const user = $derived(authState.user);
	const title = $derived(team ? 'Team details' : 'Profile details');
	const id = $derived(settingsId(team));
	const client = useQueryClient();
	const query = createQuery(() => ({
		...profileQuery(team, id),
		// A failed first read belongs to this form. Keep its explicit retry button.
		retryOnMount: page.data.prefetchedProfile !== id
	}));
	const profile = $derived(id && profileId(query.data?.id) === id ? query.data : undefined);
	const loading = $derived(id !== null && !profile && query.isPending);

	// Edits take precedence over a background profile refresh until saved or discarded.
	let draftName = $state<string>();
	let draftCountry = $state<string>();
	let saving = $state(false);
	let error = $state('');
	const name = $derived(draftName ?? profile?.name ?? '');
	const savedCountry = $derived(profile?.country?.toUpperCase() ?? '');
	const country = $derived(draftCountry ?? savedCountry);
	const changed = $derived(!!profile && (name !== profile.name || country !== savedCountry));
	const canSave = $derived(
		!!profile && !!name.trim() && (name.trim() !== profile.name || country !== savedCountry)
	);

	function discard() {
		draftName = undefined;
		draftCountry = undefined;
		error = '';
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (saving || !user || !profile || !canSave) return;
		saving = true;
		error = '';
		try {
			if (team) {
				await updateTeam(profile.id, name.trim(), country, profile.tags);
			} else {
				await updateUser(user.id, name.trim(), country);
			}
			await refreshProfile(client, team);
			discard();
		} catch (cause) {
			error = userError(cause, 'Could not save your changes. Try again.');
		} finally {
			saving = false;
		}
	}
</script>

<div class="space-y-4 sm:space-y-5">
	<ProfilePreview
		{team}
		{loading}
		name={name.trim() || profile?.name || (team ? 'Your team' : user?.name || 'Your account')}
		email={user?.email || profile?.email}
		members={team ? profile?.members : undefined}
	/>
	<div class="grid gap-4 sm:gap-5 md:grid-cols-2">
		<form
			class="flex min-w-0 flex-col"
			aria-label={title}
			aria-busy={loading || saving}
			onsubmit={save}
		>
			<SettingsPanel {title} icon={team ? Shield : UserRound}>
				{#if profile}
					<fieldset disabled={saving} class="content-reveal min-w-0 space-y-4">
						<EntryField
							id="settings-name"
							label={team ? 'Team name' : 'Display name'}
							icon={team ? Shield : UserRound}
							autocomplete={team ? 'organization' : 'nickname'}
							bind:value={
								() => name,
								(value) => {
									draftName = value;
									error = '';
								}
							}
						/>
						<div class="space-y-2">
							<FieldLabel for="settings-country" class="min-h-5 leading-none"
								>Nationality</FieldLabel
							>
							<CountrySelect
								id="settings-country"
								showName
								bind:value={
									() => country,
									(value) => {
										draftCountry = value;
										error = '';
									}
								}
								className="h-11 rounded-lg bg-background/70 text-base focus-visible:border-teal-600 focus-visible:ring-teal-600/20 md:text-sm dark:bg-black/25 dark:focus-visible:border-teal-400 dark:focus-visible:ring-teal-400/15"
							/>
						</div>
						{#if error}
							<p role="alert" class="text-sm wrap-anywhere text-destructive">{error}</p>
						{/if}
					</fieldset>
				{:else if loading}
					<div role="status" aria-label="Loading {title.toLowerCase()}" class="space-y-4">
						{#each ['w-24', 'w-20'] as width}
							<div class="space-y-2">
								<div class="flex h-5 items-center"><Skeleton class="h-3.5 {width}" /></div>
								<Skeleton class="h-11 w-full rounded-lg" />
							</div>
						{/each}
					</div>
				{:else}
					<div class="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
						<p role="alert" class="text-sm wrap-anywhere text-muted-foreground">
							{userError(query.error, `Could not load your ${title.toLowerCase()}.`)}
						</p>
						{#if id}
							<Button onclick={() => query.refetch()} variant="outline" size="sm"
								><RefreshCw aria-hidden="true" /> Try again</Button
							>
						{/if}
					</div>
				{/if}
				{#snippet actions()}
					{#if changed}
						<Button onclick={discard} disabled={saving} variant="ghost" size="sm">Discard</Button>
					{/if}
					<Button type="submit" disabled={!canSave || saving}>
						{#if saving}<Spinner /> Saving...{:else}Save changes{/if}
					</Button>
				{/snippet}
			</SettingsPanel>
		</form>

		<PasswordSettings {team} />
	</div>
</div>
