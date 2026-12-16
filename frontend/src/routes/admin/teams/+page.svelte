<script lang="ts">
	import LoadingRows from '$lib/components/LoadingRows.svelte';
	import DirectorySearch from '$lib/components/admin/DirectorySearch.svelte';
	import { getTeamByEmail, getTeamByName, resetTeamPassword } from '$lib/team';
	import { Button } from '$lib/components/ui/button';
	import { siteContent } from '$lib/site-content';
	import * as Card from '$lib/components/ui/card';
	import * as Table from '$lib/components/ui/table';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { KeyRound, ExternalLink, ShieldAlert } from '@lucide/svelte';
	import { showSuccess, showError } from '$lib/utils/toast';
	import * as Dialog from '$lib/components/ui/dialog';

	let results = $state<any[]>([]);
	let searchPending = $state(false);

	let selectedTeam = $state<any>(null);
	let generatedPassword = $state('');
	let showResetDialog = $state(false);
	let resetting = $state(false);

	$effect(() => {
		if (!showResetDialog) {
			generatedPassword = '';
		}
	});

	function openReset(team: any) {
		selectedTeam = team;
		generatedPassword = '';
		showResetDialog = true;
	}

	async function handleReset() {
		if (!selectedTeam) return;

		resetting = true;
		try {
			const result = await resetTeamPassword(selectedTeam.id);
			generatedPassword = result?.new_password ?? '';
			showSuccess(`New join password generated for ${selectedTeam.name}.`);
		} catch (err: any) {
			showError(err, 'Failed to reset team password');
		} finally {
			resetting = false;
		}
	}
</script>

<svelte:head>
	<title>Manage teams | {$siteContent.brand.adminTitleSuffix}</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-3xl font-bold tracking-tight">Manage teams</h1>
		<p class="mt-1 text-muted-foreground">Search teams and manage join credentials</p>
	</div>

	<DirectorySearch
		entity="team"
		byName={getTeamByName}
		byEmail={getTeamByEmail}
		bind:results
		bind:pending={searchPending}
	/>

	{#if searchPending || results.length > 0}
		<Card.Root class="content-reveal overflow-hidden border-0 shadow-sm">
			<Card.Content class="p-0">
				<div class="relative mx-4 overflow-auto sm:mx-6">
					<Table.Root class="@max-3xl/admin:block @3xl/admin:table-fixed" aria-busy={searchPending}>
						<Table.Header class="bg-transparent @max-3xl/admin:sr-only [&_tr]:border-b-0">
							<Table.Row class="border-none hover:bg-transparent">
								<Table.Head
									class="w-[80px] bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>ID</Table.Head
								>
								<Table.Head
									class="bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Team</Table.Head
								>
								<Table.Head
									class="w-28 bg-transparent text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Country</Table.Head
								>
								<Table.Head
									class="w-52 bg-transparent text-right text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase"
									>Actions</Table.Head
								>
							</Table.Row>
						</Table.Header>
						<Table.Body class="@max-3xl/admin:block @max-3xl/admin:divide-y">
							{#if searchPending && !results.length}
								<LoadingRows
									label="Loading teams"
									layout="teams"
									columns={['id', 'detail', 'badge', 'actions']}
									height="h-13"
								/>
							{:else}
								{#each results as team (team.id)}
									<Table.Row
										class="group transition-colors @max-3xl/admin:grid @max-3xl/admin:grid-cols-[minmax(0,1fr)_auto] @max-3xl/admin:items-center @max-3xl/admin:py-2 @3xl/admin:border-none @max-3xl/admin:[&>td]:px-0"
									>
										<Table.Cell
											class="font-mono text-xs text-muted-foreground @max-3xl/admin:col-start-2 @max-3xl/admin:row-start-1 @max-3xl/admin:self-start @max-3xl/admin:text-right"
											><span class="@3xl/admin:hidden">#</span>{team.id}</Table.Cell
										>
										<Table.Cell
											class="min-w-0 wrap-anywhere whitespace-normal @max-3xl/admin:col-span-full @max-3xl/admin:row-start-1 @max-3xl/admin:pr-14!"
										>
											<div class="flex flex-col">
												<span class="text-sm font-medium">{team.name}</span>
												<span class="text-xs text-muted-foreground">
													{team.email || 'No email set'}
												</span>
											</div>
										</Table.Cell>
										<Table.Cell>
											<span class="text-sm">{team.country || 'N/A'}</span>
										</Table.Cell>
										<Table.Cell class="text-right">
											<div class="flex items-center justify-end gap-1">
												<a
													href="/team/{team.id}"
													target="_blank"
													rel="noopener noreferrer"
													class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
												>
													<ExternalLink class="h-3.5 w-3.5" />
													Profile
												</a>
												<Button
													variant="ghost"
													size="sm"
													class="h-8 gap-2 text-muted-foreground transition-colors hover:text-foreground"
													onclick={() => openReset(team)}
												>
													<KeyRound class="h-3.5 w-3.5" />
													Reset
												</Button>
											</div>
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

<Dialog.Root bind:open={showResetDialog}>
	<Dialog.Content class="sm:max-w-[425px]">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<ShieldAlert class="h-5 w-5 text-destructive" />
				Regenerate join password
			</Dialog.Title>
			<Dialog.Description>
				Create a new join password for <span class="font-bold text-foreground"
					>{selectedTeam?.name}</span
				>. The current password will stop working.
			</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-4 py-4">
			{#if generatedPassword}
				<div class="space-y-2">
					<p class="text-sm font-medium">New password</p>
					<p class="cursor-text rounded-md bg-muted px-3 py-2 font-mono text-sm select-all">
						{generatedPassword}
					</p>
				</div>
			{/if}
		</div>
		<Dialog.Footer>
			<Button variant="ghost" onclick={() => (showResetDialog = false)}>Close</Button>
			<Button variant="destructive" onclick={handleReset} disabled={resetting}>
				{#if resetting}
					<Spinner class="mr-2 h-4 w-4" />
				{/if}
				{generatedPassword ? 'Regenerate password' : 'Generate password'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
