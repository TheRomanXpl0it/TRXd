<script lang="ts">
	import { getTeams } from '$lib/team';
	import { pageFromUrl } from '$lib/utils/pagination';
	import { page as pageStore } from '$app/stores';
	import { createQuery } from '@tanstack/svelte-query';
	import { authState } from '$lib/stores/auth';
	import { Users } from '@lucide/svelte';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import NotFound from '$lib/components/NotFound.svelte';
	import DirectoryTable from '$lib/components/DirectoryTable.svelte';

	const perPage = 20;

	const currentPage = $derived(pageFromUrl($pageStore.url, perPage));

	const teamsQuery = createQuery(() => ({
		queryKey: ['teams', currentPage, perPage],
		queryFn: () => getTeams(currentPage, perPage),
		staleTime: 5 * 60 * 1000,
		placeholderData: (previousData) => previousData,
		enabled: !authState.userMode
	}));

	const rawData = $derived(teamsQuery.data);
	const isPaginated = $derived(!!rawData?.pagination);
	const teamsData = $derived(Array.isArray(rawData) ? rawData : (rawData?.data ?? []));
	const count = $derived(isPaginated ? (rawData?.pagination?.total ?? 0) : teamsData.length);
	const pageRows = $derived(
		isPaginated ? teamsData : teamsData.slice((currentPage - 1) * perPage, currentPage * perPage)
	);
</script>

<PageTitle
	value={authState.userMode ? '404 Not Found' : `Teams - ${$siteContent.brand.browserTitle}`}
/>

{#if authState.userMode}
	<NotFound status={404} />
{:else}
	<DirectoryTable
		rows={pageRows}
		loading={teamsQuery.isPending || teamsQuery.isPlaceholderData}
		error={teamsQuery.error?.message ?? null}
		errorTitle="Error loading teams"
		onRetry={() => teamsQuery.refetch()}
		entityLabel="Team"
		hrefPrefix="/team/"
		emptyIcon={Users}
		emptyTitle="No teams found"
		emptyDescription="There are no teams to display at the moment."
		{count}
		{perPage}
		{currentPage}
	/>
{/if}
