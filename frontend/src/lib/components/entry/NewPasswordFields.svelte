<script lang="ts">
	import EntryField from './EntryField.svelte';

	let {
		password = $bindable(''),
		confirm = $bindable(''),
		team = false
	}: {
		password: string;
		confirm: string;
		team?: boolean;
	} = $props();
</script>

<EntryField
	id={team ? 'reg-pass' : 'password'}
	label={team ? 'Team password' : 'Password'}
	type="password"
	placeholder={team ? 'Team password' : 'New password'}
	autocomplete="new-password"
	minlength={8}
	bind:value={password}
/>
<EntryField
	id={team ? 'confirm-pass' : 'confirm'}
	label="Confirm password"
	type="password"
	placeholder="Repeat password"
	autocomplete="new-password"
	match={password}
	bind:value={confirm}
/>
