<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { loadUser, authState } from '$lib/stores/auth';
	import { joinTeamWithToken } from '$lib/team';
	import { siteContent } from '$lib/site-content';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';

	let { data } = $props();
	let retry = $state(false);

	async function loadTeam() {
		retry = false;
		try {
			await loadUser();
			await goto('/team', { replaceState: true });
		} catch {
			retry = true;
		}
	}

	onMount(async () => {
		if (!authState.user) {
			toast.info('Please sign in to accept the team invite.');
			goto(
				`/signIn?redirect=${encodeURIComponent('/join?token=' + encodeURIComponent(data.token))}`
			);
			return;
		}
		try {
			await joinTeamWithToken(data.token);
			toast.success('Joined team successfully!');
			await loadTeam();
		} catch (err: any) {
			console.error('Failed to join team:', err);
			toast.error(err?.message ?? 'Failed to join team. The link might be invalid or expired.');
			goto('/team');
		}
	});
</script>

<svelte:head>
	<title>Join team - {$siteContent.brand.browserTitle}</title>
</svelte:head>

<div class="flex min-h-[60vh] flex-col items-center justify-center p-8 text-center">
	{#if retry}
		<ErrorMessage
			title="You joined the team"
			message="Your account could not be loaded."
			onRetry={loadTeam}
		/>
	{:else}
		<Spinner class="mb-4 h-12 w-12 text-primary" />
		<h1 class="text-3xl font-black tracking-tight">Processing Invite...</h1>
		<p class="mt-2 max-w-sm text-muted-foreground">
			Please wait while we validate your invite and add you to the team.
		</p>
	{/if}
</div>
