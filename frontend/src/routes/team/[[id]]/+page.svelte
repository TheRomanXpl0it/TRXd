<script lang="ts">
	import { page } from '$app/stores';
	import { createQuery } from '@tanstack/svelte-query';
	import { authState } from '$lib/stores/auth';
	import { getTeam, updateTeam } from '$lib/team';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import { profileId } from '$lib/utils/profile';
	import ProfileDetails from '$lib/components/ProfileDetails.svelte';
	import LoadingSection from '$lib/components/LoadingSection.svelte';
	import ErrorMessage from '$lib/components/ui/error-message.svelte';
	import NotFound from '$lib/components/NotFound.svelte';

	const ownId = $derived(profileId(authState.user?.team_id));
	const id = $derived(authState.ready ? profileId($page.params.id ?? ownId) : null);
	const teamQuery = createQuery(() => ({
		queryKey: ['team', id],
		queryFn: () => getTeam(id!),
		enabled: id !== null && !authState.userMode,
		staleTime: 10_000
	}));
	const team = $derived(teamQuery.data ?? null);

	async function save(name: string, country: string) {
		if (!team || ownId !== profileId(team.id)) return;
		await updateTeam(team.id, name, country, team.tags);
	}
</script>

<PageTitle
	value={authState.userMode
		? '404 Not Found'
		: `${team?.name ?? 'Team'} - ${$siteContent.brand.browserTitle}`}
/>

{#if !authState.ready || (id && !authState.userMode && teamQuery.isPending && !team)}
	<ProfileDetails
		profile={null}
		members={[]}
		solves={[]}
		onSave={id && id === ownId ? save : undefined}
	/>
{:else if authState.userMode || ($page.params.id && !id)}
	<NotFound status={404} />
{:else if teamQuery.error && !team}
	<ErrorMessage
		title="Error loading team"
		message={teamQuery.error.message}
		onRetry={() => teamQuery.refetch()}
	/>
{:else if !id}
	{#await import('$lib/components/team/TeamJoinCreate.svelte')}
		<LoadingSection label="Loading team options" />
	{:then module}
		<module.default />
	{:catch error}
		<ErrorMessage
			title="Could not load team options"
			message={error.message}
			onRetry={() => location.reload()}
		/>
	{/await}
{:else if !team}
	<NotFound status={404} />
{:else}
	{#key team.id}
		<ProfileDetails
			profile={team}
			members={team.members ?? []}
			solves={team.solves ?? []}
			onSave={ownId && ownId === profileId(team.id) ? save : undefined}
		/>
	{/key}
{/if}
