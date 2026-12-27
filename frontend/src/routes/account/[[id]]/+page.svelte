<script lang="ts">
	import { page } from '$app/stores';
	import { createQuery } from '@tanstack/svelte-query';
	import { authState } from '$lib/stores/auth';
	import { getTeam } from '$lib/team';
	import { getUserData, updateUser } from '$lib/user';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { playerSolves, profileId } from '$lib/utils/profile';
	import ProfileDetails from '$lib/components/ProfileDetails.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import NotFound from '$lib/components/NotFound.svelte';

	const ownId = $derived(
		profileId(authState.userMode ? authState.user?.team_id : authState.user?.id)
	);
	const id = $derived(authState.ready ? profileId($page.params.id ?? ownId) : null);
	const userQuery = createQuery(() => ({
		queryKey: ['user', id, authState.userMode],
		queryFn: () => getUserData(id!, authState.userMode),
		enabled: id !== null,
		staleTime: 10_000
	}));
	const player = $derived(userQuery.data ?? null);
	// On our own profile the session already identifies the team. Start both
	// reads together, then use the profile's membership as soon as it arrives.
	const teamId = $derived(
		authState.userMode
			? null
			: profileId(
					!player && userQuery.isPending && id && id === ownId
						? authState.user?.team_id
						: player?.team_id
				)
	);
	const teamQuery = createQuery(() => ({
		queryKey: ['team', teamId],
		queryFn: () => getTeam(teamId!),
		enabled: teamId !== null,
		staleTime: 10_000
	}));
	const team = $derived(teamId ? (teamQuery.data ?? null) : null);
	const loadingTeam = $derived(!!teamId && teamQuery.isPending && !team);
	const teamError = $derived(teamId && !team ? teamQuery.error?.message : undefined);
	const solves = $derived(playerSolves(player, team, authState.userMode));

	async function save(name: string, country: string) {
		if (!authState.user || ownId !== profileId(player?.id)) return;
		await updateUser(authState.user.id, name, country);
	}
</script>

<PageTitle value={`${player?.name ?? 'Account'} - ${$siteContent.brand.browserTitle}`} />

{#if !authState.ready || (id && userQuery.isPending && !player)}
	<ProfileDetails profile={null} solves={[]} onSave={id && id === ownId ? save : undefined} />
{:else if $page.params.id && !id}
	<NotFound status={404} />
{:else if !id && !authState.user}
	<p class="rounded-xl border bg-card py-10 text-center">You're not signed in.</p>
{:else if userQuery.error && !player}
	<ErrorMessage
		title="Error loading profile"
		message={userQuery.error.message}
		onRetry={() => userQuery.refetch()}
	/>
{:else if !player}
	<NotFound status={404} />
{:else}
	{#key player.id}
		<ProfileDetails
			profile={player}
			{solves}
			affiliation={team}
			{loadingTeam}
			{teamError}
			noTeam={!authState.userMode && !teamId}
			onRetry={() => teamQuery.refetch()}
			onSave={ownId && ownId === profileId(player.id) ? save : undefined}
		/>
	{/key}
{/if}
