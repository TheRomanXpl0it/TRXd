<script lang="ts">
	import { KeyRound } from '@lucide/svelte';
	import { resetTeamPassword } from '$lib/team';
	import { resetUserPassword } from '$lib/user';
	import { showSuccess } from '$lib/utils/toast';
	import type EntryField from '$lib/components/entry/EntryField.svelte';
	import AdminDialog from './AdminDialog.svelte';

	let {
		team,
		PasswordField,
		id,
		name,
		onclose
	}: {
		team: boolean;
		PasswordField?: typeof EntryField;
		id: number;
		name: string;
		onclose: () => void;
	} = $props();

	let password = $state('');
	const action = $derived(
		team ? (password ? 'Regenerate password' : 'Generate password') : 'Update password'
	);

	async function reset() {
		if (team) {
			const result = await resetTeamPassword(id);
			if (!result?.new_password) throw new Error('The server did not return a join password.');
			password = result.new_password;
			showSuccess(`New join password generated for ${name}.`);
		} else {
			await resetUserPassword(id, password);
			showSuccess(`Password for ${name} updated.`);
			onclose();
		}
	}
</script>

<AdminDialog
	title={team ? 'Regenerate join password' : 'Change password'}
	icon={KeyRound}
	{action}
	cancel={team ? 'Close' : 'Cancel'}
	disabled={!team && password.trim().length < 8}
	onconfirm={reset}
	{onclose}
>
	{#snippet description()}
		{team ? 'Create a new join password' : 'Set a new password'} for
		<strong class="font-semibold text-foreground">{name}</strong>. The current password will stop
		working.
	{/snippet}
	{#if team}
		{#if password}
			<div class="space-y-2" role="status">
				<p class="text-sm font-semibold">New password</p>
				<p
					class="cursor-text rounded-lg border bg-background/70 px-3 py-2.5 font-mono text-sm wrap-anywhere select-all dark:bg-black/25"
				>
					{password}
				</p>
			</div>
		{/if}
	{:else if PasswordField}
		<PasswordField
			id="new-password"
			label="New password"
			type="password"
			autocomplete="new-password"
			minlength={8}
			bind:value={password}
		/>
	{/if}
</AdminDialog>
