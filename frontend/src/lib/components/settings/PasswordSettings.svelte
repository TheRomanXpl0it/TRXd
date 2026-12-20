<script lang="ts">
	import { KeyRound } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import { resetTeamPassword } from '$lib/team';
	import { resetUserPassword } from '$lib/user';
	import { showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import EntryField from '$lib/components/entry/EntryField.svelte';
	import SettingsPanel from './SettingsPanel.svelte';

	let { team }: { team: boolean } = $props();

	let password = $state('');
	let confirmation = $state('');
	let busy = $state(false);
	let error = $state('');
	let revision = $state(0);
	const valid = $derived(password.length >= 8 && !!password.trim() && confirmation === password);

	function clear() {
		password = '';
		confirmation = '';
		error = '';
		revision++;
	}

	async function changePassword(event: SubmitEvent) {
		event.preventDefault();
		const id = team ? authState.user?.team_id : authState.user?.id;
		if (busy || !id || !valid) return;
		busy = true;
		error = '';
		try {
			if (team) await resetTeamPassword(id, password);
			else await resetUserPassword(id, password);
			clear();
			showSuccess(team ? 'Team password updated.' : 'Password updated successfully.');
		} catch (cause) {
			error =
				cause instanceof Error && cause.message
					? cause.message
					: 'Could not change the password. Try again.';
		} finally {
			busy = false;
		}
	}
</script>

<form
	id="security"
	tabindex="-1"
	class="flex min-w-0 flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:focus-visible:outline-teal-400"
	aria-label="Security"
	aria-busy={busy}
	onsubmit={changePassword}
	oninput={() => (error = '')}
>
	<SettingsPanel title="Security" icon={KeyRound}>
		<fieldset disabled={busy} class="min-w-0 space-y-4 max-[360px]:[&_label]:text-[13px]">
			{#key revision}
				<EntryField
					id={team ? 'new-token' : 'new-password'}
					label={team ? 'New team password' : 'New password'}
					placeholder="New password"
					type="password"
					autocomplete="new-password"
					minlength={8}
					bind:value={password}
				/>
				<EntryField
					id={team ? 'confirm-token' : 'confirm-password'}
					label={team ? 'Confirm new password' : 'Confirm password'}
					placeholder="Repeat password"
					type="password"
					autocomplete="new-password"
					match={password}
					bind:value={confirmation}
				/>
			{/key}
			{#if password.length >= 8 && !password.trim()}
				<p role="alert" class="text-sm text-destructive">
					Use at least one character other than a space.
				</p>
			{:else if error}
				<p role="alert" class="text-sm wrap-anywhere text-destructive">{error}</p>
			{/if}
		</fieldset>
		{#snippet actions()}
			{#if password || confirmation}
				<Button variant="ghost" size="sm" class="max-[360px]:px-2" disabled={busy} onclick={clear}
					>Clear</Button
				>
			{/if}
			<Button type="submit" class="max-[360px]:px-2.5" disabled={!valid || busy}>
				{#if busy}<Spinner /> Updating...{:else}{team
						? 'Update team password'
						: 'Change password'}{/if}
			</Button>
		{/snippet}
	</SettingsPanel>
</form>
