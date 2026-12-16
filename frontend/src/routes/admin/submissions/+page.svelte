<script lang="ts">
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import { getSubmissions, deleteSubmission } from '$lib/challenges';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { formatTimeAgo } from '$lib/utils/time';
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Trash2, RefreshCw, CheckCircle, XCircle, Droplet, Eye, EyeOff } from '@lucide/svelte';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import TablePagination from '$lib/components/TablePagination.svelte';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Table from '$lib/components/ui/table';

	let submissions = $state<any[]>([]);
	let count = $state(0);
	let requestId = 0;
	let currentPage = $state(1);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let deleting = $state<Record<string, boolean>>({});
	let expandedFlags = $state<Record<string, boolean>>({});

	const perPage = 50;

	const isAdmin = $derived(authState.user?.role === 'Admin');

	async function loadSubmissions(page = 1): Promise<void> {
		if (!isAdmin) return;
		const id = ++requestId;
		loading = true;
		error = null;
		try {
			const res = await getSubmissions(page, perPage);
			if (id !== requestId) return;
			count = res?.total ?? 0;
			const lastPage = Math.max(1, Math.ceil(count / perPage));
			if (page > lastPage) return loadSubmissions(lastPage);
			submissions = Array.isArray(res?.submissions) ? res.submissions : [];
			currentPage = page;
		} catch (err: any) {
			if (id !== requestId) return;
			error = err?.message ?? 'Failed to load submissions';
			if (submissions.length) showError(err, 'Could not refresh submissions.');
		} finally {
			if (id === requestId) loading = false;
		}
	}

	onMount(() => {
		loadSubmissions(currentPage);
	});

	async function remove(id: number | string) {
		if (!confirm('Are you sure you want to delete this submission?')) return;
		if (deleting[id]) return;

		deleting[id] = true;
		try {
			await deleteSubmission(id);
			showSuccess('Submission deleted successfully.');
			loadSubmissions(currentPage);
		} catch (err: any) {
			showError(err, 'Failed to delete submission.');
		} finally {
			deleting[id] = false;
		}
	}
</script>

<svelte:head>
	<title>Submissions | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Submissions</h1>
			<p class="mt-1 text-muted-foreground">Review flag attempts and bloods</p>
		</div>
		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				onclick={() => loadSubmissions(currentPage)}
				disabled={loading}
			>
				<RefreshCw class="mr-2 h-4 w-4 {loading ? 'animate-spin' : ''}" />
				Refresh
			</Button>
		</div>
	</div>

	{#if error && submissions.length === 0}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Error loading submissions</p>
			<p class="text-sm">{error}</p>
		</div>
	{:else}
		<Card.Root id="admin-submissions" class="content-reveal overflow-hidden border-0 shadow-sm">
			<Card.Content class="p-0">
				<div class="relative mx-4 overflow-auto sm:mx-6">
					<Table.Root class="@max-3xl/admin:block @3xl/admin:table-fixed" aria-busy={loading}>
						<Table.Header class="bg-transparent @max-3xl/admin:sr-only [&_tr]:border-b-0">
							<Table.Row class="border-none hover:bg-transparent">
								<Table.Head
									class="hidden w-10 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
									>ID</Table.Head
								>
								{#if !authState.userMode}
									<Table.Head
										class="hidden text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
										>User</Table.Head
									>
								{/if}
								<Table.Head
									class="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Team</Table.Head
								>
								<Table.Head
									class="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Challenge</Table.Head
								>
								<Table.Head
									class="w-1/6 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Flag</Table.Head
								>
								<Table.Head
									class="w-22 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Status</Table.Head
								>
								<Table.Head
									class="w-22 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Time</Table.Head
								>
								<Table.Head
									class="w-17 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Actions</Table.Head
								>
							</Table.Row>
						</Table.Header>
						<Table.Body class="@max-3xl/admin:block @max-3xl/admin:divide-y">
							{#if loading && !submissions.length}
								<LoadingRows
									label="Loading submissions"
									layout="submissions"
									columns={authState.userMode
										? ['id', 'text', 'text', 'badge', 'badge', 'text', 'action']
										: ['id', 'text', 'text', 'text', 'badge', 'badge', 'text', 'action']}
								/>
							{:else if !submissions.length}
								<Table.Row class="hover:bg-transparent @max-3xl/admin:block">
									<Table.Cell
										colspan={authState.userMode ? 7 : 8}
										class="h-36 text-center whitespace-normal text-muted-foreground @max-3xl/admin:flex @max-3xl/admin:h-64 @max-3xl/admin:items-center @max-3xl/admin:justify-center"
										>No submissions found.</Table.Cell
									>
								</Table.Row>
							{:else}
								{#each submissions as sub (sub.id)}
									<Table.Row
										class="group transition-colors @max-3xl/admin:grid @max-3xl/admin:grid-cols-[1fr_auto_auto] @max-3xl/admin:items-center @max-3xl/admin:gap-x-2 @max-3xl/admin:py-2 @3xl/admin:border-none @max-3xl/admin:[&>td]:px-0 @max-3xl/admin:[&>td]:py-1"
									>
										<Table.Cell class="font-mono text-xs @max-3xl/admin:hidden">{sub.id}</Table.Cell
										>
										{#if !authState.userMode}
											<Table.Cell
												class="max-w-[120px] truncate @max-3xl/admin:hidden"
												title={sub.user_name}
											>
												{#if sub.user_id}
													<a
														href="/account/{sub.user_id}"
														class="cursor-pointer text-inherit no-underline hover:underline"
													>
														{sub.user_name}
													</a>
												{:else}
													{sub.user_name}
												{/if}
											</Table.Cell>
										{/if}
										<Table.Cell
											class="min-w-0 wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @3xl/admin:max-w-[120px]"
										>
											<span class="text-xs text-muted-foreground @3xl/admin:hidden"
												>{authState.userMode ? 'Player' : 'Team'}&nbsp;</span
											>
											{#if sub.team_id}
												<a
													href={authState.userMode
														? `/account/${sub.team_id || sub.user_id}`
														: `/team/${sub.team_id}`}
													class="cursor-pointer text-inherit no-underline hover:underline"
												>
													{sub.team_name}
												</a>
											{:else}
												{sub.team_name}
											{/if}
										</Table.Cell>
										<Table.Cell
											class="min-w-0 font-medium wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1 @3xl/admin:max-w-[120px]"
										>
											{#if sub.chall_id}
												<a
													href="/challenges?id={sub.chall_id}"
													class="cursor-pointer text-inherit no-underline hover:underline"
												>
													{sub.chall_name}
												</a>
											{:else}
												{sub.chall_name}
											{/if}
										</Table.Cell>
										<Table.Cell
											class="min-w-0 @max-3xl/admin:col-span-full @3xl/admin:max-w-[200px]"
										>
											<div class="flex items-center gap-2">
												<code
													class="w-full truncate rounded bg-muted/50 px-1.5 py-0.5 text-[10px] text-muted-foreground {expandedFlags[
														sub.id
													]
														? 'break-all whitespace-normal'
														: ''}"
												>
													{sub.flag}
												</code>
												<Button
													variant="ghost"
													size="icon"
													class="h-6 w-6 shrink-0"
													aria-label={expandedFlags[sub.id] ? 'Collapse flag' : 'Expand flag'}
													onclick={() => (expandedFlags[sub.id] = !expandedFlags[sub.id])}
												>
													{#if expandedFlags[sub.id]}
														<EyeOff class="h-3 w-3" />
													{:else}
														<Eye class="h-3 w-3" />
													{/if}
												</Button>
											</div>
										</Table.Cell>
										<Table.Cell>
											<div class="flex items-center gap-1">
												{#if sub.status === 'Correct'}
													<CheckCircle class="h-4 w-4 text-green-500" />
													<span class="text-xs text-green-700 dark:text-green-400">Correct</span>
												{:else}
													<XCircle class="h-4 w-4 text-destructive" />
													<span class="text-xs text-destructive">Incorrect</span>
												{/if}
												{#if sub.first_blood}
													<Droplet class="h-3 w-3 fill-red-500 text-red-500" />
												{/if}
											</div>
										</Table.Cell>
										<Table.Cell class="text-[10px] whitespace-normal text-muted-foreground">
											<span class="sm:hidden">{formatTimeAgo(sub.timestamp)}</span>
											<span class="hidden sm:inline"
												>{new Date(sub.timestamp).toLocaleString()}</span
											>
										</Table.Cell>
										<Table.Cell class="text-right">
											<Button
												variant="ghost"
												size="icon"
												class="h-8 w-8 text-muted-foreground transition-colors hover:text-destructive"
												aria-label="Delete submission {sub.id}"
												onclick={() => remove(sub.id)}
												disabled={deleting[sub.id]}
											>
												{#if deleting[sub.id]}
													<Spinner class="h-3 w-3" />
												{:else}
													<Trash2 class="h-4 w-4" />
												{/if}
											</Button>
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Content>
		</Card.Root>

		<TablePagination
			{count}
			{perPage}
			{currentPage}
			tableId="admin-submissions"
			onPageChange={loadSubmissions}
		/>
	{/if}
</div>
