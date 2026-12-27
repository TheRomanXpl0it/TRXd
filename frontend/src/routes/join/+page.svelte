<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import Loader2Icon from '@lucide/svelte/icons/loader-2';
	import { loadUser, authState } from '$lib/stores/auth';
	import { joinTeamWithToken } from '$lib/team';
	import { invalidateResults } from '$lib/utils/challenge-cache';
	import { userError } from '$lib/utils/errors';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const queryClient = useQueryClient();
	let accountError = $state('');

	async function loadTeam() {
		accountError = '';
		try {
			await loadUser();
			await goto('/team', { replaceState: true });
		} catch (cause) {
			accountError = `Your account could not be loaded. ${userError(cause, 'Please retry.')}`;
		}
	}

	onMount(async () => {
		const { token } = data;
		if (authState.userMode) {
			toast.info('Team invites are unavailable in individual mode.');
			await goto(authState.user ? '/challenges' : '/home', { replaceState: true });
			return;
		}
		if (!token || authState.user?.team_id) {
			if (token) toast.info('You already belong to a team.');
			await goto('/team', { replaceState: true });
			return;
		}
		if (!authState.user) {
			toast.info('Please sign in to accept the team invite.');
			await goto(
				`/signIn?redirect=${encodeURIComponent('/join?token=' + encodeURIComponent(token))}`,
				{ replaceState: true }
			);
			return;
		}
		try {
			await joinTeamWithToken(token);
			invalidateResults(queryClient);
			toast.success('Joined team successfully!');
			await loadTeam();
		} catch (cause) {
			toast.error(userError(cause, 'Failed to join team. The link might be invalid or expired.'));
			await goto('/team', { replaceState: true });
		}
	});
</script>

<PageTitle value={`Join team - ${$siteContent.brand.browserTitle}`} />

<div class="flex min-h-[60vh] flex-col items-center justify-center p-8 text-center">
	{#if accountError}
		<ErrorMessage title="You joined the team" message={accountError} onRetry={loadTeam} />
	{:else}
		<Loader2Icon
			role="status"
			aria-label="Loading"
			class="mb-4 h-12 w-12 animate-spin text-primary"
		/>
		<h1 class="text-3xl font-black tracking-tight">Processing Invite...</h1>
		<p class="mt-2 max-w-sm text-muted-foreground">
			Please wait while we validate your invite and add you to the team.
		</p>
	{/if}
</div>
