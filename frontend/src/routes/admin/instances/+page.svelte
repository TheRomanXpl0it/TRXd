<script lang="ts">
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import { getInstances, adminStopInstance } from '$lib/instances';
	import { onMount } from 'svelte';
	import { authState } from '$lib/stores/auth';
	import { siteContent } from '$lib/site-content';
	import { Button } from '$lib/components/ui/button';
	import { Trash2, RefreshCw } from '@lucide/svelte';
	import { showSuccess, showError } from '$lib/utils/toast';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Table from '$lib/components/ui/table';
	import { formatConnectionString } from '$lib/utils/connection';

	let instances = $state<any[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let stopping = $state<Record<string, boolean>>({});
	let now = $state(Date.now());

	$effect(() => {
		const id = setInterval(() => {
			now = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	function timeUntil(dateStr: string): string {
		const diff = Math.round((new Date(dateStr).getTime() - now) / 1000);
		if (diff <= 0) return 'Expired';
		if (diff < 60) return `in ${diff}s`;
		if (diff < 3600) return `in ${Math.round(diff / 60)}m`;
		return `in ${Math.round(diff / 3600)}h`;
	}

	const isAdmin = $derived(authState.user?.role === 'Admin');

	async function loadInstances() {
		if (!isAdmin) return;
		loading = true;
		error = null;
		try {
			instances = await getInstances();
		} catch (err: any) {
			error = err?.message ?? 'Failed to load instances';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadInstances();
	});

	async function stop(teamId: number, challId: number) {
		if (!confirm('Are you sure you want to stop this instance?')) return;
		const key = `${teamId}-${challId}`;
		if (stopping[key]) return;

		stopping[key] = true;
		try {
			await adminStopInstance(teamId, challId);
			showSuccess('Instance stopped successfully.');
			loadInstances(); // Refresh the list
		} catch (err: any) {
			showError(err, 'Failed to stop instance.');
		} finally {
			stopping[key] = false;
		}
	}

	function formatConn(inst: any) {
		return formatConnectionString({
			host: inst.host,
			port: inst.port,
			connType: inst.conn_type,
			sslWithoutPort: true
		});
	}
</script>

<svelte:head>
	<title>Instances | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Instances</h1>
			<p class="mt-1 text-muted-foreground">Manage active challenge containers</p>
		</div>
		<Button variant="outline" size="sm" onclick={loadInstances} disabled={loading}>
			<RefreshCw class="mr-2 h-4 w-4 {loading ? 'animate-spin' : ''}" />
			Refresh
		</Button>
	</div>

	{#if error && instances.length === 0}
		<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
			<p class="font-semibold">Error loading instances</p>
			<p class="text-sm">{error}</p>
		</div>
	{:else}
		<Card.Root class="content-reveal overflow-hidden border-0 shadow-sm">
			<Card.Content class="p-0">
				<div class="relative mx-4 overflow-auto sm:mx-6">
					<Table.Root class="@max-3xl/admin:block @3xl/admin:table-fixed" aria-busy={loading}>
						<Table.Header class="bg-transparent @max-3xl/admin:sr-only [&_tr]:border-b-0">
							<Table.Row class="border-none hover:bg-transparent">
								<Table.Head
									class="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Team<span class="hidden sm:inline"> (id)</span></Table.Head
								>
								<Table.Head
									class="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Challenge<span class="hidden sm:inline"> (id)</span></Table.Head
								>
								<Table.Head
									class="hidden text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
									>Docker id</Table.Head
								>
								<Table.Head
									class="hidden text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase sm:table-cell"
									>Connection</Table.Head
								>
								<Table.Head
									class="w-24 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Expires</Table.Head
								>
								<Table.Head
									class="w-20 text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Actions</Table.Head
								>
							</Table.Row>
						</Table.Header>
						<Table.Body class="@max-3xl/admin:block @max-3xl/admin:divide-y">
							{#if loading && !instances.length}
								<LoadingRows
									label="Loading instances"
									layout="instances"
									columns={['text', 'text', 'badge', 'text', 'text', 'action']}
								/>
							{:else if !instances.length}
								<Table.Row class="hover:bg-transparent @max-3xl/admin:block">
									<Table.Cell
										colspan={6}
										class="h-36 text-center whitespace-normal text-muted-foreground @max-3xl/admin:flex @max-3xl/admin:h-60 @max-3xl/admin:items-center @max-3xl/admin:justify-center"
										>No active instances found.</Table.Cell
									>
								</Table.Row>
							{:else}
								{#each instances as inst (`${inst.team_id}-${inst.chall_id}`)}
									<Table.Row
										class="group transition-colors @max-3xl/admin:grid @max-3xl/admin:grid-cols-[minmax(0,1fr)_auto] @max-3xl/admin:items-center @max-3xl/admin:py-2 @3xl/admin:border-none @max-3xl/admin:[&>td]:px-0"
									>
										<Table.Cell
											class="wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full"
										>
											<span class="text-xs text-muted-foreground @3xl/admin:hidden"
												>{authState.userMode ? 'Player' : 'Team'}&nbsp;</span
											>
											{#if inst.team_id}
												<a
													href={authState.userMode
														? `/account/${inst.team_id}`
														: `/team/${inst.team_id}`}
													class="cursor-pointer text-inherit no-underline hover:underline"
												>
													{inst.team_name}
												</a>
											{:else}
												{inst.team_name}
											{/if}
											<span class="hidden text-xs text-muted-foreground sm:inline"
												>({inst.team_id})</span
											>
										</Table.Cell>
										<Table.Cell
											class="font-medium wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1"
										>
											{#if inst.chall_id}
												<a
													href="/challenges?id={inst.chall_id}"
													class="cursor-pointer text-inherit no-underline hover:underline"
												>
													{inst.chall_name}
												</a>
											{:else}
												{inst.chall_name}
											{/if}
											<span class="hidden text-xs text-muted-foreground sm:inline"
												>({inst.chall_id})</span
											>
										</Table.Cell>
										<Table.Cell
											class="max-w-[180px] truncate @max-3xl/admin:hidden"
											title={inst.docker_id || ''}
										>
											<code class="rounded bg-muted px-1.5 py-0.5 text-xs"
												>{inst.docker_id || '-'}</code
											>
										</Table.Cell>
										<Table.Cell class="wrap-anywhere whitespace-normal @max-3xl/admin:hidden">
											<code class="rounded bg-muted px-1.5 py-0.5 text-xs">{formatConn(inst)}</code>
										</Table.Cell>
										<Table.Cell class="font-mono text-xs">
											<span class="text-muted-foreground @3xl/admin:hidden">Expires </span>
											{#if inst.expires_at}
												<span
													class={timeUntil(inst.expires_at) === 'Expired'
														? 'text-destructive'
														: 'text-foreground'}
												>
													{timeUntil(inst.expires_at)}
												</span>
											{:else}
												<span class="text-muted-foreground">Never</span>
											{/if}
										</Table.Cell>
										<Table.Cell class="text-right">
											<Button
												variant="ghost"
												size="icon"
												class="h-8 w-8 text-muted-foreground transition-colors hover:text-destructive"
												aria-label="Stop instance for {inst.team_name} - {inst.chall_name}"
												onclick={() => stop(inst.team_id, inst.chall_id)}
												disabled={stopping[`${inst.team_id}-${inst.chall_id}`]}
											>
												{#if stopping[`${inst.team_id}-${inst.chall_id}`]}
													<Spinner class="h-4 w-4" />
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
	{/if}
</div>
