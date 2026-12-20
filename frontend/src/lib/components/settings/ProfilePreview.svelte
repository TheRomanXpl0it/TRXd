<script lang="ts">
	import { Check, Link2, Mail, Shield, UserRound } from '@lucide/svelte';
	import type { User } from '$lib/types';
	import { getTeamInviteToken } from '$lib/team';
	import { copyToClipboard } from '$lib/utils/clipboard';
	import { showError, showSuccess } from '$lib/utils/toast';
	import { Button } from '$lib/components/ui/button';
	import SettingsPreview from './SettingsPreview.svelte';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import GeneratedAvatar from '$lib/components/ui/avatar/generated-avatar.svelte';

	let {
		team,
		name,
		email,
		members,
		loading
	}: {
		team: boolean;
		name: string;
		email?: string;
		members?: User[];
		loading: boolean;
	} = $props();

	let copying = $state(false);
	let copied = $state(false);
	$effect(() => {
		if (!copied) return;
		const timeout = setTimeout(() => (copied = false), 2000);
		return () => clearTimeout(timeout);
	});

	async function copyInvite() {
		if (copying || copied) return;
		copying = true;
		try {
			const { token } = await getTeamInviteToken();
			if (!token) throw new Error('Could not generate an invite link.');
			await copyToClipboard(`${window.location.origin}/join?token=${encodeURIComponent(token)}`);
			copied = true;
			showSuccess('Invite link copied to clipboard.');
		} catch (error) {
			showError(error, 'Could not copy the invite link.');
		} finally {
			copying = false;
		}
	}
</script>

<SettingsPreview title={name} {loading}>
	{#snippet avatar()}
		<GeneratedAvatar
			seed={name}
			size={56}
			class="content-reveal size-12 shrink-0 ring-1 ring-border ring-offset-2 ring-offset-card sm:size-14"
		/>
	{/snippet}
	{#if team && members?.length}
		<div class="mr-1 flex -space-x-1.5" aria-hidden="true">
			{#each members.slice(0, 4) as member (member.id)}
				<GeneratedAvatar seed={member.name} size={18} class="size-4.5 ring-2 ring-card" />
			{/each}
		</div>
		{members.length}
		{members.length === 1 ? 'member' : 'members'}
	{:else if team}
		<Shield class="size-3.5" aria-hidden="true" /> Team profile
	{:else if email}
		<Mail class="size-3.5 shrink-0" aria-hidden="true" />
		<span class="truncate" title={email}>{email}</span>
	{:else}
		<UserRound class="size-3.5" aria-hidden="true" /> Player account
	{/if}
	{#snippet actions()}
		{#if team}
			<Button
				onclick={copyInvite}
				disabled={copying}
				aria-live="polite"
				class="min-w-40 rounded-lg"
			>
				{#if copying}
					<Spinner /> Copying...
				{:else if copied}
					<Check aria-hidden="true" /> Copied!
				{:else}
					<Link2 aria-hidden="true" /> Copy invite link
				{/if}
			</Button>
		{/if}
	{/snippet}
</SettingsPreview>
