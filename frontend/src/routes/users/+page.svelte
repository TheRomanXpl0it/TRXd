<script lang="ts">
	import { canListUserRoles, canViewUserProfile } from '$lib/utils/roles';
	import { getUsers } from '$lib/user';
	import { pageFromUrl } from '$lib/utils/pagination';
	import { page as pageStore } from '$app/stores';
	import { createQuery } from '@tanstack/svelte-query';
	import { UserCircle } from '@lucide/svelte';
	import { authState } from '$lib/stores/auth';
	import PageTitle from '$lib/components/PageTitle.svelte';
	import { siteContent } from '$lib/site-content';
	import DirectoryTable from '$lib/components/DirectoryTable.svelte';

	const perPage = 20;

	const currentPage = $derived(pageFromUrl($pageStore.url, perPage));
	const showRole = $derived(canListUserRoles(authState.user?.role, authState.userMode));

	const usersQuery = createQuery(() => ({
		queryKey: ['users', currentPage, perPage, authState.userMode, showRole],
		queryFn: () => getUsers(currentPage, perPage),
		staleTime: 5 * 60 * 1000,
		// Keep rows during paging, but never carry an admin list into a public view.
		placeholderData: (previousData, previousQuery) => {
			const [, , , solo, roles] = previousQuery?.queryKey ?? [];
			return solo === authState.userMode && roles === showRole ? previousData : undefined;
		}
	}));

	const rawData = $derived(usersQuery.data);
	const isPaginated = $derived(!!rawData?.pagination);
	const usersData = $derived(Array.isArray(rawData) ? rawData : (rawData?.data ?? []));
	const count = $derived(isPaginated ? (rawData?.pagination?.total ?? 0) : usersData.length);
	const pageRows = $derived(
		isPaginated ? usersData : usersData.slice((currentPage - 1) * perPage, currentPage * perPage)
	);
</script>

<PageTitle value={`Users - ${$siteContent.brand.browserTitle}`} />

<DirectoryTable
	rows={pageRows}
	loading={usersQuery.isPending || usersQuery.isPlaceholderData}
	error={usersQuery.error?.message ?? null}
	errorTitle="Error loading users"
	onRetry={() => usersQuery.refetch()}
	entityLabel="User"
	hrefPrefix="/account/"
	canView={(row) => canViewUserProfile(authState.user, row, authState.userMode)}
	{showRole}
	emptyIcon={UserCircle}
	emptyTitle="No users found"
	emptyDescription="There are no registered users to display at the moment."
	{count}
	{perPage}
	{currentPage}
/>
